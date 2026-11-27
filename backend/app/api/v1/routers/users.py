import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import CurrentUserContext, get_current_user
from app.core import security as sec_mod
from app.core.rbac import resolve_permissions
from app.infrastructure.database.models import AuditLog, Role, User, UserRole
from app.infrastructure.database.session import get_db

router = APIRouter(prefix="/users", tags=["Users"])


def _hash_pwd(plain: str) -> str:
    for fn_name in ("hash_password", "get_password_hash"):
        fn = getattr(sec_mod, fn_name, None)
        if callable(fn):
            return fn(plain)
    ctx = getattr(sec_mod, "pwd_context", None)
    if ctx is not None and hasattr(ctx, "hash"):
        return ctx.hash(plain)
    raise RuntimeError("Aucune fonction de hachage de mot de passe trouvée dans app.core.security")


def _require_admin_or_manager(current_user: CurrentUserContext) -> None:
    allowed = {"SUPER_ADMIN", "ADMIN", "MANAGER", "SUPERVISOR"}
    user_roles = {r.upper() for r in (current_user.roles or [])}
    perms = set(current_user.permissions or [])
    if not (user_roles & allowed) and "user:write" not in perms and "admin:access" not in perms:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accès réservé aux administrateurs ou responsables",
        )


class UserCreateRequest(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=150)
    password: str = Field(min_length=8, max_length=128)
    role_name: str = Field(default="AGENT", min_length=2, max_length=50)
    is_active: bool = True


class UserSummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    full_name: str
    is_active: bool
    roles: list[str]
    created_at: datetime


@router.get("", response_model=list[UserSummaryResponse])
async def list_users(
    current_user: CurrentUserContext = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[UserSummaryResponse]:
    _require_admin_or_manager(current_user)
    rows = list((await db.execute(select(User).order_by(User.created_at.desc()))).scalars().all())
    return [
        UserSummaryResponse(
            id=u.id,
            email=u.email,
            full_name=u.full_name,
            is_active=u.is_active,
            roles=u.role_names,
            created_at=u.created_at,
        )
        for u in rows
    ]


@router.post("", response_model=UserSummaryResponse, status_code=status.HTTP_201_CREATED)
async def create_user(
    payload: UserCreateRequest,
    request: Request,
    current_user: CurrentUserContext = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserSummaryResponse:
    _require_admin_or_manager(current_user)
    normalized_email = payload.email.strip().lower()

    existing = (await db.execute(select(User).where(User.email == normalized_email))).scalar_one_or_none()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Un compte avec cette adresse email existe déjà",
        )

    role_label = payload.role_name.strip().upper()
    role = (await db.execute(select(Role).where(Role.name == role_label))).scalar_one_or_none()
    if role is None:
        role = Role(name=role_label, description=f"Rôle {role_label}")
        db.add(role)
        await db.flush()

    new_user = User(
        email=normalized_email,
        full_name=payload.full_name.strip(),
        hashed_password=_hash_pwd(payload.password),
        is_active=payload.is_active,
    )
    db.add(new_user)
    await db.flush()

    db.add(UserRole(user_id=new_user.id, role_id=role.id))

    db.add(
        AuditLog(
            actor_id=uuid.UUID(current_user.user_id),
            actor_email=current_user.email,
            action="USER_ACCOUNT_CREATED",
            entity_type="User",
            entity_id=str(new_user.id),
            details={"email": new_user.email, "role": role_label, "is_active": new_user.is_active},
            ip_address=request.client.host if request.client else None,
        )
    )
    await db.commit()
    await db.refresh(new_user)

    return UserSummaryResponse(
        id=new_user.id,
        email=new_user.email,
        full_name=new_user.full_name,
        is_active=new_user.is_active,
        roles=[role_label],
        created_at=new_user.created_at,
    )


@router.patch("/{user_id}/toggle-active", response_model=UserSummaryResponse)
async def toggle_user_active(
    user_id: uuid.UUID,
    request: Request,
    current_user: CurrentUserContext = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserSummaryResponse:
    _require_admin_or_manager(current_user)
    target = (await db.execute(select(User).where(User.id == user_id))).scalar_one_or_none()
    if target is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Utilisateur introuvable")

    if str(target.id) == current_user.user_id and target.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Vous ne pouvez pas désactiver votre propre compte actif",
        )

    target.is_active = not target.is_active
    db.add(
        AuditLog(
            actor_id=uuid.UUID(current_user.user_id),
            actor_email=current_user.email,
            action="USER_ACCOUNT_STATUS_CHANGED",
            entity_type="User",
            entity_id=str(target.id),
            details={"email": target.email, "is_active": target.is_active},
            ip_address=request.client.host if request.client else None,
        )
    )
    await db.commit()
    await db.refresh(target)

    return UserSummaryResponse(
        id=target.id,
        email=target.email,
        full_name=target.full_name,
        is_active=target.is_active,
        roles=target.role_names,
        created_at=target.created_at,
    )