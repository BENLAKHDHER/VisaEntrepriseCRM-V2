import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import CurrentUserContext, require_permission
from app.api.v1.schemas.group_appointment import (
    AppointmentCreateRequest,
    AppointmentResponse,
    AppointmentUpdateRequest,
)
from app.core.rbac import Permission
from app.infrastructure.database.models import AuditLog, ConsularAppointment, VisaApplication
from app.infrastructure.database.session import get_db

router = APIRouter(prefix="/appointments", tags=["Consular Appointments & Slot Alerts"])


def _serialize_appointment(appt: ConsularAppointment) -> AppointmentResponse:
    visa = appt.visa_application
    return AppointmentResponse(
        id=appt.id,
        visa_application_id=appt.visa_application_id,
        visa_reference=visa.reference_number,
        client_full_name=f"{visa.client.last_name} {visa.client.first_name}",
        destination_country=visa.destination_country,
        provider=appt.provider,
        center_city=appt.center_city,
        appointment_at=appt.appointment_at,
        booking_reference=appt.booking_reference,
        status=appt.status,
        alert_active=appt.alert_active,
        notes=appt.notes,
        created_at=appt.created_at,
    )


@router.get("", response_model=list[AppointmentResponse])
async def list_appointments(
    status_filter: str | None = Query(default=None, alias="status"),
    alerts_only: bool = Query(default=False),
    _: CurrentUserContext = Depends(require_permission(Permission.VISA_READ.value)),
    db: AsyncSession = Depends(get_db),
) -> list[AppointmentResponse]:
    stmt = select(ConsularAppointment).order_by(ConsularAppointment.created_at.desc())
    if status_filter:
        stmt = stmt.where(ConsularAppointment.status == status_filter)
    if alerts_only:
        stmt = stmt.where(ConsularAppointment.alert_active.is_(True))
    rows = list((await db.execute(stmt)).scalars().all())
    return [_serialize_appointment(r) for r in rows]


@router.post("", response_model=AppointmentResponse, status_code=status.HTTP_201_CREATED)
async def create_appointment(
    payload: AppointmentCreateRequest,
    current_user: CurrentUserContext = Depends(require_permission(Permission.VISA_WRITE.value)),
    db: AsyncSession = Depends(get_db),
) -> AppointmentResponse:
    visa = (
        await db.execute(
            select(VisaApplication).where(
                VisaApplication.id == payload.visa_application_id,
                VisaApplication.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()
    if visa is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dossier visa introuvable")

    actor_uuid = uuid.UUID(current_user.user_id)
    appt = ConsularAppointment(
        visa_application_id=visa.id,
        provider=payload.provider.strip(),
        center_city=payload.center_city.strip(),
        appointment_at=payload.appointment_at,
        booking_reference=payload.booking_reference,
        status=payload.status,
        alert_active=payload.alert_active,
        notes=payload.notes,
        created_by=actor_uuid,
    )
    db.add(appt)
    await db.flush()
    db.add(
        AuditLog(
            actor_id=actor_uuid,
            actor_email=current_user.email,
            action="CONSULAR_APPOINTMENT_CREATED",
            entity_type="ConsularAppointment",
            entity_id=str(appt.id),
            details={"visa_reference": visa.reference_number, "provider": appt.provider, "status": appt.status},
        )
    )
    await db.commit()
    refreshed = (await db.execute(select(ConsularAppointment).where(ConsularAppointment.id == appt.id))).scalar_one()
    return _serialize_appointment(refreshed)


@router.patch("/{appointment_id}", response_model=AppointmentResponse)
async def update_appointment(
    appointment_id: uuid.UUID,
    payload: AppointmentUpdateRequest,
    current_user: CurrentUserContext = Depends(require_permission(Permission.VISA_WRITE.value)),
    db: AsyncSession = Depends(get_db),
) -> AppointmentResponse:
    appt = (
        await db.execute(select(ConsularAppointment).where(ConsularAppointment.id == appointment_id))
    ).scalar_one_or_none()
    if appt is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rendez-vous introuvable")

    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(appt, field, value)

    db.add(
        AuditLog(
            actor_id=uuid.UUID(current_user.user_id),
            actor_email=current_user.email,
            action="CONSULAR_APPOINTMENT_UPDATED",
            entity_type="ConsularAppointment",
            entity_id=str(appt.id),
            details={"updated": list(updates.keys()), "status": appt.status, "alert_active": appt.alert_active},
        )
    )
    await db.commit()
    refreshed = (await db.execute(select(ConsularAppointment).where(ConsularAppointment.id == appt.id))).scalar_one()
    return _serialize_appointment(refreshed)