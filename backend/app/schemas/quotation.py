from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.project import ProjectClientRead
from app.schemas.quotation_import import QuotationItemRead


class QuotationRevisionCreate(BaseModel):
    reason: str | None = Field(default=None, max_length=500)
    notes: str | None = Field(default=None, max_length=2000)
    subtotal: float = Field(default=0, ge=0)
    discount: float = Field(default=0, ge=0)
    tax: float = Field(default=0, ge=0)
    grand_total: float = Field(default=0, ge=0)


class QuotationRevisionFromLatest(BaseModel):
    reason: str | None = Field(default=None, max_length=500)
    notes: str | None = Field(default=None, max_length=2000)


class QuotationRevisionRead(BaseModel):
    id: str
    quotation_id: str
    revision_number: int
    label: str
    source_filename: str | None = None
    reason: str | None = None
    notes: str | None = None
    status: str
    subtotal: float
    discount: float
    tax: float
    grand_total: float
    created_at: datetime
    approved_at: datetime | None = None
    items: list[QuotationItemRead] = Field(default_factory=list)
    model_config = ConfigDict(from_attributes=True)


class QuotationRead(BaseModel):
    id: str
    project_id: str
    quotation_number: str
    status: str
    current_revision_number: int
    created_at: datetime
    updated_at: datetime
    revisions: list[QuotationRevisionRead] = []
    model_config = ConfigDict(from_attributes=True)


class QuotationProjectRead(BaseModel):
    id: str
    project_code: str
    name: str
    client: ProjectClientRead
    model_config = ConfigDict(from_attributes=True)


class QuotationListRead(QuotationRead):
    project: QuotationProjectRead
