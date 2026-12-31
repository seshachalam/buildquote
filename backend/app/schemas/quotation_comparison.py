from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel


class QuotationRevisionSummary(BaseModel):
    id: str
    revision_number: int
    label: str
    status: str
    subtotal: float
    grand_total: float


class QuotationItemFieldChange(BaseModel):
    field: str
    old_value: Any = None
    new_value: Any = None


class QuotationRevisionChangeRead(BaseModel):
    id: str
    old_item_id: str | None
    new_item_id: str | None
    change_type: str
    match_method: str
    confidence: float | None
    resolution: str
    old_snapshot: dict[str, Any] | None
    new_snapshot: dict[str, Any] | None
    changed_fields: list[QuotationItemFieldChange]
    financial_impact: float


class QuotationRevisionComparisonRead(BaseModel):
    id: str
    quotation_id: str
    previous_revision: QuotationRevisionSummary | None
    revision: QuotationRevisionSummary
    created_at: datetime
    changes: list[QuotationRevisionChangeRead]


class QuotationRevisionChangeDecision(BaseModel):
    decision: Literal["ACCEPT", "REJECT"]


class QuotationRevisionManualMatch(BaseModel):
    old_item_id: str
    new_item_id: str
