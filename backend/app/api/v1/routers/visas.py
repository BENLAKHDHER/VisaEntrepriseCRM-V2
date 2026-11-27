from datetime import datetime, timezone
from typing import Literal
from pydantic import BaseModel, Field
import math
import secrets
import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import CurrentUserContext, require_permission
from app.api.v1.schemas.visa import (
    AssignOfficerRequest,
    DocumentReviewRequest,
    MrzParseRequest,
    PaginatedVisasResponse,
    PreSubmissionCheckResponse,
    StageTransitionRequest,
    VisaApplicationResponse,
    VisaCreateRequest,
)
from app.core.rbac import Permission
from app.domain.value_objects.passport_mrz import PassportMRZ
from app.domain.value_objects.visa_stage import VisaStage, validate_stage_transition
from app.infrastructure.database.models import AuditLog, Client, VisaApplication, VisaDocument
from app.infrastructure.database.session import get_db

router = APIRouter(prefix="/visa-applications", tags=["Visa Applications"])

UPLOAD_ROOT = Path("/app/uploads/visas")

DEFAULT_CHECKLIST: list[tuple[str, str, bool]] = [
    ("PASSPORT_SCAN", "Copie biométrique du passeport (valide > 6 mois)", True),
    ("ID_PHOTO", "Photo d'identité biométrique aux normes", True),
    ("BANK_STATEMENT", "Relevés bancaires des 3 derniers mois", True),
    ("FLIGHT_HOTEL", "Réservation billet d'avion & hébergement", True),
    ("INSURANCE", "Assurance voyage internationale", True),
    ("COVER_LETTER", "Lettre explicative / invitation", False),
]


def _generate_reference() -> str:
    year = datetime.now(timezone.utc).year
    token = secrets.token_hex(3).upper()
    return f"VISA-{year}-{token}"


async def _get_visa_or_404(db: AsyncSession, visa_id: uuid.UUID) -> VisaApplication:
    stmt = select(VisaApplication).where(
        VisaApplication.id == visa_id,
        VisaApplication.deleted_at.is_(None),
    )
    visa = (await db.execute(stmt)).scalar_one_or_none()
    if visa is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dossier visa introuvable")
    return visa


@router.get("", response_model=PaginatedVisasResponse)
async def list_visa_applications(
    q: str | None = Query(default=None, max_length=100),
    stage: VisaStage | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: CurrentUserContext = Depends(require_permission(Permission.VISA_READ.value)),
    db: AsyncSession = Depends(get_db),
) -> PaginatedVisasResponse:
    filters = [VisaApplication.deleted_at.is_(None)]
    if stage is not None:
        filters.append(VisaApplication.stage == stage.value)

    stmt = select(VisaApplication).join(Client, VisaApplication.client_id == Client.id).where(*filters)
    count_stmt = select(func.count(VisaApplication.id)).join(Client, VisaApplication.client_id == Client.id).where(*filters)

    if q and q.strip():
        pattern = f"%{q.strip()}%"
        search_clause = or_(
            VisaApplication.reference_number.ilike(pattern),
            VisaApplication.destination_country.ilike(pattern),
            Client.first_name.ilike(pattern),
            Client.last_name.ilike(pattern),
            Client.passport_number.ilike(pattern),
        )
        stmt = stmt.where(search_clause)
        count_stmt = count_stmt.where(search_clause)

    total = int((await db.execute(count_stmt)).scalar_one())
    rows = list(
        (
            await db.execute(
                stmt.order_by(VisaApplication.created_at.desc())
                .offset((page - 1) * page_size)
                .limit(page_size)
            )
        )
        .scalars()
        .all()
    )

    return PaginatedVisasResponse(
        items=[VisaApplicationResponse.model_validate(r) for r in rows],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=max(1, math.ceil(total / page_size)),
    )


