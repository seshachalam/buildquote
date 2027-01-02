import re
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

INDIAN_STATES_AND_UTS = {
    "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat",
    "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra",
    "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim",
    "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal", "Andaman and Nicobar Islands",
    "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir", "Ladakh",
    "Lakshadweep", "Puducherry",
}


def validate_indian_phone(value: str | None) -> str | None:
    if value is None or not value.strip():
        return None

    phone = value.strip()
    normalized = re.sub(r"[\s-]", "", phone)

    if normalized.startswith("+91"):
        normalized = normalized[3:]

    if re.fullmatch(r"[6-9]\d{9}", normalized):
        return normalized

    if (
        re.fullmatch(r"(?:0|\+91[-\s]?)[1-9]\d{1,3}[-\s]?[2-6]\d{5,7}", phone)
        and len(normalized.removeprefix("0")) == 10
    ):
        return "0" + normalized.removeprefix("0")

    raise ValueError(
        "Enter a valid mobile or landline number with STD code"
    )


def validate_indian_state(value: str | None) -> str | None:
    if value is None or not value.strip():
        return None
    normalized = value.strip()
    if normalized not in INDIAN_STATES_AND_UTS:
        raise ValueError("Enter a valid Indian state or union territory")
    return normalized


class ClientBase(BaseModel):
    # Loose types only: this base is shared with ClientRead, so it must never reject
    # legacy rows stored before stricter validation existed.
    client_type: str = "INDIVIDUAL"
    name: str
    company_name: str | None = None
    primary_contact_name: str | None = None
    phone: str | None = None
    alternate_phone: str | None = None
    email: str | None = None
    alternate_email: str | None = None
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


class ClientCreate(ClientBase):
    name: str = Field(min_length=2, max_length=200)
    company_name: str | None = Field(default=None, max_length=200)
    primary_contact_name: str | None = Field(default=None, max_length=200)
    email: EmailStr | None = None
    alternate_email: EmailStr | None = None
    address: str | None = Field(default=None, max_length=500)
    city: str | None = Field(default=None, max_length=100)
    pin_code: str | None = Field(default=None, pattern=r"^[1-9][0-9]{5}$")
    billing_address: str | None = Field(default=None, max_length=500)
    billing_city: str | None = Field(default=None, max_length=100)
    billing_pin_code: str | None = Field(default=None, pattern=r"^[1-9][0-9]{5}$")

    @field_validator("phone", "alternate_phone")
    @classmethod
    def validate_phone(cls, value: str | None) -> str | None:
        return validate_indian_phone(value)

    @field_validator("state", "billing_state")
    @classmethod
    def validate_state(cls, value: str | None) -> str | None:
        return validate_indian_state(value)

    @field_validator("gst_number")
    @classmethod
    def normalize_gst_number(cls, value: str | None) -> str | None:
        normalized = value.upper().replace(" ", "") if value else value
        if normalized and not re.fullmatch(r"\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]", normalized):
            raise ValueError("Enter a valid GSTIN")
        return normalized

    @field_validator("pan_number")
    @classmethod
    def normalize_pan_number(cls, value: str | None) -> str | None:
        normalized = value.upper().replace(" ", "") if value else value
        if normalized and not re.fullmatch(r"[A-Z]{5}\d{4}[A-Z]", normalized):
            raise ValueError("Enter a valid PAN")
        return normalized


class ClientRead(ClientBase):
    id: str
    client_code: str
    is_archived: bool
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


class ClientContactCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    role: str | None = Field(default=None, max_length=100)
    phone: str | None = None
    email: EmailStr | None = None
    contact_type: str = "OTHER"
    is_primary: bool = False

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, value: str | None) -> str | None:
        return validate_indian_phone(value)


class ClientContactRead(BaseModel):
    id: str
    client_id: str
    name: str
    role: str | None = None
    phone: str | None = None
    email: str | None = None
    contact_type: str = "OTHER"
    is_primary: bool = False
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)
