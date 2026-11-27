import uuid
from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, Field


class InvoiceCreateRequest(BaseModel):
    visa_application_id: uuid.UUID
    agency_fee_tnd: Decimal = Field(default=Decimal("0.000"), ge=0)
    consular_fee_tnd: Decimal = Field(default=Decimal("0.000"), ge=0)
    service_fee_tnd: Decimal = Field(default=Decimal("0.000"), ge=0)
    due_date: date | None = None
    notes: str | None = Field(default=None, max_length=2000)


class PaymentCreateRequest(BaseModel):
    amount_tnd: Decimal = Field(gt=0)
    payment_method: str = Field(default="CASH", pattern="^(CASH|BANK_TRANSFER|CARD|CHECK)$")
    reference: str | None = Field(default=None, max_length=120)


class PaymentResponse(BaseModel):
    id: uuid.UUID
    amount_tnd: Decimal
    payment_method: str
    reference: str | None
    paid_at: datetime


class InvoiceResponse(BaseModel):
    id: uuid.UUID
    invoice_number: str
    visa_application_id: uuid.UUID
    visa_reference: str
    client_id: uuid.UUID
    client_full_name: str
    currency: str
    agency_fee_tnd: Decimal
    consular_fee_tnd: Decimal
    service_fee_tnd: Decimal
    total_amount_tnd: Decimal
    paid_amount_tnd: Decimal
    balance_due_tnd: Decimal
    status: str
    due_date: date | None
    notes: str | None
    payments: list[PaymentResponse]
    created_at: datetime


class DashboardSummaryResponse(BaseModel):
    total_clients: int
    total_visas: int
    active_slot_alerts: int
    total_groups: int
    billed_tnd: Decimal
    collected_tnd: Decimal
    balance_due_tnd: Decimal