@router.post("", response_model=VisaApplicationResponse, status_code=status.HTTP_201_CREATED)
async def create_visa_application(
    payload: VisaCreateRequest,
    request: Request,
    current_user: CurrentUserContext = Depends(require_permission(Permission.VISA_WRITE.value)),
    db: AsyncSession = Depends(get_db),
) -> VisaApplicationResponse:
    client = (
        await db.execute(select(Client).where(Client.id == payload.client_id, Client.deleted_at.is_(None)))
    ).scalar_one_or_none()
    if client is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Client introuvable")

    actor_uuid = uuid.UUID(current_user.user_id)
    visa = VisaApplication(
        reference_number=_generate_reference(),
        client_id=client.id,
        assigned_officer_id=actor_uuid,
        destination_country=payload.destination_country.strip(),
        visa_type=payload.visa_type.strip(),
        stage=VisaStage.DOCUMENTS_PENDING.value,
        travel_date=payload.travel_date,
        notes=payload.notes,
        created_by=actor_uuid,
        documents=[
            VisaDocument(code=code, label=label, is_mandatory=mandatory, sort_order=idx, status="MISSING")
            for idx, (code, label, mandatory) in enumerate(DEFAULT_CHECKLIST)
        ],
    )
    db.add(visa)
    await db.flush()

    db.add(
        AuditLog(
            actor_id=actor_uuid,
            actor_email=current_user.email,
            action="VISA_APPLICATION_CREATED",
            entity_type="VisaApplication",
            entity_id=str(visa.id),
            details={"reference": visa.reference_number, "destination": visa.destination_country},
            ip_address=request.client.host if request.client else None,
        )
    )
    await db.commit()
    return VisaApplicationResponse.model_validate(await _get_visa_or_404(db, visa.id))


@router.get("/{visa_id}", response_model=VisaApplicationResponse)
async def get_visa_application(
    visa_id: uuid.UUID,
    _: CurrentUserContext = Depends(require_permission(Permission.VISA_READ.value)),
    db: AsyncSession = Depends(get_db),
) -> VisaApplicationResponse:
    visa = await _get_visa_or_404(db, visa_id)
    return VisaApplicationResponse.model_validate(visa)


@router.post("/{visa_id}/mrz", response_model=VisaApplicationResponse)
async def parse_and_attach_mrz(
    visa_id: uuid.UUID,
    payload: MrzParseRequest,
    request: Request,
    current_user: CurrentUserContext = Depends(require_permission(Permission.VISA_WRITE.value)),
    db: AsyncSession = Depends(get_db),
) -> VisaApplicationResponse:
    visa = await _get_visa_or_404(db, visa_id)
    try:
        parsed = PassportMRZ.parse(payload.line_1, payload.line_2)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc

    mrz_dict = {
        "document_type": parsed.document_type,
        "issuing_country": parsed.issuing_country,
        "last_name": parsed.last_name,
        "first_name": parsed.first_name,
        "passport_number": parsed.passport_number,
        "nationality": parsed.nationality,
        "date_of_birth": parsed.date_of_birth.isoformat(),
        "sex": parsed.sex,
        "expiry_date": parsed.expiry_date.isoformat(),
    }
    visa.mrz_verified = True
    visa.mrz_data = mrz_dict

    if payload.sync_client_profile:
        visa.client.last_name = parsed.last_name or visa.client.last_name
        visa.client.first_name = parsed.first_name or visa.client.first_name
        visa.client.passport_number = parsed.passport_number
        visa.client.nationality = parsed.nationality
        visa.client.date_of_birth = parsed.date_of_birth
        visa.client.passport_expiry = parsed.expiry_date

    db.add(
        AuditLog(
            actor_id=uuid.UUID(current_user.user_id),
            actor_email=current_user.email,
            action="VISA_MRZ_VERIFIED",
            entity_type="VisaApplication",
            entity_id=str(visa.id),
            details={"passport_number": parsed.passport_number, "sync_client": payload.sync_client_profile},
            ip_address=request.client.host if request.client else None,
        )
    )
    await db.commit()
    return VisaApplicationResponse.model_validate(await _get_visa_or_404(db, visa.id))


