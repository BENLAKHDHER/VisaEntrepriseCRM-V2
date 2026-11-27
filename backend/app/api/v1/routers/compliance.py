import uuid
from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import CurrentUserContext, get_current_user
from app.infrastructure.database.models.client import Client
from app.infrastructure.database.models.visa import VisaApplication
from app.infrastructure.database.session import get_db

router = APIRouter(prefix="/compliance", tags=["compliance"])

SIX_MONTHS_DAYS = 180


class PassportAlertItem(BaseModel):
    client_id: uuid.UUID
    client_name: str
    passport_number: str | None
    passport_expiry: date | None
    reference_date: date
    days_remaining: int | None
    severity: Literal["EXPIRED", "UNDER_6_MONTHS", "MISSING_EXPIRY"]
    linked_visa_id: uuid.UUID | None = None
    linked_visa_reference: str | None = None
    destination_country: str | None = None


class DocumentIssueItem(BaseModel):
    code: str
    label: str
    status: str
    is_mandatory: bool
    rejection_reason: str | None = None


class VisaSubmissionCheckOut(BaseModel):
    visa_id: uuid.UUID
    reference_number: str
    client_name: str
    destination_country: str
    visa_type: str
    stage: str
    travel_date: date | None
    passport_number: str | None
    passport_expiry: date | None
    passport_days_remaining: int | None
    passport_valid_6_months: bool
    mrz_verified: bool
    mandatory_total: int
    mandatory_verified: int
    missing_or_unverified_docs: list[DocumentIssueItem]
    readiness_status: Literal["READY_FOR_SUBMISSION", "WARNING_MRZ_OR_EXPIRY", "BLOCKED_MISSING_DOCS"]
    blocking_reasons: list[str]


class ComplianceOverviewOut(BaseModel):
    reference_date: date
    threshold_days: int
    passport_alerts_count: int
    visas_checked_count: int
    ready_visas_count: int
    blocked_visas_count: int
    passport_alerts: list[PassportAlertItem]
    visa_checks: list[VisaSubmissionCheckOut]


def _evaluate_visa_check(visa: VisaApplication, today: date) -> VisaSubmissionCheckOut:
    client = visa.client
    ref_date = visa.travel_date if visa.travel_date and visa.travel_date > today else today
    expiry = client.passport_expiry if client else None

    passport_days_remaining: int | None = None
    passport_valid_6_months = False
    blocking_reasons: list[str] = []

    if expiry is None:
        blocking_reasons.append("Date d'expiration du passeport manquante sur le profil client.")
    else:
        passport_days_remaining = (expiry - ref_date).days
        if passport_days_remaining < 0:
            blocking_reasons.append(
                f"Passeport expiré ({abs(passport_days_remaining)} j avant la date de référence {ref_date.isoformat()})."
            )
        elif passport_days_remaining < SIX_MONTHS_DAYS:
            blocking_reasons.append(
                f"Validité du passeport inférieure à 6 mois ({passport_days_remaining} j restants au {ref_date.isoformat()})."
            )
        else:
            passport_valid_6_months = True

    mandatory_docs = [d for d in (visa.documents or []) if d.is_mandatory]
    verified_mandatory = [d for d in mandatory_docs if d.status == "VERIFIED"]
    issues: list[DocumentIssueItem] = []

    for doc in mandatory_docs:
        if doc.status != "VERIFIED":
            issues.append(
                DocumentIssueItem(
                    code=doc.code,
                    label=doc.label,
                    status=doc.status,
                    is_mandatory=doc.is_mandatory,
                    rejection_reason=doc.rejection_reason,
                )
            )
            blocking_reasons.append(f"Pièce obligatoire non validée : {doc.label} ({doc.status}).")

    if not visa.mrz_verified:
        blocking_reasons.append("Lecture / vérification MRZ du passeport non effectuée.")

    if len(issues) > 0 or not passport_valid_6_months and (expiry is None or (passport_days_remaining is not None and passport_days_remaining < 0)):
        readiness: Literal["READY_FOR_SUBMISSION", "WARNING_MRZ_OR_EXPIRY", "BLOCKED_MISSING_DOCS"] = "BLOCKED_MISSING_DOCS"
    elif not passport_valid_6_months or not visa.mrz_verified:
        readiness = "WARNING_MRZ_OR_EXPIRY"
    else:
        readiness = "READY_FOR_SUBMISSION"

    client_name = (
        f"{client.last_name} {client.first_name}".strip()
        if client
        else "Client inconnu"
    )

    return VisaSubmissionCheckOut(
        visa_id=visa.id,
        reference_number=visa.reference_number,
        client_name=client_name,
        destination_country=visa.destination_country,
        visa_type=visa.visa_type,
        stage=visa.stage,
        travel_date=visa.travel_date,
        passport_number=client.passport_number if client else None,
        passport_expiry=expiry,
        passport_days_remaining=passport_days_remaining,
        passport_valid_6_months=passport_valid_6_months,
        mrz_verified=visa.mrz_verified,
        mandatory_total=len(mandatory_docs),
        mandatory_verified=len(verified_mandatory),
        missing_or_unverified_docs=issues,
        readiness_status=readiness,
        blocking_reasons=blocking_reasons,
    )


