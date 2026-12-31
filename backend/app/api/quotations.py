from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.db.session import get_db
from app.models.project import Project
from app.models.quotation import Quotation, QuotationRevision
from app.models.quotation_item import QuotationImport
from app.schemas.quotation import (
    QuotationListRead,
    QuotationRead,
    QuotationRevisionCreate,
    QuotationRevisionFromLatest,
    QuotationRevisionRead,
)
from app.schemas.quotation_comparison import (
    QuotationRevisionChangeDecision,
    QuotationRevisionComparisonRead,
    QuotationRevisionManualMatch,
)
from app.schemas.quotation_import import (
    QuotationImportConfirm,
    QuotationImportRead,
    QuotationRevisionItemsUpdate,
)
from app.services.quotation_comparison_service import (
    comparison_read,
    create_manual_match,
    create_or_get_comparison,
    get_comparison,
    resolve_possible_match,
)
from app.services.quotation_service import (
    QuotationLockedError,
    archive_quotation,
    cancel_import,
    confirm_import,
    create_import,
    create_revision,
    create_revision_from_latest,
    finalize_revision,
    get_or_create_quotation,
    update_revision_items,
)

router = APIRouter()


def _get_project_or_404(db: Session, project_id: str) -> Project:
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


@router.get("/quotations", response_model=list[QuotationListRead])
def list_quotations(db: Session = Depends(get_db)) -> list[Quotation]:
    query = (
        select(Quotation)
        .options(
            joinedload(Quotation.project).joinedload(Project.client),
            selectinload(Quotation.revisions).selectinload(QuotationRevision.items),
        )
        .order_by(Quotation.updated_at.desc())
    )
    return list(db.scalars(query).unique().all())


@router.get("/projects/{project_id}/quotation", response_model=QuotationRead | None)
def get_project_quotation(project_id: str, db: Session = Depends(get_db)) -> Quotation | None:
    _get_project_or_404(db, project_id)
    query = (
        select(Quotation)
        .options(selectinload(Quotation.revisions).selectinload(QuotationRevision.items))
        .where(Quotation.project_id == project_id)
    )
    return db.scalar(query)


@router.post("/projects/{project_id}/quotation", response_model=QuotationRead, status_code=status.HTTP_201_CREATED)
def create_project_quotation(project_id: str, db: Session = Depends(get_db)) -> Quotation:
    _get_project_or_404(db, project_id)
    try:
        return get_or_create_quotation(db, project_id)
    except QuotationLockedError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error


@router.post("/quotations/{quotation_id}/archive", response_model=QuotationRead)
def archive_quotation_record(quotation_id: str, db: Session = Depends(get_db)) -> Quotation:
    quotation = db.get(Quotation, quotation_id)
    if quotation is None:
        raise HTTPException(status_code=404, detail="Quotation not found")
    try:
        return archive_quotation(db, quotation)
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error


@router.post("/quotations/{quotation_id}/revisions", response_model=QuotationRevisionRead, status_code=status.HTTP_201_CREATED)
def create_quotation_revision(quotation_id: str, payload: QuotationRevisionCreate, db: Session = Depends(get_db)) -> QuotationRevision:
    quotation = db.get(Quotation, quotation_id)
    if quotation is None:
        raise HTTPException(status_code=404, detail="Quotation not found")
    try:
        return create_revision(db, quotation, payload)
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error


@router.post(
    "/quotations/{quotation_id}/revisions/from-latest",
    response_model=QuotationRevisionRead,
    status_code=status.HTTP_201_CREATED,
)
def create_revision_from_latest_record(
    quotation_id: str,
    payload: QuotationRevisionFromLatest,
    db: Session = Depends(get_db),
) -> QuotationRevision:
    quotation = db.get(Quotation, quotation_id)
    if quotation is None:
        raise HTTPException(status_code=404, detail="Quotation not found")
    try:
        return create_revision_from_latest(db, quotation, payload)
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error


