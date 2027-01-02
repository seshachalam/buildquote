from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.client import Client
from app.models.project import Project
from app.schemas.project import ProjectCreate, ProjectRead
from app.services.project_service import (
    archive_project,
    close_project,
    create_project,
    list_project_reads,
    project_read_with_revision_cost,
)

router = APIRouter()


@router.post("", response_model=ProjectRead, status_code=status.HTTP_201_CREATED)
def create(payload: ProjectCreate, db: Session = Depends(get_db)) -> ProjectRead:
    try:
        project = create_project(db, payload)
        return project_read_with_revision_cost(db, project)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@router.put("/{project_id}", response_model=ProjectRead)
def update(project_id: str, payload: ProjectCreate, db: Session = Depends(get_db)) -> ProjectRead:
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    client = db.get(Client, payload.client_id)
    if client is None:
        raise HTTPException(status_code=422, detail="Client does not exist")
    if client.is_archived:
        raise HTTPException(status_code=422, detail="Projects cannot be linked to an archived client")
    if project.status == "ARCHIVED":
        raise HTTPException(status_code=409, detail="Archived projects cannot be edited")
    if payload.status == "ARCHIVED":
        raise HTTPException(status_code=409, detail="Use the archive action after completing or rejecting the project")
    for field, value in payload.model_dump().items():
        setattr(project, field, value)
    db.commit()
    db.refresh(project)
    return project_read_with_revision_cost(db, project)


@router.post("/{project_id}/close", response_model=ProjectRead)
def close(project_id: str, db: Session = Depends(get_db)) -> ProjectRead:
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    try:
        return project_read_with_revision_cost(db, close_project(db, project))
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error


@router.post("/{project_id}/archive", response_model=ProjectRead)
def archive(project_id: str, db: Session = Depends(get_db)) -> ProjectRead:
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    try:
        return project_read_with_revision_cost(db, archive_project(db, project))
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error


@router.get("", response_model=list[ProjectRead])
def list_projects(search: str | None = Query(default=None), include_archived: bool = Query(default=False), db: Session = Depends(get_db)) -> list[ProjectRead]:
    return list_project_reads(db, search, include_archived)


@router.get("/{project_id}", response_model=ProjectRead)
def get_project(project_id: str, db: Session = Depends(get_db)) -> ProjectRead:
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    return project_read_with_revision_cost(db, project)
