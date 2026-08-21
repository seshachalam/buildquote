from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.client import Client
from app.models.project import Project

router = APIRouter()


@router.get("/summary")
def summary(db: Session = Depends(get_db)) -> dict[str, int]:
    total_projects = db.scalar(select(func.count(Project.id))) or 0
    total_clients = db.scalar(select(func.count(Client.id))) or 0
    quotation_stage = db.scalar(
        select(func.count(Project.id)).where(Project.status.in_(["QUOTATION_PREPARATION", "QUOTATION_REVIEW"]))
    ) or 0
    return {
        "total_projects": total_projects,
        "active_projects": db.scalar(select(func.count(Project.id)).where(Project.status.notin_(["COMPLETED", "REJECTED"]))) or 0,
        "quotation_stage_projects": quotation_stage,
        "total_clients": total_clients,
        "pending_reviews": db.scalar(select(func.count(Project.id)).where(Project.status == "QUOTATION_REVIEW")) or 0,
    }
