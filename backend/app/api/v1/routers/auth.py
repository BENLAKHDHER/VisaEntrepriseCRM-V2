import uuid

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import CurrentUserContext, get_current_user
from app.api.v1.schemas.auth import LoginRequest, MeResponse, RefreshRequest, TokenResponse
from app.core.rbac import resolve_permissions
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    verify_password,
)
from app.infrastructure.database.models import AuditLog, User
from app.infrastructure.database.session import get_db

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/login", response_model=TokenResponse)
async def login(
    payload: LoginRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> TokenResponse:
    normalized_email = payload.email.strip().lower()
    result = await db.execute(select(User).where(User.email == normalized_email))
    user = result.scalar_one_or_none()

    client_ip = request.client.host if request.client else None

    if user is None or not verify_password(payload.password, user.hashed_password):
        db.add(
            AuditLog(
                actor_email=normalized_email,
                action="AUTH_LOGIN_FAILED",
                entity_type="User",
                ip_address=client_ip,
            )
        )
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email ou mot de passe incorrect",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Compte utilisateur désactivé",
        )

    roles = user.role_names
    access_token = create_access_token(str(user.id), user.email, roles)
    refresh_token = create_refresh_token(str(user.id))

    db.add(
        AuditLog(
            actor_id=user.id,
            actor_email=user.email,
            action="AUTH_LOGIN_SUCCESS",
            entity_type="User",
            entity_id=str(user.id),
            details={"roles": roles},
            ip_address=client_ip,
        )
    )
    await db.commit()

    return TokenResponse(access_token=access_token, refresh_token=refresh_token)


@router.post("/refresh", response_model=TokenResponse)
async def refresh_session(
    payload: RefreshRequest,
    db: AsyncSession = Depends(get_db),
) -> TokenResponse:
    try:
        decoded = decode_token(payload.refresh_token)
        if decoded.get("type") != "refresh":
            raise ValueError("Type de jeton invalide")
        user_uuid = uuid.UUID(str(decoded.get("sub")))
    except (ValueError, TypeError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token invalide ou expiré",
        ) from exc

    result = await db.execute(select(User).where(User.id == user_uuid))
    user = result.scalar_one_or_none()

    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Utilisateur introuvable ou inactif",
        )

    roles = user.role_names
    return TokenResponse(
        access_token=create_access_token(str(user.id), user.email, roles),
        refresh_token=create_refresh_token(str(user.id)),
    )


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(
    request: Request,
    current_user: CurrentUserContext = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    client_ip = request.client.host if request.client else None
    db.add(
        AuditLog(
            actor_id=uuid.UUID(current_user.user_id),
            actor_email=current_user.email,
            action="AUTH_LOGOUT",
            entity_type="User",
            entity_id=current_user.user_id,
            ip_address=client_ip,
        )
    )
    await db.commit()


@router.get("/me", response_model=MeResponse)
async def read_me(
    current_user: CurrentUserContext = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> MeResponse:
    result = await db.execute(select(User).where(User.id == uuid.UUID(current_user.user_id)))
    user = result.scalar_one_or_none()
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session utilisateur invalide",
        )

    roles = user.role_names
    return MeResponse(
        user_id=str(user.id),
        email=user.email,
        full_name=user.full_name,
        roles=roles,
        permissions=resolve_permissions(roles),
    )