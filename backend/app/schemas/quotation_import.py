from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class QuotationItemNumericOverride(BaseModel):
    item_index: int = Field(ge=0)
    quantity: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    rate: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    amount: float | None = Field(default=None, ge=0, allow_inf_nan=False)


class QuotationImportConfirm(BaseModel):
    item_values: list[QuotationItemNumericOverride] = Field(default_factory=list)


class QuotationRevisionItemValueUpdate(BaseModel):
    id: str
    quantity: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    rate: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    amount: float | None = Field(default=None, ge=0, allow_inf_nan=False)


class QuotationRevisionItemsUpdate(BaseModel):
    items: list[QuotationRevisionItemValueUpdate] = Field(min_length=1)


class QuotationItemPreview(BaseModel):
    section_name: str | None = None
    sl_no: str | None = None
    description: str
    quantity: float | None = None
    unit: str | None = None
    rate: float | None = None
    amount: float | None = None
    source_sheet: str
    source_row: int


class QuotationSheetInfo(BaseModel):
    name: str
    classification: str
    item_count: int
    parsed: bool


class QuotationImportRead(BaseModel):
    id: str
    quotation_id: str
    original_filename: str
    status: str
    detected_sheets: list[QuotationSheetInfo]
    warnings: list[str]
    workbook_metadata: dict[str, str]
    parsed_items: list[QuotationItemPreview]
    subtotal: float
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class QuotationItemRead(BaseModel):
    id: str
    revision_id: str
    item_order: int
    section_name: str | None = None
    sl_no: str | None = None
    description: str
    quantity: float | None = None
    unit: str | None = None
    rate: float | None = None
    amount: float | None = None
    source_sheet: str
    source_row: int
    model_config = ConfigDict(from_attributes=True)
