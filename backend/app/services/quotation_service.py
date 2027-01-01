from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.quotation import Quotation, QuotationRevision
from app.models.quotation_item import QuotationImport, QuotationItem
from app.models.project import Project
from app.schemas.quotation import QuotationRevisionCreate, QuotationRevisionFromLatest
from app.schemas.quotation_import import (
    QuotationImportConfirm,
    QuotationImportItemUpdate,
    QuotationItemNumericOverride,
    QuotationRevisionItemsUpdate,
)
from app.services.excel_import_service import parse_workbook
from app.services.storage_service import save_upload


class QuotationLockedError(ValueError):
    pass


def next_quotation_number(db: Session) -> str:
    year = datetime.utcnow().year
    prefix = f"QT-{year}-"
    count = db.scalar(select(func.count(Quotation.id)).where(Quotation.quotation_number.like(f"{prefix}%"))) or 0
    return f"{prefix}{count + 1:05d}"


def get_or_create_quotation(db: Session, project_id: str) -> Quotation:
    project = db.get(Project, project_id)
    if project is None:
        raise ValueError("Project does not exist")
    if project.status == "ARCHIVED":
        raise QuotationLockedError("Quotations cannot be created for an archived project")
    if project.client.is_archived:
        raise QuotationLockedError("Quotations cannot be created for an archived client")
    quotation = db.scalar(select(Quotation).where(Quotation.project_id == project_id))
    if quotation is not None:
        if quotation.status == "ARCHIVED":
            raise QuotationLockedError("This quotation is archived")
        return quotation
    quotation = Quotation(project_id=project_id, quotation_number=next_quotation_number(db))
    db.add(quotation)
    db.commit()
    db.refresh(quotation)
    return quotation


def _ensure_quotation_mutable(db: Session, quotation: Quotation) -> None:
    if quotation.status == "ARCHIVED":
        raise QuotationLockedError("This quotation is archived and cannot be changed")
    project = db.get(Project, quotation.project_id)
    if project is None:
        raise ValueError("The quotation is not linked to an existing project")
    if project.status == "ARCHIVED":
        raise QuotationLockedError("Quotations for archived projects cannot be changed")


def _create_revision_record(
    db: Session,
    quotation: Quotation,
    *,
    source_filename: str | None = None,
    reason: str | None = None,
    notes: str | None = None,
    subtotal: float = 0,
    discount: float = 0,
    tax: float = 0,
    grand_total: float = 0,
) -> QuotationRevision:
    next_number = quotation.current_revision_number + 1
    revision = QuotationRevision(
        quotation_id=quotation.id,
        revision_number=next_number,
        label=f"Rev {next_number:02d}",
        status="DRAFT",
        source_filename=source_filename,
        reason=reason,
        notes=notes,
        subtotal=subtotal,
        discount=discount,
        tax=tax,
        grand_total=grand_total,
    )
    quotation.current_revision_number = next_number
    quotation.status = "PROCESSING"
    db.add(revision)
    db.flush()
    return revision


def _latest_revision(db: Session, quotation: Quotation) -> QuotationRevision | None:
    return db.scalar(
        select(QuotationRevision)
        .where(QuotationRevision.quotation_id == quotation.id)
        .order_by(QuotationRevision.revision_number.desc())
        .limit(1)
    )


def _ensure_revision_slot_available(db: Session, quotation: Quotation) -> None:
    latest = _latest_revision(db, quotation)
    if latest is not None and latest.status != "FINALIZED":
        raise QuotationLockedError("Finalize the current draft revision before creating another revision")


