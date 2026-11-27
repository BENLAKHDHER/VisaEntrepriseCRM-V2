import math
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import CurrentUserContext, require_permission
from app.api.v1.schemas.client import (
    ClientCreate,
    ClientResponse,
    ClientUpdate,
    PaginatedClientsResponse,
)
from app.core.rbac import Permission
from app.infrastructure.database.models import AuditLog, Client
from app.infrastructure.database.session import get_db

router = APIRouter(prefix="/clients", tags=["Clients"])


@router.get("", response_model=PaginatedClientsResponse)
async def list_clients(
    q: str | None = Query(default=None, max_length=100, description="Recherche nom, prénom, passeport, email ou téléphone"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: CurrentUserContext = Depends(require_permission(Permission.CLIENT_MANAGE.value)),
    db: AsyncSession = Depends(get_db),
) -> PaginatedClientsResponse:
    base_filter = [Client.deleted_at.is_(None)]

    if q and q.strip():
        pattern = f"%{q.strip()}%"
        base_filter.append(
            or_(
                Client.first_name.ilike(pattern),
                Client.last_name.ilike(pattern),
                Client.passport_number.ilike(pattern),
                Client.national_id.ilike(pattern),
                Client.email.ilike(pattern),
                Client.phone.ilike(pattern),
            )
        )

    total_stmt = select(func.count(Client.id)).where(*base_filter)
    total = int((await db.execute(total_stmt)).scalar_one())

    stmt = (
        select(Client)
        .where(*base_filter)
        .order_by(Client.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    clients = list((await db.execute(stmt)).scalars().all())
    total_pages = max(1, math.ceil(total / page_size))

    return PaginatedClientsResponse(
        items=[ClientResponse.model_validate(c) for c in clients],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.post("", response_model=ClientResponse, status_code=status.HTTP_201_CREATED)
async def create_client(
    payload: ClientCreate,
    request: Request,
    current_user: CurrentUserContext = Depends(require_permission(Permission.CLIENT_MANAGE.value)),
    db: AsyncSession = Depends(get_db),
) -> ClientResponse:
    actor_uuid = uuid.UUID(current_user.user_id)
    client = Client(
        **payload.model_dump(),
        created_by=actor_uuid,
    )
    db.add(client)
    await db.flush()

    db.add(
        AuditLog(
            actor_id=actor_uuid,
            actor_email=current_user.email,
            action="CLIENT_CREATED",
            entity_type="Client",
            entity_id=str(client.id),
            details={"full_name": f"{client.first_name} {client.last_name}", "passport_number": client.passport_number},
            ip_address=request.client.host if request.client else None,
        )
    )
    await db.commit()
    await db.refresh(client)
    return ClientResponse.model_validate(client)


@router.get("/{client_id}", response_model=ClientResponse)
async def get_client(
    client_id: uuid.UUID,
    _: CurrentUserContext = Depends(require_permission(Permission.CLIENT_MANAGE.value)),
    db: AsyncSession = Depends(get_db),
) -> ClientResponse:
    result = await db.execute(
        select(Client).where(Client.id == client_id, Client.deleted_at.is_(None))
    )
    client = result.scalar_one_or_none()
    if client is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Client introuvable")
    return ClientResponse.model_validate(client)


@router.patch("/{client_id}", response_model=ClientResponse)
async def update_client(
    client_id: uuid.UUID,
    payload: ClientUpdate,
    request: Request,
    current_user: CurrentUserContext = Depends(require_permission(Permission.CLIENT_MANAGE.value)),
    db: AsyncSession = Depends(get_db),
) -> ClientResponse:
    result = await db.execute(
        select(Client).where(Client.id == client_id, Client.deleted_at.is_(None))
    )
    client = result.scalar_one_or_none()
    if client is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Client introuvable")

    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(client, field, value)

    db.add(
        AuditLog(
            actor_id=uuid.UUID(current_user.user_id),
            actor_email=current_user.email,
            action="CLIENT_UPDATED",
            entity_type="Client",
            entity_id=str(client.id),
            details={"updated_fields": list(updates.keys())},
            ip_address=request.client.host if request.client else None,
        )
    )
    await db.commit()
    await db.refresh(client)
    return ClientResponse.model_validate(client)


@router.delete("/{client_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_client(
    client_id: uuid.UUID,
    request: Request,
    current_user: CurrentUserContext = Depends(require_permission(Permission.CLIENT_DELETE.value)),
    db: AsyncSession = Depends(get_db),
) -> None:
    result = await db.execute(
        select(Client).where(Client.id == client_id, Client.deleted_at.is_(None))
    )
    client = result.scalar_one_or_none()
    if client is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Client introuvable")

    actor_uuid = uuid.UUID(current_user.user_id)
    client.deleted_at = datetime.now(timezone.utc)
    client.deleted_by = actor_uuid

    db.add(
        AuditLog(
            actor_id=actor_uuid,
            actor_email=current_user.email,
            action="CLIENT_SOFT_DELETED",
            entity_type="Client",
            entity_id=str(client.id),
            details={"full_name": f"{client.first_name} {client.last_name}"},
            ip_address=request.client.host if request.client else None,
        )
    )
    await db.commit()