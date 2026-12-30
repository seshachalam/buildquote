from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.dashboard import DashboardOverviewRead
from app.services.dashboard_service import get_dashboard_overview

router = APIRouter()


@router.get("/summary")
def summary(db: Session = Depends(get_db)) -> DashboardOverviewRead:
    return get_dashboard_overview(db)
