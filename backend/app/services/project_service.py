from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.client import Client
from app.models.project import Project
from app.schemas.project import ProjectCreate

CLOSED_PROJECT_STATUSES = {"COMPLETED", "REJECTED", "ARCHIVED"}
ARCHIVABLE_PROJECT_STATUSES = {"COMPLETED", "REJECTED"}


def next_project_code(db: Session) -> str:
    year = datetime.utcnow().year
    prefix = f"PRJ-{year}-"
    count = db.scalar(select(func.count(Project.id)).where(Project.project_code.like(f"{prefix}%"))) or 0
    return f"{prefix}{count + 1:04d}"


def create_project(db: Session, payload: ProjectCreate) -> Project:
    client = db.get(Client, payload.client_id)
    if client is None:
        raise ValueError("Client does not exist")
    if client.is_archived:
        raise ValueError("Projects cannot be created for an archived client")
    if payload.status == "ARCHIVED":
        raise ValueError("Projects cannot be created as archived")
    project = Project(project_code=next_project_code(db), **payload.model_dump())
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


def close_project(db: Session, project: Project) -> Project:
    if project.status == "COMPLETED":
        return project
    if project.status in {"REJECTED", "ARCHIVED"}:
        raise ValueError(f"A {project.status.lower()} project cannot be marked completed")
    project.status = "COMPLETED"
    db.commit()
    db.refresh(project)
    return project


def archive_project(db: Session, project: Project) -> Project:
    if project.status == "ARCHIVED":
        return project
    if project.status not in ARCHIVABLE_PROJECT_STATUSES:
        raise ValueError("Complete or reject this project before archiving it")
    project.status = "ARCHIVED"
    db.commit()
    db.refresh(project)
    return project
