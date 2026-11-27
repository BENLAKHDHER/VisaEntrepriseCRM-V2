from decimal import Decimal
import uuid
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field

from app.domain.value_objects.visa_stage import VisaStage


class VisaCreateRequest(BaseModel):
    client_id: uuid.UUID
    destination_country: str = Field(min_length=2, max_length=80)
    visa_type: str = Field(min_length=2, max_length=80)
    travel_date: date | None = None
    notes: str | None = Field(default=None, max_length=2000)


class MrzParseRequest(BaseModel):
    line_1: str = Field(min_length=1, max_length=60)
    line_2: str = Field(min_length=1, max_length=60)
    sync_client_profile: bool = True


class DocumentReviewRequest(BaseModel):
    decision: str = Field(pattern="^(VERIFIED|REJECTED)$")
    rejection_reason: str | None = Field(default=None, max_length=500)


class StageTransitionRequest(BaseModel):
    target_stage: VisaStage
    override_reason: str | None = Field(default=None, max_length=500)


class AssignOfficerRequest(BaseModel):
    officer_id: uuid.UUID | None = None


class VisaDocumentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    code: str
    label: str
    is_mandatory: bool
    status: str
    file_name: str | None
    rejection_reason: str | None
    verified_at: datetime | None


class ClientSummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    first_name: str
    last_name: str
    passport_number: str | None
    nationality: str | None
    date_of_birth: date | None
    passport_expiry: date | None


class VisaApplicationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    reference_number: str
    client_id: uuid.UUID
    client: ClientSummaryResponse
    assigned_officer_id: uuid.UUID | None
    destination_country: str
    visa_type: str
    stage: VisaStage
    travel_date: date | None
    notes: str | None
    mrz_verified: bool
    mrz_data: dict[str, str] | None
    documents: list[VisaDocumentResponse]
    payment_total: Decimal = Decimal("0.00")
    payment_deposit: Decimal = Decimal("0.00")
    payment_balance: Decimal = Decimal("0.00")
    payment_status: str = "PENDING"
    payment_currency: str = "TND"
    payment_due_date: date | None = None
    payment_note: str | None = None
    created_at: datetime
    updated_at: datetime


class PaginatedVisasResponse(BaseModel):
    items: list[VisaApplicationResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class PreSubmissionCheckResponse(BaseModel):
    ready: bool
    missing_mandatory_documents: list[str]
    rejected_documents: list[str]
    mrz_verified: bool