@router.post("/{visa_id}/documents/{doc_id}/upload", response_model=VisaApplicationResponse)
async def upload_visa_document(
    visa_id: uuid.UUID,
    doc_id: uuid.UUID,
    file: UploadFile = File(...),
    current_user: CurrentUserContext = Depends(require_permission(Permission.VISA_WRITE.value)),
    db: AsyncSession = Depends(get_db),
) -> VisaApplicationResponse:
    visa = await _get_visa_or_404(db, visa_id)
    doc = next((d for d in visa.documents if d.id == doc_id), None)
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pièce introuvable dans la checklist")

    target_dir = UPLOAD_ROOT / str(visa.id)
    target_dir.mkdir(parents=True, exist_ok=True)
    safe_name = f"{doc.code}_{secrets.token_hex(4)}_{Path(file.filename or 'document.bin').name}"
    dest = target_dir / safe_name
    content = await file.read()
    dest.write_bytes(content)

    doc.file_name = file.filename or safe_name
    doc.storage_path = str(dest)
    doc.mime_type = file.content_type
    doc.status = "UPLOADED"
    doc.rejection_reason = None

    db.add(
        AuditLog(
            actor_id=uuid.UUID(current_user.user_id),
            actor_email=current_user.email,
            action="VISA_DOCUMENT_UPLOADED",
            entity_type="VisaDocument",
            entity_id=str(doc.id),
            details={"visa_id": str(visa.id), "code": doc.code, "file_name": doc.file_name},
        )
    )
    await db.commit()
    return VisaApplicationResponse.model_validate(await _get_visa_or_404(db, visa.id))


@router.patch("/{visa_id}/documents/{doc_id}/review", response_model=VisaApplicationResponse)
async def review_visa_document(
    visa_id: uuid.UUID,
    doc_id: uuid.UUID,
    payload: DocumentReviewRequest,
    current_user: CurrentUserContext = Depends(require_permission(Permission.DOCUMENT_VERIFY.value)),
    db: AsyncSession = Depends(get_db),
) -> VisaApplicationResponse:
    visa = await _get_visa_or_404(db, visa_id)
    doc = next((d for d in visa.documents if d.id == doc_id), None)
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pièce introuvable")

    if payload.decision == "REJECTED" and not (payload.rejection_reason and payload.rejection_reason.strip()):
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Un motif de rejet est obligatoire.")

    actor_uuid = uuid.UUID(current_user.user_id)
    doc.status = payload.decision
    doc.rejection_reason = payload.rejection_reason.strip() if payload.decision == "REJECTED" and payload.rejection_reason else None
    doc.verified_by = actor_uuid
    doc.verified_at = datetime.now(timezone.utc)

    db.add(
        AuditLog(
            actor_id=actor_uuid,
            actor_email=current_user.email,
            action=f"VISA_DOCUMENT_{payload.decision}",
            entity_type="VisaDocument",
            entity_id=str(doc.id),
            details={"visa_id": str(visa.id), "code": doc.code, "reason": doc.rejection_reason},
        )
    )
    await db.commit()
    return VisaApplicationResponse.model_validate(await _get_visa_or_404(db, visa.id))


@router.get("/{visa_id}/documents/{doc_id}/download")
async def download_visa_document(
    visa_id: uuid.UUID,
    doc_id: uuid.UUID,
    _: CurrentUserContext = Depends(require_permission(Permission.VISA_READ.value)),
    db: AsyncSession = Depends(get_db),
) -> FileResponse:
    visa = await _get_visa_or_404(db, visa_id)
    doc = next((d for d in visa.documents if d.id == doc_id), None)
    if doc is None or not doc.storage_path or not Path(doc.storage_path).exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Fichier introuvable sur le serveur")
    return FileResponse(path=doc.storage_path, filename=doc.file_name or "document", media_type=doc.mime_type)


