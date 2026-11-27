from fastapi import APIRouter

from app.api.v1.routers import (
    appointments,
    audit_logs,
    auth,
    clients,
    compliance,
    dashboard,
    groups,
    health,
    invoices,
    users,
    visas,
)

api_router = APIRouter()

api_router.include_router(appointments.router)
api_router.include_router(audit_logs.router)
api_router.include_router(auth.router)
api_router.include_router(clients.router)
api_router.include_router(compliance.router)
api_router.include_router(dashboard.router)
api_router.include_router(groups.router)
api_router.include_router(health.router)
api_router.include_router(invoices.router)
api_router.include_router(users.router)
api_router.include_router(visas.router)