import asyncio
import os

from sqlalchemy import select

from app.core.rbac import RoleName
from app.core.security import hash_password
from app.infrastructure.database.models import AuditLog, Role, User
from app.infrastructure.database.session import AsyncSessionLocal

ROLE_DESCRIPTIONS: dict[RoleName, str] = {
    RoleName.SUPER_ADMIN: "Administrateur global avec accès complet et suppression définitive",
    RoleName.ADMIN: "Responsable d'agence (supervision dossiers, assignation, exports)",
    RoleName.OFFICER: "Conseiller visa (instruction dossiers, pièces justificatives, RDV)",
    RoleName.ACCOUNTANT: "Comptable (suivi paiements, synthèse financière et exports CSV)",
}


async def seed_initial_data() -> None:
    admin_email = os.getenv("SUPER_ADMIN_EMAIL", "admin@visacrm.tn").strip().lower()
    admin_password = os.getenv("SUPER_ADMIN_PASSWORD", "SuperAdmin2026!")
    admin_name = os.getenv("SUPER_ADMIN_NAME", "Super Administrateur")

    async with AsyncSessionLocal() as session:
        roles_by_name: dict[str, Role] = {}
        for role_enum, desc in ROLE_DESCRIPTIONS.items():
            res = await session.execute(select(Role).where(Role.name == role_enum.value))
            role = res.scalar_one_or_none()
            if role is None:
                role = Role(name=role_enum.value, description=desc)
                session.add(role)
                await session.flush()
            roles_by_name[role_enum.value] = role

        user_res = await session.execute(select(User).where(User.email == admin_email))
        super_admin = user_res.scalar_one_or_none()

        if super_admin is None:
            super_admin = User(
                email=admin_email,
                full_name=admin_name,
                hashed_password=hash_password(admin_password),
                is_active=True,
                roles=[roles_by_name[RoleName.SUPER_ADMIN.value]],
            )
            session.add(super_admin)
            await session.flush()

            session.add(
                AuditLog(
                    actor_id=super_admin.id,
                    actor_email=super_admin.email,
                    action="SYSTEM_SEED_SUPER_ADMIN",
                    entity_type="User",
                    entity_id=str(super_admin.id),
                    details={"roles": [RoleName.SUPER_ADMIN.value]},
                )
            )
            print(f"[SEED] SUPER_ADMIN créé : {admin_email}")
        else:
            if RoleName.SUPER_ADMIN.value not in super_admin.role_names:
                super_admin.roles.append(roles_by_name[RoleName.SUPER_ADMIN.value])
            print(f"[SEED] SUPER_ADMIN déjà présent : {admin_email}")

        await session.commit()


if __name__ == "__main__":
    asyncio.run(seed_initial_data())