@router.get("/{visa_id}/pre-submission-check", response_model=PreSubmissionCheckResponse)
async def pre_submission_check(
    visa_id: uuid.UUID,
    _: CurrentUserContext = Depends(require_permission(Permission.VISA_READ.value)),
    db: AsyncSession = Depends(get_db),
) -> PreSubmissionCheckResponse:
    visa = await _get_visa_or_404(db, visa_id)
    missing = [d.label for d in visa.documents if d.is_mandatory and d.status != "VERIFIED"]
    rejected = [d.label for d in visa.documents if d.status == "REJECTED"]
    ready = len(missing) == 0 and len(rejected) == 0 and visa.mrz_verified
    return PreSubmissionCheckResponse(
        ready=ready,
        missing_mandatory_documents=missing,
        rejected_documents=rejected,
        mrz_verified=visa.mrz_verified,
    )


@router.post("/{visa_id}/transition", response_model=VisaApplicationResponse)
async def transition_visa_stage(
    visa_id: uuid.UUID,
    payload: StageTransitionRequest,
    request: Request,
    current_user: CurrentUserContext = Depends(require_permission(Permission.VISA_WRITE.value)),
    db: AsyncSession = Depends(get_db),
) -> VisaApplicationResponse:
    visa = await _get_visa_or_404(db, visa_id)
    current_stage = VisaStage(visa.stage)

    if payload.target_stage == VisaStage.APPROVED and Permission.VISA_APPROVE.value not in current_user.permissions:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Permission visa:approve requise pour approuver.")

    try:
        validate_stage_transition(current_stage, payload.target_stage)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc

    if payload.target_stage in {VisaStage.READY_FOR_SUBMISSION, VisaStage.SUBMITTED}:
        unverified = [d.label for d in visa.documents if d.is_mandatory and d.status != "VERIFIED"]
        if (unverified or not visa.mrz_verified) and not (payload.override_reason and payload.override_reason.strip()):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Contrôle pré-soumission incomplet (MRZ ou pièces obligatoires non validées). Fournissez un motif de dérogation.",
            )

    previous_stage = visa.stage
    visa.stage = payload.target_stage.value

    db.add(
        AuditLog(
            actor_id=uuid.UUID(current_user.user_id),
            actor_email=current_user.email,
            action="VISA_STAGE_TRANSITIONED",
            entity_type="VisaApplication",
            entity_id=str(visa.id),
            details={"from": previous_stage, "to": visa.stage, "override_reason": payload.override_reason},
            ip_address=request.client.host if request.client else None,
        )
    )
    await db.commit()
    return VisaApplicationResponse.model_validate(await _get_visa_or_404(db, visa.id))


@router.patch("/{visa_id}/assign", response_model=VisaApplicationResponse)
async def assign_visa_officer(
    visa_id: uuid.UUID,
    payload: AssignOfficerRequest,
    current_user: CurrentUserContext = Depends(require_permission(Permission.VISA_ASSIGN.value)),
    db: AsyncSession = Depends(get_db),
) -> VisaApplicationResponse:
    visa = await _get_visa_or_404(db, visa_id)
    visa.assigned_officer_id = payload.officer_id
    db.add(
        AuditLog(
            actor_id=uuid.UUID(current_user.user_id),
            actor_email=current_user.email,
            action="VISA_OFFICER_ASSIGNED",
            entity_type="VisaApplication",
            entity_id=str(visa.id),
            details={"assigned_officer_id": str(payload.officer_id) if payload.officer_id else None},
        )
    )
    await db.commit()
    return VisaApplicationResponse.model_validate(await _get_visa_or_404(db, visa.id))


@router.delete("/{visa_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_visa_application(
    visa_id: uuid.UUID,
    request: Request,
    current_user: CurrentUserContext = Depends(require_permission(Permission.VISA_DELETE.value)),
    db: AsyncSession = Depends(get_db),
) -> None:
    visa = await _get_visa_or_404(db, visa_id)
    ref = visa.reference_number
    await db.delete(visa)
    db.add(
        AuditLog(
            actor_id=uuid.UUID(current_user.user_id),
            actor_email=current_user.email,
            action="VISA_APPLICATION_HARD_DELETED",
            entity_type="VisaApplication",
            entity_id=str(visa_id),
            details={"reference_number": ref},
            ip_address=request.client.host if request.client else None,
        )
    )
    await db.commit()