@router.get("/overview", response_model=ComplianceOverviewOut)
async def get_compliance_overview(
    days_threshold: int = Query(default=SIX_MONTHS_DAYS, ge=30, le=365),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUserContext = Depends(get_current_user),
) -> ComplianceOverviewOut:
    today = date.today()

    visas_res = await db.scalars(
        select(VisaApplication)
        .where(VisaApplication.deleted_at.is_(None))
        .order_by(VisaApplication.created_at.desc())
    )
    visas = list(visas_res.all())

    clients_res = await db.scalars(
        select(Client)
        .where(Client.deleted_at.is_(None))
        .order_by(Client.last_name.asc(), Client.first_name.asc())
    )
    clients = list(clients_res.all())

    visa_by_client: dict[uuid.UUID, VisaApplication] = {}
    for v in visas:
        if v.client_id not in visa_by_client:
            visa_by_client[v.client_id] = v

    passport_alerts: list[PassportAlertItem] = []
    for c in clients:
        linked_visa = visa_by_client.get(c.id)
        ref_date = (
            linked_visa.travel_date
            if linked_visa and linked_visa.travel_date and linked_visa.travel_date > today
            else today
        )
        client_name = f"{c.last_name} {c.first_name}".strip()

        if c.passport_expiry is None:
            passport_alerts.append(
                PassportAlertItem(
                    client_id=c.id,
                    client_name=client_name,
                    passport_number=c.passport_number,
                    passport_expiry=None,
                    reference_date=ref_date,
                    days_remaining=None,
                    severity="MISSING_EXPIRY",
                    linked_visa_id=linked_visa.id if linked_visa else None,
                    linked_visa_reference=linked_visa.reference_number if linked_visa else None,
                    destination_country=linked_visa.destination_country if linked_visa else None,
                )
            )
            continue

        remaining = (c.passport_expiry - ref_date).days
        if remaining < 0:
            passport_alerts.append(
                PassportAlertItem(
                    client_id=c.id,
                    client_name=client_name,
                    passport_number=c.passport_number,
                    passport_expiry=c.passport_expiry,
                    reference_date=ref_date,
                    days_remaining=remaining,
                    severity="EXPIRED",
                    linked_visa_id=linked_visa.id if linked_visa else None,
                    linked_visa_reference=linked_visa.reference_number if linked_visa else None,
                    destination_country=linked_visa.destination_country if linked_visa else None,
                )
            )
        elif remaining < days_threshold:
            passport_alerts.append(
                PassportAlertItem(
                    client_id=c.id,
                    client_name=client_name,
                    passport_number=c.passport_number,
                    passport_expiry=c.passport_expiry,
                    reference_date=ref_date,
                    days_remaining=remaining,
                    severity="UNDER_6_MONTHS",
                    linked_visa_id=linked_visa.id if linked_visa else None,
                    linked_visa_reference=linked_visa.reference_number if linked_visa else None,
                    destination_country=linked_visa.destination_country if linked_visa else None,
                )
            )

    passport_alerts.sort(
        key=lambda a: (
            0 if a.severity == "EXPIRED" else (1 if a.severity == "UNDER_6_MONTHS" else 2),
            a.days_remaining if a.days_remaining is not None else 999999,
        )
    )

    visa_checks = [_evaluate_visa_check(v, today) for v in visas]
    ready_count = sum(1 for item in visa_checks if item.readiness_status == "READY_FOR_SUBMISSION")
    blocked_count = sum(1 for item in visa_checks if item.readiness_status != "READY_FOR_SUBMISSION")

    return ComplianceOverviewOut(
        reference_date=today,
        threshold_days=days_threshold,
        passport_alerts_count=len(passport_alerts),
        visas_checked_count=len(visa_checks),
        ready_visas_count=ready_count,
        blocked_visas_count=blocked_count,
        passport_alerts=passport_alerts,
        visa_checks=visa_checks,
    )


@router.get("/visas/{visa_id}/pre-submission-check", response_model=VisaSubmissionCheckOut)
async def check_visa_pre_submission(
    visa_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUserContext = Depends(get_current_user),
) -> VisaSubmissionCheckOut:
    visa = await db.scalar(
        select(VisaApplication).where(
            VisaApplication.id == visa_id,
            VisaApplication.deleted_at.is_(None),
        )
    )
    if visa is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dossier visa introuvable",
        )
    return _evaluate_visa_check(visa, date.today())