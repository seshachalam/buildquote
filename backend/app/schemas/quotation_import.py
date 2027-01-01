from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


class QuotationItemNumericOverride(BaseModel):
    item_index: int = Field(ge=0)
    quantity: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    rate: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    amount: float | None = Field(default=None, ge=0, allow_inf_nan=False)


class QuotationImportItemUpdate(BaseModel):
    item_index: int | None = Field(default=None, ge=0)
    section_name: str | None = Field(default=None, max_length=200)
    sl_no: str | None = Field(default=None, max_length=20)
    description: str = Field(min_length=1)
    quantity: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    unit: str | None = Field(default=None, max_length=30)
    rate: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    amount: float | None = Field(default=None, ge=0, allow_inf_nan=False)

    @field_validator("description")
    @classmethod
    def description_must_not_be_blank(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Description is required")
        return cleaned


class QuotationImportConfirm(BaseModel):
    items: list[QuotationImportItemUpdate] | None = None
    item_values: list[QuotationItemNumericOverride] = Field(default_factory=list)


class QuotationRevisionItemValueUpdate(BaseModel):
    id: str | None = None
    section_name: str | None = Field(default=None, max_length=200)
    sl_no: str | None = Field(default=None, max_length=20)
    description: str | None = Field(default=None, min_length=1)
    quantity: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    unit: str | None = Field(default=None, max_length=30)
    rate: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    amount: float | None = Field(default=None, ge=0, allow_inf_nan=False)

    @field_validator("description")
    @classmethod
    def description_must_not_be_blank(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Description is required")
        return cleaned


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
