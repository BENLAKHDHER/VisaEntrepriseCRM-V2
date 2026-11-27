from decimal import Decimal

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import CurrentUserContext, require_permission
from app.api.v1.schemas.billing import DashboardSummaryResponse
from app.core.rbac import Permission
from app.infrastructure.database.models import (
    Client,
    ConsularAppointment,
    VisaApplication,
    VisaGroup,
    VisaInvoice,
)
from app.infrastructure.database.session import get_db

router = APIRouter(prefix="/dashboard", tags=["Dashboard KPIs"])


@router.get("/summary", response_model=DashboardSummaryResponse)
async def get_dashboard_summary(
    _: CurrentUserContext = Depends(require_permission(Permission.VISA_READ.value)),
    db: AsyncSession = Depends(get_db),
) -> DashboardSummaryResponse:
    total_clients = (
        await db.execute(select(func.count()).select_from(Client).where(Client.deleted_at.is_(None)))
    ).scalar_one()
    total_visas = (
        await db.execute(select(func.count()).select_from(VisaApplication).where(VisaApplication.deleted_at.is_(None)))
    ).scalar_one()
    active_alerts = (
        await db.execute(
            select(func.count()).select_from(ConsularAppointment).where(ConsularAppointment.alert_active.is_(True))
        )
    ).scalar_one()
    total_groups = (await db.execute(select(func.count()).select_from(VisaGroup))).scalar_one()

    billed = (
        await db.execute(
            select(func.coalesce(func.sum(VisaInvoice.total_amount_tnd), Decimal("0.000"))).where(
                VisaInvoice.status != "CANCELLED"
            )
        )
    ).scalar_one()
    collected = (
        await db.execute(
            select(func.coalesce(func.sum(VisaInvoice.paid_amount_tnd), Decimal("0.000"))).where(
                VisaInvoice.status != "CANCELLED"
            )
        )
    ).scalar_one()
    balance_due = max(Decimal("0.000"), billed - collected)

    return DashboardSummaryResponse(
        total_clients=total_clients,
        total_visas=total_visas,
        active_slot_alerts=active_alerts,
        total_groups=total_groups,
        billed_tnd=billed,
        collected_tnd=collected,
        balance_due_tnd=balance_due,
    )