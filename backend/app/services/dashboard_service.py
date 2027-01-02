from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.models.client import Client
from app.models.project import Project
from app.models.quotation import Quotation, QuotationRevision
from app.models.quotation_item import QuotationImport
from app.schemas.dashboard import (
    DashboardOverviewRead,
    DashboardProjectRead,
    DashboardQuotationRead,
    DashboardStatusCount,
)

ARCHIVED_PROJECT_STATUSES = ("ARCHIVED",)
INACTIVE_PROJECT_STATUSES = ("COMPLETED", "REJECTED", "ARCHIVED")
QUOTATION_STAGE_PROJECT_STATUSES = ("QUOTATION", "QUOTATION_PREPARATION", "QUOTATION_REVIEW")
FINAL_QUOTATION_STATUSES = ("FINALIZED", "CANCELLED", "ARCHIVED")


def get_dashboard_overview(db: Session) -> DashboardOverviewRead:
    project_status_rows = db.execute(
        select(Project.status, func.count(Project.id))
        .where(Project.status.notin_(ARCHIVED_PROJECT_STATUSES))
        .group_by(Project.status)
        .order_by(Project.status)
    ).all()
    quotation_status_rows = db.execute(
        select(Quotation.status, func.count(Quotation.id))
        .join(Quotation.project)
        .where(Project.status.notin_(ARCHIVED_PROJECT_STATUSES))
        .group_by(Quotation.status)
        .order_by(Quotation.status)
    ).all()
    project_statuses = [DashboardStatusCount(status=status, count=count) for status, count in project_status_rows]
    quotation_statuses = [DashboardStatusCount(status=status, count=count) for status, count in quotation_status_rows]
    total_projects = sum(item.count for item in project_statuses)
    active_projects = db.scalar(
        select(func.count(Project.id)).where(Project.status.notin_(INACTIVE_PROJECT_STATUSES))
    ) or 0
    quotation_stage_projects = db.scalar(
        select(func.count(Project.id)).where(Project.status.in_(QUOTATION_STAGE_PROJECT_STATUSES))
    ) or 0
    pending_reviews = db.scalar(
        select(func.count(Project.id)).where(Project.status == "QUOTATION_REVIEW")
    ) or 0
    pending_import_reviews = db.scalar(
        select(func.count(QuotationImport.id))
        .join(Quotation, Quotation.id == QuotationImport.quotation_id)
        .join(Project, Project.id == Quotation.project_id)
        .where(QuotationImport.status == "PENDING_REVIEW", Project.status.notin_(ARCHIVED_PROJECT_STATUSES))
    ) or 0
    total_clients = db.scalar(
        select(func.count(Client.id)).where(Client.is_archived.is_(False))
    ) or 0

    open_quotation_filter = (
        Quotation.status.notin_(FINAL_QUOTATION_STATUSES),
        Project.status.notin_(ARCHIVED_PROJECT_STATUSES),
    )
    open_quotations = db.scalar(
        select(func.count(Quotation.id))
        .join(Quotation.project)
        .where(*open_quotation_filter)
    ) or 0
    finalized_quotations = db.scalar(
        select(func.count(Quotation.id))
        .join(Quotation.project)
        .where(Quotation.status == "FINALIZED", Project.status.notin_(ARCHIVED_PROJECT_STATUSES))
    ) or 0
    open_quotation_value = db.scalar(
        select(func.sum(QuotationRevision.grand_total))
        .join(Quotation, Quotation.id == QuotationRevision.quotation_id)
        .join(Project, Project.id == Quotation.project_id)
        .where(
            *open_quotation_filter,
            QuotationRevision.revision_number == Quotation.current_revision_number,
        )
    )
    approved_contract_value = db.scalar(
        select(func.sum(Project.approved_contract_value)).where(
            Project.status.notin_(ARCHIVED_PROJECT_STATUSES),
            Project.approved_contract_value.is_not(None),
        )
    )
    total_revision_cost = db.scalar(
        select(func.sum(QuotationRevision.grand_total - QuotationRevision.tax))
        .join(Quotation, Quotation.id == QuotationRevision.quotation_id)
        .join(Project, Project.id == Quotation.project_id)
        .where(
            Project.status.notin_(ARCHIVED_PROJECT_STATUSES),
            QuotationRevision.status == "FINALIZED",
        )
    )

    recent_projects = db.scalars(
        select(Project)
        .options(joinedload(Project.client))
        .where(Project.status.notin_(ARCHIVED_PROJECT_STATUSES))
        .order_by(Project.updated_at.desc(), Project.id.desc())
        .limit(6)
    ).all()
    recent_quotations = db.scalars(
        select(Quotation)
        .join(Quotation.project)
        .options(
            joinedload(Quotation.project).joinedload(Project.client),
            selectinload(Quotation.revisions),
        )
        .where(Project.status.notin_(ARCHIVED_PROJECT_STATUSES))
        .order_by(Quotation.updated_at.desc(), Quotation.id.desc())
        .limit(6)
    ).unique().all()

    quotation_summaries = []
    for quotation in recent_quotations:
        latest_revision = max(quotation.revisions, key=lambda revision: revision.revision_number, default=None)
        quotation_summaries.append(
            DashboardQuotationRead(
                id=quotation.id,
                quotation_number=quotation.quotation_number,
                project_code=quotation.project.project_code,
                project_name=quotation.project.name,
                client_name=quotation.project.client.name,
                status=quotation.status,
                revision_label=latest_revision.label if latest_revision else None,
                revision_status=latest_revision.status if latest_revision else None,
                grand_total=float(latest_revision.grand_total) if latest_revision else None,
                updated_at=quotation.updated_at,
            )
        )

    return DashboardOverviewRead(
        total_projects=total_projects,
        active_projects=active_projects,
        quotation_stage_projects=quotation_stage_projects,
        total_clients=total_clients,
        pending_reviews=pending_reviews,
        pending_import_reviews=pending_import_reviews,
        open_quotations=open_quotations,
        finalized_quotations=finalized_quotations,
        approved_contract_value=float(approved_contract_value) if approved_contract_value is not None else None,
        total_revision_cost=float(total_revision_cost) if total_revision_cost is not None else 0,
        open_quotation_value=float(open_quotation_value) if open_quotation_value is not None else None,
        project_statuses=project_statuses,
        quotation_statuses=quotation_statuses,
        recent_projects=[
            DashboardProjectRead(
                id=project.id,
                project_code=project.project_code,
                name=project.name,
                client_name=project.client.name,
                status=project.status,
                approved_contract_value=(
                    float(project.approved_contract_value)
                    if project.approved_contract_value is not None
                    else None
                ),
                updated_at=project.updated_at,
            )
            for project in recent_projects
        ],
        recent_quotations=quotation_summaries,
    )