@router.put(
    "/quotations/revisions/{revision_id}/items",
    response_model=QuotationRevisionRead,
)
def update_quotation_revision_items(
    revision_id: str,
    payload: QuotationRevisionItemsUpdate,
    db: Session = Depends(get_db),
) -> QuotationRevision:
    revision = db.scalar(
        select(QuotationRevision)
        .options(selectinload(QuotationRevision.items))
        .where(QuotationRevision.id == revision_id)
    )
    if revision is None:
        raise HTTPException(status_code=404, detail="Revision not found")
    try:
        return update_revision_items(db, revision, payload)
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error


@router.post("/quotations/revisions/{revision_id}/finalize", response_model=QuotationRevisionRead)
def finalize_quotation_revision(revision_id: str, db: Session = Depends(get_db)) -> QuotationRevision:
    revision = db.get(QuotationRevision, revision_id)
    if revision is None:
        raise HTTPException(status_code=404, detail="Revision not found")
    try:
        return finalize_revision(db, revision)
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error


@router.post(
    "/quotations/revisions/{revision_id}/comparison",
    response_model=QuotationRevisionComparisonRead,
)
def create_revision_comparison(
    revision_id: str,
    db: Session = Depends(get_db),
) -> QuotationRevisionComparisonRead:
    try:
        return comparison_read(create_or_get_comparison(db, revision_id))
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error


@router.get(
    "/quotations/comparisons/{comparison_id}",
    response_model=QuotationRevisionComparisonRead,
)
def read_revision_comparison(
    comparison_id: str,
    db: Session = Depends(get_db),
) -> QuotationRevisionComparisonRead:
    try:
        return comparison_read(get_comparison(db, comparison_id))
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error


@router.post(
    "/quotations/comparisons/{comparison_id}/changes/{change_id}/resolve",
    response_model=QuotationRevisionComparisonRead,
)
def resolve_revision_comparison_change(
    comparison_id: str,
    change_id: str,
    payload: QuotationRevisionChangeDecision,
    db: Session = Depends(get_db),
) -> QuotationRevisionComparisonRead:
    try:
        return comparison_read(resolve_possible_match(db, comparison_id, change_id, payload.decision))
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error


@router.post(
    "/quotations/comparisons/{comparison_id}/manual-match",
    response_model=QuotationRevisionComparisonRead,
)
def manually_match_revision_items(
    comparison_id: str,
    payload: QuotationRevisionManualMatch,
    db: Session = Depends(get_db),
) -> QuotationRevisionComparisonRead:
    try:
        return comparison_read(
            create_manual_match(db, comparison_id, payload.old_item_id, payload.new_item_id)
        )
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error


@router.post("/quotations/{quotation_id}/imports", response_model=QuotationImportRead, status_code=status.HTTP_201_CREATED)
async def upload_quotation_import(quotation_id: str, file: UploadFile = File(...), db: Session = Depends(get_db)) -> QuotationImport:
    quotation = db.get(Quotation, quotation_id)
    if quotation is None:
        raise HTTPException(status_code=404, detail="Quotation not found")
    content = await file.read()
    try:
        return create_import(db, quotation, file.filename or "upload.xlsx", content)
    except QuotationLockedError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@router.get("/quotations/imports/{import_id}", response_model=QuotationImportRead)
def get_quotation_import(import_id: str, db: Session = Depends(get_db)) -> QuotationImport:
    import_record = db.get(QuotationImport, import_id)
    if import_record is None:
        raise HTTPException(status_code=404, detail="Import not found")
    return import_record


@router.post("/quotations/imports/{import_id}/confirm", response_model=QuotationRevisionRead, status_code=status.HTTP_201_CREATED)
def confirm_quotation_import(
    import_id: str,
    payload: QuotationImportConfirm | None = None,
    db: Session = Depends(get_db),
) -> QuotationRevision:
    import_record = db.get(QuotationImport, import_id)
    if import_record is None:
        raise HTTPException(status_code=404, detail="Import not found")
    quotation = db.get(Quotation, import_record.quotation_id)
    try:
        return confirm_import(db, quotation, import_record, payload.item_values if payload else None)
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error


@router.post("/quotations/imports/{import_id}/cancel", response_model=QuotationImportRead)
def cancel_quotation_import(import_id: str, db: Session = Depends(get_db)) -> QuotationImport:
    import_record = db.get(QuotationImport, import_id)
    if import_record is None:
        raise HTTPException(status_code=404, detail="Import not found")
    try:
        return cancel_import(db, import_record)
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
