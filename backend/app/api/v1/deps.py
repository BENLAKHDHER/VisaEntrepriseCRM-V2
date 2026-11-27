from dataclasses import dataclass
from typing import Callable

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt

from app.core.config import settings
from app.core.rbac import resolve_permissions

bearer_scheme = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class CurrentUserContext:
    user_id: str
    email: str
    roles: list[str]
    permissions: list[str]


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> CurrentUserContext:
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentification requise",
        )
    try:
        payload = jwt.decode(
            credentials.credentials,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
        )
        user_id = str(payload.get("sub", ""))
        email = str(payload.get("email", ""))
        roles = list(payload.get("roles", []))
        if not user_id:
            raise ValueError("Token invalide")
    except (JWTError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Jeton d'accès invalide ou expiré",
        ) from exc

    return CurrentUserContext(
        user_id=user_id,
        email=email,
        roles=roles,
        permissions=resolve_permissions(roles),
    )


def require_permission(permission: str) -> Callable[[CurrentUserContext], CurrentUserContext]:
    async def _checker(
        current_user: CurrentUserContext = Depends(get_current_user),
    ) -> CurrentUserContext:
        if permission not in current_user.permissions:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Permission manquante : {permission}",
            )
        return current_user

    return _checker