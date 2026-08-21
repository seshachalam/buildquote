from datetime import date, datetime

from pydantic import BaseModel, ConfigDict


class ProjectBase(BaseModel):
    name: str
    client_id: str
    project_type: str = "OTHER"
    description: str | None = None
    site_address: str | None = None
    city: str | None = None
    state: str | None = None
    pin_code: str | None = None
    status: str = "DRAFT"
    start_date: date | None = None
    expected_completion_date: date | None = None


class ProjectCreate(ProjectBase):
    pass


class ProjectRead(ProjectBase):
    id: str
    project_code: str
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)