class VerifyDocumentPayload(BaseModel):
    status: Literal["VERIFIED", "REJECTED"]
    rejection_reason: str | None = Field(default=None, max_length=500)


@router.patch("/{visa_id}/documents/{document_id}/verify", response_model=VisaApplicationResponse)
async def verify_visa_document(
    visa_id: uuid.UUID,
    document_id: uuid.UUID,
    payload: VerifyDocumentPayload,
    request: Request,
    current_user: CurrentUserContext = Depends(require_permission(Permission.VISA_WRITE.value)),
    db: AsyncSession = Depends(get_db),
) -> VisaApplicationResponse:
    visa = await _get_visa_or_404(db, visa_id)
    target_doc = next((d for d in visa.documents if d.id == document_id), None)
    if target_doc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pièce justificative introuvable dans ce dossier.",
        )

    if payload.status == "VERIFIED" and target_doc.status == "MISSING" and not target_doc.file_name and not target_doc.storage_path:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Impossible de valider une pièce non téléversée (statut MISSING).",
        )

    target_doc.status = payload.status
    target_doc.rejection_reason = payload.rejection_reason.strip() if (payload.status == "REJECTED" and payload.rejection_reason) else None
    try:
        target_doc.verified_by = uuid.UUID(current_user.user_id)
    except ValueError:
        target_doc.verified_by = None
    target_doc.verified_at = datetime.now(timezone.utc)

    db.add(
        AuditLog(
            actor_id=target_doc.verified_by,
            actor_email=current_user.email,
            action="VISA_DOCUMENT_VERIFIED" if payload.status == "VERIFIED" else "VISA_DOCUMENT_REJECTED",
            entity_type="VisaDocument",
            entity_id=str(target_doc.id),
            details={
                "visa_id": str(visa.id),
                "reference_number": visa.reference_number,
                "code": target_doc.code,
                "label": target_doc.label,
                "status": target_doc.status,
                "rejection_reason": target_doc.rejection_reason,
            },
            ip_address=request.client.host if request.client else None,
        )
    )
    await db.commit()
    return VisaApplicationResponse.model_validate(await _get_visa_or_404(db, visa.id))


from datetime import date
from decimal import Decimal


class VisaUpdateRequest(BaseModel):
    destination_country: str | None = Field(default=None, min_length=2, max_length=120)
    visa_type: str | None = Field(default=None, min_length=2, max_length=120)
    travel_date: str | None = None
    notes: str | None = None
    payment_total: Decimal | None = Field(default=None, ge=Decimal("0.00"))
    payment_deposit: Decimal | None = Field(default=None, ge=Decimal("0.00"))
    payment_balance: Decimal | None = Field(default=None, ge=Decimal("0.00"))
    payment_status: Literal["PENDING", "DEPOSIT_PAID", "PAID"] | None = None
    payment_currency: str | None = Field(default=None, min_length=3, max_length=8)
    payment_due_date: str | None = None
    payment_note: str | None = Field(default=None, max_length=1000)