def _line_amount(item: dict) -> Decimal | None:
    quantity = item.get("quantity")
    rate = item.get("rate")
    if quantity is not None:
        quantity = Decimal(str(quantity)).quantize(Decimal("0.001"), rounding=ROUND_HALF_UP)
        item["quantity"] = quantity
    if rate is not None:
        rate = Decimal(str(rate)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        item["rate"] = rate
    if quantity is not None and rate is not None:
        return (quantity * rate).quantize(
            Decimal("0.01"),
            rounding=ROUND_HALF_UP,
        )
    amount = item.get("amount")
    if amount is None:
        return None
    return Decimal(str(amount)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _prepare_import_items(
    source_items: list[dict],
    updates: list[QuotationImportItemUpdate],
) -> list[dict]:
    if not updates:
        raise ValueError("At least one quotation line item is required")

    prepared_items: list[dict] = []
    used_item_indexes: set[int] = set()
    for update in updates:
        if update.item_index is None:
            source_sheet = "Manual entry"
            source_row = 0
        else:
            if update.item_index >= len(source_items):
                raise ValueError("Imported line item update is out of range")
            if update.item_index in used_item_indexes:
                raise ValueError("Each imported line item can only be included once")
            used_item_indexes.add(update.item_index)
            source = source_items[update.item_index]
            source_sheet = source["source_sheet"]
            source_row = source["source_row"]

        item = update.model_dump(exclude={"item_index"})
        item["section_name"] = (item["section_name"].strip() or None) if item["section_name"] else None
        item["sl_no"] = (item["sl_no"].strip() or None) if item["sl_no"] else None
        item["unit"] = (item["unit"].strip() or None) if item["unit"] else None
        item["source_sheet"] = source_sheet
        item["source_row"] = source_row
        item["amount"] = _line_amount(item)
        prepared_items.append(item)
    return prepared_items


def create_revision(db: Session, quotation: Quotation, payload: QuotationRevisionCreate) -> QuotationRevision:
    _ensure_quotation_mutable(db, quotation)
    _ensure_revision_slot_available(db, quotation)
    revision = _create_revision_record(db, quotation, **payload.model_dump())
    db.commit()
    db.refresh(revision)
    return revision


def create_revision_from_latest(
    db: Session,
    quotation: Quotation,
    payload: QuotationRevisionFromLatest,
) -> QuotationRevision:
    _ensure_quotation_mutable(db, quotation)
    latest = _latest_revision(db, quotation)
    if latest is None:
        raise ValueError("Upload a detailed quotation before creating a revision")
    if latest.status != "FINALIZED":
        raise QuotationLockedError("Finalize the current draft revision before creating another revision")

    revision = QuotationRevision(
        quotation_id=quotation.id,
        revision_number=quotation.current_revision_number + 1,
        label=f"Rev {quotation.current_revision_number + 1:02d}",
        status="DRAFT",
        source_filename=latest.source_filename,
        reason=payload.reason,
        notes=payload.notes,
        subtotal=latest.subtotal,
        discount=latest.discount,
        tax=latest.tax,
        grand_total=latest.grand_total,
    )
    quotation.current_revision_number = revision.revision_number
    quotation.status = "PROCESSING"
    db.add(revision)
    db.flush()

    for item in latest.items:
        db.add(
            QuotationItem(
                revision_id=revision.id,
                item_order=item.item_order,
                section_name=item.section_name,
                sl_no=item.sl_no,
                description=item.description,
                quantity=item.quantity,
                unit=item.unit,
                rate=item.rate,
                amount=item.amount,
                source_sheet=item.source_sheet,
                source_row=item.source_row,
            )
        )
    db.commit()
    db.refresh(revision)
    return revision


def update_revision_items(
    db: Session,
    revision: QuotationRevision,
    payload: QuotationRevisionItemsUpdate,
) -> QuotationRevision:
    _ensure_quotation_mutable(db, revision.quotation)
    if revision.status == "FINALIZED":
        raise QuotationLockedError("Finalized revisions are immutable; create a new revision to make changes")

    existing_items = {item.id: item for item in revision.items}
    submitted_ids = [item.id for item in payload.items if item.id is not None]
    if len(set(submitted_ids)) != len(submitted_ids):
        raise ValueError("Each existing revision item can only be included once")
    if any(item_id not in existing_items for item_id in submitted_ids):
        raise ValueError("Revision item does not belong to this revision")

    updated_items: list[QuotationItem] = []
    for item_order, update in enumerate(payload.items):
        values = update.model_dump(exclude_unset=True, exclude={"id"})
        if update.id is None:
            if not values.get("description"):
                raise ValueError("Description is required for new line items")
            item = QuotationItem(
                revision_id=revision.id,
                item_order=item_order,
                source_sheet="Manual entry",
                source_row=0,
            )
            db.add(item)
        else:
            item = existing_items[update.id]
            if "description" in values and not values["description"]:
                raise ValueError("Description is required")

        for field_name, value in values.items():
            if field_name in {"section_name", "sl_no", "description", "quantity", "unit", "rate", "amount"}:
                setattr(item, field_name, value)

        item.item_order = item_order
        line_values = {
            "quantity": item.quantity,
            "rate": item.rate,
            "amount": item.amount,
        }
        item.amount = _line_amount(line_values)
        item.quantity = line_values["quantity"]
        item.rate = line_values["rate"]
        updated_items.append(item)

    revision.items = updated_items

    previous_subtotal = Decimal(str(revision.subtotal or 0))
    new_subtotal = sum(
        (Decimal(str(item.amount)) for item in updated_items if item.amount is not None),
        Decimal("0.00"),
    )
    revision.subtotal = new_subtotal
    revision.grand_total = Decimal(str(revision.grand_total or 0)) + new_subtotal - previous_subtotal
    revision.quotation.updated_at = datetime.utcnow()

    if revision.comparison is not None:
        db.delete(revision.comparison)
    db.commit()
    db.refresh(revision)
    return revision


def finalize_revision(db: Session, revision: QuotationRevision) -> QuotationRevision:
    _ensure_quotation_mutable(db, revision.quotation)
    if revision.status == "FINALIZED":
        raise ValueError("Revision is already finalized")
    revision.status = "FINALIZED"
    revision.approved_at = datetime.utcnow()
    revision.quotation.status = "FINALIZED"
    db.commit()
    db.refresh(revision)
    return revision


def create_import(db: Session, quotation: Quotation, original_filename: str, content: bytes) -> QuotationImport:
    _ensure_quotation_mutable(db, quotation)
    _ensure_revision_slot_available(db, quotation)
    if not original_filename.lower().endswith(".xlsx"):
        raise ValueError("Only .xlsx files are supported in this version")

    stored_path = save_upload(quotation.id, original_filename, content)
    try:
        parsed = parse_workbook(stored_path)
    except Exception as error:  # noqa: BLE001 - surfaced as a user-facing import error
        raise ValueError(f"Unable to read workbook: {error}") from error

    project = db.get(Project, quotation.project_id)
    if project is None:
        raise ValueError("The quotation is not linked to an existing project")
    linked_client = project.client
    workbook_client = parsed.workbook_metadata.get("client_name")
    if workbook_client:
        normalize = lambda value: "".join(character for character in value.casefold() if character.isalnum())
        workbook_client_key = normalize(workbook_client)
        linked_client_names = (linked_client.name, linked_client.company_name or "")
        if not any(
            normalize(name) in workbook_client_key or workbook_client_key in normalize(name)
            for name in linked_client_names
            if name
        ):
            parsed.warnings.append(
                f"The workbook names client '{workbook_client}', but this import is linked to project "
                f"'{project.name}' for client '{linked_client.name}'. Confirm the association before importing."
            )

    import_record = QuotationImport(
        quotation_id=quotation.id,
        original_filename=original_filename,
        stored_path=stored_path,
        status="PENDING_REVIEW",
        detected_sheets=[sheet.__dict__ for sheet in parsed.sheets],
        warnings=parsed.warnings,
        workbook_metadata=parsed.workbook_metadata,
        parsed_items=parsed.items,
        subtotal=parsed.subtotal,
    )
    db.add(import_record)
    db.commit()
    db.refresh(import_record)
    return import_record


def confirm_import(
    db: Session,
    quotation: Quotation,
    import_record: QuotationImport,
    payload: QuotationImportConfirm | None = None,
) -> QuotationRevision:
    _ensure_quotation_mutable(db, quotation)
    _ensure_revision_slot_available(db, quotation)
    if import_record.status != "PENDING_REVIEW":
        raise ValueError("Import has already been confirmed or cancelled")
    payload = payload or QuotationImportConfirm()
    if payload.items is not None and payload.item_values:
        raise ValueError("Provide either edited items or legacy item values, not both")

    if payload.items is not None:
        parsed_items = _prepare_import_items(import_record.parsed_items or [], payload.items)
    else:
        if not import_record.parsed_items:
            raise ValueError("Import has no parsed items to confirm")
        parsed_items = [dict(item) for item in import_record.parsed_items]
        overrides = payload.item_values
        if len({override.item_index for override in overrides}) != len(overrides):
            raise ValueError("Each imported line item can only be updated once")
        for override in overrides:
            if override.item_index >= len(parsed_items):
                raise ValueError("Imported line item update is out of range")
            values = override.model_dump(exclude={"item_index"}, exclude_unset=True)
            parsed_items[override.item_index].update(values)
        for item in parsed_items:
            item["amount"] = _line_amount(item)

    subtotal = sum(
        (Decimal(str(item["amount"])) for item in parsed_items if item.get("amount") is not None),
        Decimal("0.00"),
    )
    revision = _create_revision_record(
        db,
        quotation,
        source_filename=import_record.original_filename,
        subtotal=subtotal,
        grand_total=subtotal,
    )
    for item_order, item in enumerate(parsed_items):
        db.add(QuotationItem(revision_id=revision.id, item_order=item_order, **item))
    import_record.status = "CONFIRMED"
    db.commit()
    db.refresh(revision)
    return revision


def archive_quotation(db: Session, quotation: Quotation) -> Quotation:
    if quotation.status == "ARCHIVED":
        return quotation
    pending_import_id = db.scalar(
        select(QuotationImport.id).where(
            QuotationImport.quotation_id == quotation.id,
            QuotationImport.status == "PENDING_REVIEW",
        )
    )
    if pending_import_id is not None:
        raise ValueError("Cancel or confirm pending workbook imports before archiving this quotation")
    quotation.status = "ARCHIVED"
    db.commit()
    db.refresh(quotation)
    return quotation


def cancel_import(db: Session, import_record: QuotationImport) -> QuotationImport:
    if import_record.status != "PENDING_REVIEW":
        raise ValueError("Only pending imports can be cancelled")
    import_record.status = "CANCELLED"
    db.commit()
    db.refresh(import_record)
    return import_record
