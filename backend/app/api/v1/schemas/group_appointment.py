import uuid
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field


class GroupCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    group_type: str = Field(default="FAMILY", pattern="^(FAMILY|CORPORATE|TOURISM_GROUP)$")
    destination_country: str = Field(min_length=2, max_length=80)
    travel_date: date | None = None
    lead_client_id: uuid.UUID | None = None
    notes: str | None = Field(default=None, max_length=2000)


class GroupMemberAddRequest(BaseModel):
    client_id: uuid.UUID
    member_role: str = Field(default="MEMBER", pattern="^(PRIMARY|SPOUSE|CHILD|EMPLOYEE|MEMBER)$")
    visa_application_id: uuid.UUID | None = None


class GroupMemberResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    client_id: uuid.UUID
    member_role: str
    visa_application_id: uuid.UUID | None
    client: dict[str, str | None]


class GroupResponse(BaseModel):
    id: uuid.UUID
    name: str
    group_type: str
    destination_country: str
    travel_date: date | None
    lead_client_id: uuid.UUID | None
    notes: str | None
    members: list[GroupMemberResponse]
    created_at: datetime


class AppointmentCreateRequest(BaseModel):
    visa_application_id: uuid.UUID
    provider: str = Field(default="TLScontact", min_length=2, max_length=60)
    center_city: str = Field(default="Tunis", min_length=2, max_length=80)
    appointment_at: datetime | None = None
    booking_reference: str | None = Field(default=None, max_length=100)
    status: str = Field(default="WAITING_SLOT", pattern="^(WAITING_SLOT|BOOKED|RESCHEDULED|COMPLETED|CANCELLED)$")
    alert_active: bool = True
    notes: str | None = Field(default=None, max_length=2000)


class AppointmentUpdateRequest(BaseModel):
    appointment_at: datetime | None = None
    booking_reference: str | None = Field(default=None, max_length=100)
    status: str | None = Field(default=None, pattern="^(WAITING_SLOT|BOOKED|RESCHEDULED|COMPLETED|CANCELLED)$")
    alert_active: bool | None = None
    notes: str | None = Field(default=None, max_length=2000)


class AppointmentResponse(BaseModel):
    id: uuid.UUID
    visa_application_id: uuid.UUID
    visa_reference: str
    client_full_name: str
    destination_country: str
    provider: str
    center_city: str
    appointment_at: datetime | None
    booking_reference: str | None
    status: str
    alert_active: bool
    notes: str | None
    created_at: datetime