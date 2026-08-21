from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, field_validator


class ClientBase(BaseModel):
    client_type: str = "INDIVIDUAL"
    name: str
    company_name: str | None = None
    primary_contact_name: str | None = None
    phone: str | None = None
    alternate_phone: str | None = None
    email: EmailStr | None = None
    alternate_email: EmailStr | None = None
    website: str | None = None
    address: str | None = None
    city: str | None = None
    state: str | None = None
    country: str = "India"
    pin_code: str | None = None
    billing_address: str | None = None
    billing_city: str | None = None
    billing_state: str | None = None
    billing_country: str = "India"
    billing_pin_code: str | None = None
    gst_number: str | None = None
    gst_registered: bool = False
    gst_type: str | None = None
    pan_number: str | None = None
    notes: str | None = None

    @field_validator("gst_number")
    @classmethod
    def normalize_gst_number(cls, value: str | None) -> str | None:
        return value.upper().replace(" ", "") if value else value

    @field_validator("pan_number")
    @classmethod
    def normalize_pan_number(cls, value: str | None) -> str | None:
        return value.upper().replace(" ", "") if value else value


class ClientCreate(ClientBase):
    pass


class ClientRead(ClientBase):
    id: str
    client_code: str
    is_archived: bool
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


class ClientContactCreate(BaseModel):
    name: str
    role: str | None = None
    phone: str | None = None
    email: EmailStr | None = None
    contact_type: str = "OTHER"
    is_primary: bool = False


class ClientContactRead(ClientContactCreate):
    id: str
    client_id: str
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)
