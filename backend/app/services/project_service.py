from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models.client import Client
from app.models.project import Project
from app.models.quotation import Quotation, QuotationRevision
from app.schemas.project import ProjectCreate, ProjectRead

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


def project_read_with_revision_cost(db: Session, project: Project) -> ProjectRead:
    total_revision_cost = db.scalar(
        select(func.sum(QuotationRevision.grand_total - QuotationRevision.tax))
        .join(Quotation, Quotation.id == QuotationRevision.quotation_id)
        .where(
            Quotation.project_id == project.id,
            QuotationRevision.status == "FINALIZED",
        )
    )
    return ProjectRead.model_validate(project).model_copy(
        update={"total_revision_cost": float(total_revision_cost) if total_revision_cost is not None else 0}
    )


def list_project_reads(db: Session, search: str | None, include_archived: bool) -> list[ProjectRead]:
    revision_cost = (
        select(func.sum(QuotationRevision.grand_total - QuotationRevision.tax))
        .join(Quotation, Quotation.id == QuotationRevision.quotation_id)
        .where(
            Quotation.project_id == Project.id,
            QuotationRevision.status == "FINALIZED",
        )
        .correlate(Project)
        .scalar_subquery()
    )
    query = (
        select(Project, func.coalesce(revision_cost, 0))
        .options(joinedload(Project.client))
        .order_by(Project.created_at.desc())
    )
    if search:
        query = query.where(Project.name.ilike(f"%{search}%"))
    if not include_archived:
        query = query.where(Project.status != "ARCHIVED")

    return [
        ProjectRead.model_validate(project).model_copy(
            update={"total_revision_cost": float(total_revision_cost or 0)}
        )
        for project, total_revision_cost in db.execute(query).all()
    ]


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
