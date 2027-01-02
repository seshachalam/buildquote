from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schemas.client import validate_indian_phone, validate_indian_state


class ProjectClientRead(BaseModel):
    id: str
    client_code: str
    name: str
    company_name: str | None = None
    primary_contact_name: str | None = None
    phone: str | None = None
    email: str | None = None
    address: str | None = None
    is_archived: bool
    model_config = ConfigDict(from_attributes=True)


class ProjectBase(BaseModel):
    # Loose types only: this base is shared with ProjectRead, so it must never reject
    # legacy rows stored before stricter validation existed.
    name: str
    client_id: str
    project_type: str = "OTHER"
    description: str | None = None
    site_address: str | None = None
    city: str | None = None
    state: str | None = None
    pin_code: str | None = None
    site_contact_name: str | None = None
    site_contact_phone: str | None = None
    scope_of_work: list[str] | None = None
    estimated_cost: float | None = None
    quoted_amount: float | None = None
    approved_contract_value: float | None = None
    advance_received: float | None = None
    tax_rate: float | None = None
    payment_terms: str | None = None
    status: str = "DRAFT"
    start_date: date | None = None
    expected_completion_date: date | None = None


class ProjectCreate(ProjectBase):
    name: str = Field(min_length=2, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    site_address: str | None = Field(default=None, max_length=500)
    city: str | None = Field(default=None, max_length=100)
    pin_code: str | None = Field(default=None, pattern=r"^[1-9][0-9]{5}$")
    site_contact_name: str | None = Field(default=None, max_length=200)
    site_contact_phone: str | None = Field(default=None, pattern=r"^(?:\+91[-\s]?)?[6-9][0-9]{9}$")
    estimated_cost: float | None = Field(default=None, ge=0)
    quoted_amount: float | None = Field(default=None, ge=0)
    approved_contract_value: float | None = Field(default=None, ge=0)
    advance_received: float | None = Field(default=None, ge=0)
    tax_rate: float | None = Field(default=None, ge=0, le=100)
    payment_terms: str | None = Field(default=None, max_length=200)

    @field_validator("state")
    @classmethod
    def validate_state(cls, value: str | None) -> str | None:
        return validate_indian_state(value)

    @field_validator("site_contact_phone")
    @classmethod
    def validate_phone(cls, value: str | None) -> str | None:
        return validate_indian_phone(value)

    @model_validator(mode="after")
    def validate_dates(self):
        if self.start_date and self.expected_completion_date and self.expected_completion_date < self.start_date:
            raise ValueError("Expected completion date must be on or after the start date")
        return self


class ProjectRead(ProjectBase):
    id: str
    project_code: str
    created_at: datetime
    updated_at: datetime
    total_revision_cost: float = 0
    client: ProjectClientRead
    model_config = ConfigDict(from_attributes=True)
