from datetime import datetime

from pydantic import BaseModel


class DashboardStatusCount(BaseModel):
    status: str
    count: int


class DashboardProjectRead(BaseModel):
    id: str
    project_code: str
    name: str
    client_name: str
    status: str
    approved_contract_value: float | None
    updated_at: datetime


class DashboardQuotationRead(BaseModel):
    id: str
    quotation_number: str
    project_code: str
    project_name: str
    client_name: str
    status: str
    revision_label: str | None
    revision_status: str | None
    grand_total: float | None
    updated_at: datetime


class DashboardOverviewRead(BaseModel):
    total_projects: int
    active_projects: int
    quotation_stage_projects: int
    total_clients: int
    pending_reviews: int
    pending_import_reviews: int
    open_quotations: int
    finalized_quotations: int
    approved_contract_value: float | None
    total_revision_cost: float
    open_quotation_value: float | None
    project_statuses: list[DashboardStatusCount]
    quotation_statuses: list[DashboardStatusCount]
    recent_projects: list[DashboardProjectRead]
    recent_quotations: list[DashboardQuotationRead]
