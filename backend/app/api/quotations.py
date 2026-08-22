from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.project import Project
from app.models.quotation import Quotation, QuotationRevision
from app.models.quotation_item import QuotationImport
from app.schemas.quotation import QuotationRead, QuotationRevisionCreate, QuotationRevisionRead
from app.schemas.quotation_import import QuotationImportRead
from app.services.quotation_service import (
    cancel_import,
    confirm_import,
    create_import,
    create_revision,
    finalize_revision,
    get_or_create_quotation,
)

router = APIRouter()


def _get_project_or_404(db: Session, project_id: str) -> Project:
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


@router.get("/projects/{project_id}/quotation", response_model=QuotationRead | None)
def get_project_quotation(project_id: str, db: Session = Depends(get_db)) -> Quotation | None:
    _get_project_or_404(db, project_id)
    return db.query(Quotation).filter(Quotation.project_id == project_id).one_or_none()


@router.post("/projects/{project_id}/quotation", response_model=QuotationRead, status_code=status.HTTP_201_CREATED)
def create_project_quotation(project_id: str, db: Session = Depends(get_db)) -> Quotation:
    _get_project_or_404(db, project_id)
    return get_or_create_quotation(db, project_id)


@router.post("/quotations/{quotation_id}/revisions", response_model=QuotationRevisionRead, status_code=status.HTTP_201_CREATED)
def create_quotation_revision(quotation_id: str, payload: QuotationRevisionCreate, db: Session = Depends(get_db)) -> QuotationRevision:
    quotation = db.get(Quotation, quotation_id)
    if quotation is None:
        raise HTTPException(status_code=404, detail="Quotation not found")
    return create_revision(db, quotation, payload)


@router.post("/quotations/revisions/{revision_id}/finalize", response_model=QuotationRevisionRead)
def finalize_quotation_revision(revision_id: str, db: Session = Depends(get_db)) -> QuotationRevision:
    revision = db.get(QuotationRevision, revision_id)
    if revision is None:
        raise HTTPException(status_code=404, detail="Revision not found")
    try:
        return finalize_revision(db, revision)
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
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@router.get("/quotations/imports/{import_id}", response_model=QuotationImportRead)
def get_quotation_import(import_id: str, db: Session = Depends(get_db)) -> QuotationImport:
    import_record = db.get(QuotationImport, import_id)
    if import_record is None:
        raise HTTPException(status_code=404, detail="Import not found")
    return import_record


@router.post("/quotations/imports/{import_id}/confirm", response_model=QuotationRevisionRead, status_code=status.HTTP_201_CREATED)
def confirm_quotation_import(import_id: str, db: Session = Depends(get_db)) -> QuotationRevision:
    import_record = db.get(QuotationImport, import_id)
    if import_record is None:
        raise HTTPException(status_code=404, detail="Import not found")
    quotation = db.get(Quotation, import_record.quotation_id)
    try:
        return confirm_import(db, quotation, import_record)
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
