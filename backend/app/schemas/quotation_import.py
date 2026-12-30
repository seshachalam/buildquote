from datetime import datetime

from pydantic import BaseModel, ConfigDict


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