@router.patch("/{visa_id}", response_model=VisaApplicationResponse)
async def update_visa_application(
    visa_id: uuid.UUID,
    payload: VisaUpdateRequest,
    request: Request,
    current_user: CurrentUserContext = Depends(require_permission(Permission.VISA_WRITE.value)),
    db: AsyncSession = Depends(get_db),
) -> VisaApplicationResponse:
    visa = await _get_visa_or_404(db, visa_id)
    updates: dict[str, object] = {}

    if payload.destination_country is not None and payload.destination_country.strip():
        visa.destination_country = payload.destination_country.strip()
        updates["destination_country"] = visa.destination_country

    if payload.visa_type is not None and payload.visa_type.strip():
        visa.visa_type = payload.visa_type.strip()
        updates["visa_type"] = visa.visa_type

    if "travel_date" in payload.model_fields_set:
        visa.travel_date = date.fromisoformat(payload.travel_date) if payload.travel_date else None
        updates["travel_date"] = payload.travel_date

    if "notes" in payload.model_fields_set:
        visa.notes = payload.notes.strip() if payload.notes and payload.notes.strip() else None
        updates["notes"] = visa.notes

    if payload.payment_total is not None:
        visa.payment_total = payload.payment_total.quantize(Decimal("0.01"))
        updates["payment_total"] = str(visa.payment_total)

    if payload.payment_deposit is not None:
        visa.payment_deposit = payload.payment_deposit.quantize(Decimal("0.01"))
        updates["payment_deposit"] = str(visa.payment_deposit)

    if payload.payment_currency is not None and payload.payment_currency.strip():
        visa.payment_currency = payload.payment_currency.strip().upper()
        updates["payment_currency"] = visa.payment_currency

    if "payment_due_date" in payload.model_fields_set:
        visa.payment_due_date = (
            date.fromisoformat(payload.payment_due_date) if payload.payment_due_date else None
        )
        updates["payment_due_date"] = payload.payment_due_date

    if "payment_note" in payload.model_fields_set:
        visa.payment_note = (
            payload.payment_note.strip()
            if payload.payment_note and payload.payment_note.strip()
            else None
        )
        updates["payment_note"] = visa.payment_note

    if (
        payload.payment_total is not None
        or payload.payment_deposit is not None
        or payload.payment_balance is not None
        or payload.payment_status is not None
    ):
        total = Decimal(visa.payment_total or 0)
        deposit = Decimal(visa.payment_deposit or 0)
        visa.payment_balance = max(Decimal("0.00"), total - deposit).quantize(Decimal("0.01"))
        updates["payment_balance"] = str(visa.payment_balance)

        if payload.payment_status is not None:
            visa.payment_status = payload.payment_status
        elif total > Decimal("0.00") and deposit >= total:
            visa.payment_status = "PAID"
        elif deposit > Decimal("0.00"):
            visa.payment_status = "DEPOSIT_PAID"
        else:
            visa.payment_status = "PENDING"
        updates["payment_status"] = str(visa.payment_status)

    db.add(
        AuditLog(
            actor_id=uuid.UUID(current_user.user_id),
            actor_email=current_user.email,
            action="VISA_APPLICATION_UPDATED",
            entity_type="VisaApplication",
            entity_id=str(visa.id),
            details={"reference": visa.reference_number, "updates": updates},
            ip_address=request.client.host if request.client else None,
        )
    )
    await db.commit()
    return VisaApplicationResponse.model_validate(await _get_visa_or_404(db, visa.id))


@router.post("/{visa_id}/checklist/regenerate", response_model=VisaApplicationResponse)
async def regenerate_visa_checklist(
    visa_id: uuid.UUID,
    request: Request,
    current_user: CurrentUserContext = Depends(require_permission(Permission.VISA_WRITE.value)),
    db: AsyncSession = Depends(get_db),
) -> VisaApplicationResponse:
    visa = await _get_visa_or_404(db, visa_id)

    kept_docs = [
        doc for doc in visa.documents if doc.status in {"UPLOADED", "VERIFIED"} or doc.file_name
    ]
    kept_codes = {doc.code for doc in kept_docs}

    for doc in list(visa.documents):
        if doc not in kept_docs:
            visa.documents.remove(doc)
    await db.flush()

    next_order = len(kept_docs)
    for code, label, mandatory in DEFAULT_CHECKLIST:
        if code not in kept_codes:
            visa.documents.append(
                VisaDocument(
                    code=code,
                    label=label,
                    is_mandatory=mandatory,
                    sort_order=next_order,
                    status="MISSING",
                )
            )
            next_order += 1

    db.add(
        AuditLog(
            actor_id=uuid.UUID(current_user.user_id),
            actor_email=current_user.email,
            action="VISA_CHECKLIST_REGENERATED",
            entity_type="VisaApplication",
            entity_id=str(visa.id),
            details={"reference": visa.reference_number, "preserved_docs": len(kept_docs)},
            ip_address=request.client.host if request.client else None,
        )
    )
    await db.commit()
    return VisaApplicationResponse.model_validate(await _get_visa_or_404(db, visa.id))
