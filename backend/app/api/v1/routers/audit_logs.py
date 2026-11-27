import uuid
from datetime import datetime
from typing import Any

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import CurrentUserContext, get_current_user
from app.infrastructure.database.models.audit_log import AuditLog
from app.infrastructure.database.session import get_db

router = APIRouter(prefix="/audit-logs", tags=["audit-logs"])


class AuditLogOut(BaseModel):
    id: uuid.UUID
    actor_id: uuid.UUID | None
    actor_email: str | None
    action: str
    entity_type: str
    entity_id: str | None
    details: dict[str, Any] | None
    ip_address: str | None
    created_at: datetime

    model_config = {"from_attributes": True}


class AuditLogCreateIn(BaseModel):
    action: str = Field(..., min_length=2, max_length=100)
    entity_type: str = Field(..., min_length=2, max_length=100)
    entity_id: str | None = Field(default=None, max_length=100)
    details: dict[str, Any] | None = None


@router.get("", response_model=list[AuditLogOut])
async def list_audit_logs(
    entity_type: str | None = Query(default=None),
    action: str | None = Query(default=None),
    q: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUserContext = Depends(get_current_user),
) -> list[AuditLog]:
    stmt = select(AuditLog).order_by(AuditLog.created_at.desc())

    if entity_type and entity_type.strip():
        stmt = stmt.where(AuditLog.entity_type == entity_type.strip())
    if action and action.strip():
        stmt = stmt.where(AuditLog.action.ilike(f"%{action.strip()}%"))
    if q and q.strip():
        term = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                AuditLog.actor_email.ilike(term),
                AuditLog.action.ilike(term),
                AuditLog.entity_type.ilike(term),
                AuditLog.entity_id.ilike(term),
            )
        )

    stmt = stmt.limit(limit)
    result = await db.scalars(stmt)
    return list(result.all())


@router.post("", response_model=AuditLogOut, status_code=201)
async def create_audit_log(
    payload: AuditLogCreateIn,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUserContext = Depends(get_current_user),
) -> AuditLog:
    client_ip = request.client.host if request.client else None
    try:
        actor_uuid = uuid.UUID(current_user.user_id)
    except ValueError:
        actor_uuid = None

    entry = AuditLog(
        actor_id=actor_uuid,
        actor_email=current_user.email,
        action=payload.action.strip().upper(),
        entity_type=payload.entity_type.strip().upper(),
        entity_id=payload.entity_id.strip() if payload.entity_id else None,
        details=payload.details,
        ip_address=client_ip,
    )
    db.add(entry)
    await db.commit()
    await db.refresh(entry)
    return entry