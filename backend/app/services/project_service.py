from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.client import Client
from app.models.project import Project
from app.schemas.project import ProjectCreate


def next_project_code(db: Session) -> str:
    year = datetime.utcnow().year
    prefix = f"PRJ-{year}-"
    count = db.scalar(select(func.count(Project.id)).where(Project.project_code.like(f"{prefix}%"))) or 0
    return f"{prefix}{count + 1:04d}"


def create_project(db: Session, payload: ProjectCreate) -> Project:
    if db.get(Client, payload.client_id) is None:
        raise ValueError("Client does not exist")
    project = Project(project_code=next_project_code(db), **payload.model_dump())
    db.add(project)
    db.commit()
    db.refresh(project)
    return project
