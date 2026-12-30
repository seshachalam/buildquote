from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.quotation import Quotation, QuotationRevision
from app.models.quotation_item import QuotationImport, QuotationItem
from app.models.project import Project
from app.schemas.quotation import QuotationRevisionCreate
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
    db.commit()
    db.refresh(revision)
    return revision


def create_revision(db: Session, quotation: Quotation, payload: QuotationRevisionCreate) -> QuotationRevision:
    _ensure_quotation_mutable(db, quotation)
    return _create_revision_record(db, quotation, **payload.model_dump())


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


def confirm_import(db: Session, quotation: Quotation, import_record: QuotationImport) -> QuotationRevision:
    _ensure_quotation_mutable(db, quotation)
    if import_record.status != "PENDING_REVIEW":
        raise ValueError("Import has already been confirmed or cancelled")
    if not import_record.parsed_items:
        raise ValueError("Import has no parsed items to confirm")

    revision = _create_revision_record(
        db,
        quotation,
        source_filename=import_record.original_filename,
        subtotal=import_record.subtotal,
        grand_total=import_record.subtotal,
    )
    for item in import_record.parsed_items:
        db.add(QuotationItem(revision_id=revision.id, **item))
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
