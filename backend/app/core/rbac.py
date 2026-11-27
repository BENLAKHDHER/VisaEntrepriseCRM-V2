from enum import StrEnum


class RoleName(StrEnum):
    SUPER_ADMIN = "SUPER_ADMIN"
    ADMIN = "ADMIN"
    OFFICER = "OFFICER"
    ACCOUNTANT = "ACCOUNTANT"


class Permission(StrEnum):
    VISA_READ = "visa:read"
    VISA_WRITE = "visa:write"
    VISA_ASSIGN = "visa:assign"
    VISA_APPROVE = "visa:approve"
    VISA_DELETE = "visa:delete"
    DOCUMENT_VERIFY = "document:verify"
    CLIENT_MANAGE = "client:manage"
    CLIENT_DELETE = "client:delete"
    APPOINTMENT_MANAGE = "appointment:manage"
    ACCOUNTING_READ = "accounting:read"
    ACCOUNTING_EXPORT = "accounting:export"
    GOVERNANCE_READ = "governance:read"
    AGENCY_MANAGE = "agency:manage"
    RBAC_MANAGE = "rbac:manage"


ROLE_PERMISSIONS: dict[RoleName, set[Permission]] = {
    RoleName.SUPER_ADMIN: set(Permission),
    RoleName.ADMIN: {
        Permission.VISA_READ,
        Permission.VISA_WRITE,
        Permission.VISA_ASSIGN,
        Permission.VISA_APPROVE,
        Permission.DOCUMENT_VERIFY,
        Permission.CLIENT_MANAGE,
        Permission.APPOINTMENT_MANAGE,
        Permission.ACCOUNTING_READ,
        Permission.ACCOUNTING_EXPORT,
        Permission.GOVERNANCE_READ,
        Permission.AGENCY_MANAGE,
    },
    RoleName.OFFICER: {
        Permission.VISA_READ,
        Permission.VISA_WRITE,
        Permission.DOCUMENT_VERIFY,
        Permission.CLIENT_MANAGE,
        Permission.APPOINTMENT_MANAGE,
    },
    RoleName.ACCOUNTANT: {
        Permission.VISA_READ,
        Permission.ACCOUNTING_READ,
        Permission.ACCOUNTING_EXPORT,
    },
}


def resolve_permissions(roles: list[str]) -> list[str]:
    resolved: set[str] = set()
    for role_str in roles:
        try:
            role = RoleName(role_str)
            resolved.update(p.value for p in ROLE_PERMISSIONS.get(role, set()))
        except ValueError:
            continue
    return sorted(resolved)