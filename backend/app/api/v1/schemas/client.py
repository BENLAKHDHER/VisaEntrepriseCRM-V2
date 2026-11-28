import uuid
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class ClientBase(BaseModel):
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    email: EmailStr | None = None
    phone: str | None = Field(default=None, max_length=50)
    nationality: str | None = Field(default=None, min_length=2, max_length=3)
    date_of_birth: date | None = None
    national_id: str | None = Field(default=None, max_length=32)
    passport_number: str | None = Field(default=None, max_length=32)
    passport_issue_date: date | None = None
    passport_expiry: date | None = None
    notes: str | None = Field(default=None, max_length=2000)

    @field_validator("passport_number", "national_id", "nationality", mode="before")
    @classmethod
    def normalize_upper(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip().upper()
        return cleaned or None

    @field_validator("first_name", "last_name", "phone", mode="before")
    @classmethod
    def strip_strings(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class ClientCreate(ClientBase):
    pass


class ClientUpdate(BaseModel):
    first_name: str | None = Field(default=None, min_length=1, max_length=100)
    last_name: str | None = Field(default=None, min_length=1, max_length=100)
    email: EmailStr | None = None
    phone: str | None = Field(default=None, max_length=50)
    nationality: str | None = Field(default=None, min_length=2, max_length=3)
    date_of_birth: date | None = None
    national_id: str | None = Field(default=None, max_length=32)
    passport_number: str | None = Field(default=None, max_length=32)
    passport_issue_date: date | None = None
    passport_expiry: date | None = None
    notes: str | None = Field(default=None, max_length=2000)

    @field_validator("passport_number", "national_id", "nationality", mode="before")
    @classmethod
    def normalize_upper(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip().upper()
        return cleaned or None


class ClientResponse(ClientBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    created_at: datetime
    updated_at: datetime


class PaginatedClientsResponse(BaseModel):
    items: list[ClientResponse]
    total: int
    page: int
    page_size: int
    total_pages: int