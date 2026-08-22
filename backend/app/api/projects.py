from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.client import Client
from app.models.project import Project
from app.schemas.project import ProjectCreate, ProjectRead
from app.services.project_service import create_project

router = APIRouter()


@router.post("", response_model=ProjectRead, status_code=status.HTTP_201_CREATED)
def create(payload: ProjectCreate, db: Session = Depends(get_db)) -> Project:
    try:
        return create_project(db, payload)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@router.put("/{project_id}", response_model=ProjectRead)
def update(project_id: str, payload: ProjectCreate, db: Session = Depends(get_db)) -> Project:
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    if db.get(Client, payload.client_id) is None:
        raise HTTPException(status_code=422, detail="Client does not exist")
    for field, value in payload.model_dump().items():
        setattr(project, field, value)
    db.commit()
    db.refresh(project)
    return project


@router.post("/{project_id}/archive", response_model=ProjectRead)
def archive(project_id: str, db: Session = Depends(get_db)) -> Project:
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    project.status = "ARCHIVED"
    db.commit()
    db.refresh(project)
    return project


@router.get("", response_model=list[ProjectRead])
def list_projects(search: str | None = Query(default=None), include_archived: bool = Query(default=False), db: Session = Depends(get_db)) -> list[Project]:
    query = select(Project).order_by(Project.created_at.desc())
    if search:
        query = query.where(Project.name.ilike(f"%{search}%"))
    if not include_archived:
        query = query.where(Project.status != "ARCHIVED")
    return list(db.scalars(query).all())


@router.get("/{project_id}", response_model=ProjectRead)
def get_project(project_id: str, db: Session = Depends(get_db)) -> Project:
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    return project
