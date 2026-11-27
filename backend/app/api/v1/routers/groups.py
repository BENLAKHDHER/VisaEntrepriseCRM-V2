import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import CurrentUserContext, require_permission
from app.api.v1.schemas.group_appointment import (
    GroupCreateRequest,
    GroupMemberAddRequest,
    GroupMemberResponse,
    GroupResponse,
)
from app.core.rbac import Permission
from app.infrastructure.database.models import (
    AuditLog,
    Client,
    VisaGroup,
    VisaGroupMember,
)
from app.infrastructure.database.session import get_db

router = APIRouter(prefix="/groups", tags=["Groups & Families"])


def _serialize_group(group: VisaGroup) -> GroupResponse:
    members_out: list[GroupMemberResponse] = []
    for m in group.members:
        members_out.append(
            GroupMemberResponse(
                id=m.id,
                client_id=m.client_id,
                member_role=m.member_role,
                visa_application_id=m.visa_application_id,
                client={
                    "first_name": m.client.first_name,
                    "last_name": m.client.last_name,
                    "passport_number": m.client.passport_number,
                },
            )
        )
    return GroupResponse(
        id=group.id,
        name=group.name,
        group_type=group.group_type,
        destination_country=group.destination_country,
        travel_date=group.travel_date,
        lead_client_id=group.lead_client_id,
        notes=group.notes,
        members=members_out,
        created_at=group.created_at,
    )


@router.get("", response_model=list[GroupResponse])
async def list_groups(
    q: str | None = Query(default=None, max_length=100),
    _: CurrentUserContext = Depends(require_permission(Permission.CLIENT_MANAGE.value)),
    db: AsyncSession = Depends(get_db),
) -> list[GroupResponse]:
    stmt = select(VisaGroup).order_by(VisaGroup.created_at.desc())
    if q and q.strip():
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(VisaGroup.name.ilike(pattern) | VisaGroup.destination_country.ilike(pattern))
    groups = list((await db.execute(stmt)).scalars().all())
    return [_serialize_group(g) for g in groups]


@router.post("", response_model=GroupResponse, status_code=status.HTTP_201_CREATED)
async def create_group(
    payload: GroupCreateRequest,
    current_user: CurrentUserContext = Depends(require_permission(Permission.CLIENT_MANAGE.value)),
    db: AsyncSession = Depends(get_db),
) -> GroupResponse:
    actor_uuid = uuid.UUID(current_user.user_id)
    group = VisaGroup(
        name=payload.name.strip(),
        group_type=payload.group_type,
        destination_country=payload.destination_country.strip(),
        travel_date=payload.travel_date,
        lead_client_id=payload.lead_client_id,
        notes=payload.notes,
        created_by=actor_uuid,
    )
    if payload.lead_client_id:
        lead = (await db.execute(select(Client).where(Client.id == payload.lead_client_id))).scalar_one_or_none()
        if lead is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Client référent introuvable")
        group.members.append(VisaGroupMember(client_id=lead.id, member_role="PRIMARY"))

    db.add(group)
    await db.flush()
    db.add(
        AuditLog(
            actor_id=actor_uuid,
            actor_email=current_user.email,
            action="VISA_GROUP_CREATED",
            entity_type="VisaGroup",
            entity_id=str(group.id),
            details={"name": group.name, "type": group.group_type},
        )
    )
    await db.commit()
    refreshed = (await db.execute(select(VisaGroup).where(VisaGroup.id == group.id))).scalar_one()
    return _serialize_group(refreshed)


@router.delete("/{group_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_group(
    group_id: uuid.UUID,
    current_user: CurrentUserContext = Depends(require_permission(Permission.CLIENT_MANAGE.value)),
    db: AsyncSession = Depends(get_db),
) -> None:
    group = (await db.execute(select(VisaGroup).where(VisaGroup.id == group_id))).scalar_one_or_none()
    if group is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Groupe introuvable")

    group_name = group.name
    try:
        await db.execute(
            delete(VisaGroupMember).where(VisaGroupMember.group_id == group.id)
        )
        await db.execute(
            delete(VisaGroup).where(VisaGroup.id == group.id)
        )
        db.add(
            AuditLog(
                actor_id=uuid.UUID(current_user.user_id),
                actor_email=current_user.email,
                action="VISA_GROUP_DELETED",
                entity_type="VisaGroup",
                entity_id=str(group_id),
                details={"name": group_name},
            )
        )
        await db.commit()
    except SQLAlchemyError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Échec de suppression du groupe en base : {exc}",
        ) from exc


@router.post("/{group_id}/members", response_model=GroupResponse)
async def add_group_member(
    group_id: uuid.UUID,
    payload: GroupMemberAddRequest,
    current_user: CurrentUserContext = Depends(require_permission(Permission.CLIENT_MANAGE.value)),
    db: AsyncSession = Depends(get_db),
) -> GroupResponse:
    group = (await db.execute(select(VisaGroup).where(VisaGroup.id == group_id))).scalar_one_or_none()
    if group is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Groupe introuvable")

    client = (await db.execute(select(Client).where(Client.id == payload.client_id))).scalar_one_or_none()
    if client is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Client introuvable")

    member = VisaGroupMember(
        group_id=group.id,
        client_id=client.id,
        member_role=payload.member_role,
        visa_application_id=payload.visa_application_id,
    )
    db.add(member)
    try:
        await db.flush()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Ce client est déjà membre du groupe.") from exc

    db.add(
        AuditLog(
            actor_id=uuid.UUID(current_user.user_id),
            actor_email=current_user.email,
            action="VISA_GROUP_MEMBER_ADDED",
            entity_type="VisaGroup",
            entity_id=str(group.id),
            details={"client_id": str(client.id), "role": payload.member_role},
        )
    )
    await db.commit()
    refreshed = (await db.execute(select(VisaGroup).where(VisaGroup.id == group.id))).scalar_one()
    return _serialize_group(refreshed)


@router.delete("/{group_id}/members/{member_id}", response_model=GroupResponse)
async def remove_group_member(
    group_id: uuid.UUID,
    member_id: uuid.UUID,
    _: CurrentUserContext = Depends(require_permission(Permission.CLIENT_MANAGE.value)),
    db: AsyncSession = Depends(get_db),
) -> GroupResponse:
    member = (
        await db.execute(
            select(VisaGroupMember).where(VisaGroupMember.id == member_id, VisaGroupMember.group_id == group_id)
        )
    ).scalar_one_or_none()
    if member is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Membre introuvable")
    await db.delete(member)
    await db.commit()
    refreshed = (await db.execute(select(VisaGroup).where(VisaGroup.id == group_id))).scalar_one()
    return _serialize_group(refreshed)