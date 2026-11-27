import uuid
from datetime import datetime, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import CurrentUserContext, require_permission
from app.api.v1.schemas.billing import (
    InvoiceCreateRequest,
    InvoiceResponse,
    PaymentCreateRequest,
    PaymentResponse,
)
from app.core.rbac import Permission
from app.infrastructure.database.models import AuditLog, InvoicePayment, VisaApplication, VisaInvoice
from app.infrastructure.database.session import get_db

router = APIRouter(prefix="/invoices", tags=["Billing & TND Payments"])


def _serialize_invoice(inv: VisaInvoice) -> InvoiceResponse:
    balance = max(Decimal("0.000"), inv.total_amount_tnd - inv.paid_amount_tnd)
    return InvoiceResponse(
        id=inv.id,
        invoice_number=inv.invoice_number,
        visa_application_id=inv.visa_application_id,
        visa_reference=inv.visa_application.reference_number,
        client_id=inv.client_id,
        client_full_name=f"{inv.client.last_name} {inv.client.first_name}",
        currency=inv.currency,
        agency_fee_tnd=inv.agency_fee_tnd,
        consular_fee_tnd=inv.consular_fee_tnd,
        service_fee_tnd=inv.service_fee_tnd,
        total_amount_tnd=inv.total_amount_tnd,
        paid_amount_tnd=inv.paid_amount_tnd,
        balance_due_tnd=balance,
        status=inv.status,
        due_date=inv.due_date,
        notes=inv.notes,
        payments=[
            PaymentResponse(
                id=p.id,
                amount_tnd=p.amount_tnd,
                payment_method=p.payment_method,
                reference=p.reference,
                paid_at=p.paid_at,
            )
            for p in inv.payments
        ],
        created_at=inv.created_at,
    )


@router.get("", response_model=list[InvoiceResponse])
async def list_invoices(
    _: CurrentUserContext = Depends(require_permission(Permission.VISA_READ.value)),
    db: AsyncSession = Depends(get_db),
) -> list[InvoiceResponse]:
    stmt = select(VisaInvoice).order_by(VisaInvoice.created_at.desc())
    rows = list((await db.execute(stmt)).scalars().all())
    return [_serialize_invoice(r) for r in rows]


@router.post("", response_model=InvoiceResponse, status_code=status.HTTP_201_CREATED)
async def create_invoice(
    payload: InvoiceCreateRequest,
    current_user: CurrentUserContext = Depends(require_permission(Permission.VISA_WRITE.value)),
    db: AsyncSession = Depends(get_db),
) -> InvoiceResponse:
    visa = (
        await db.execute(
            select(VisaApplication).where(
                VisaApplication.id == payload.visa_application_id,
                VisaApplication.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()
    if visa is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dossier visa introuvable")

    count = (await db.execute(select(func.count()).select_from(VisaInvoice))).scalar_one()
    year = datetime.now(timezone.utc).year
    inv_number = f"INV-{year}-{count + 1:04d}"

    total = payload.agency_fee_tnd + payload.consular_fee_tnd + payload.service_fee_tnd
    actor_uuid = uuid.UUID(current_user.user_id)

    invoice = VisaInvoice(
        invoice_number=inv_number,
        visa_application_id=visa.id,
        client_id=visa.client_id,
        currency="TND",
        agency_fee_tnd=payload.agency_fee_tnd,
        consular_fee_tnd=payload.consular_fee_tnd,
        service_fee_tnd=payload.service_fee_tnd,
        total_amount_tnd=total,
        paid_amount_tnd=Decimal("0.000"),
        status="ISSUED",
        due_date=payload.due_date,
        notes=payload.notes,
        created_by=actor_uuid,
    )
    db.add(invoice)
    await db.flush()
    db.add(
        AuditLog(
            actor_id=actor_uuid,
            actor_email=current_user.email,
            action="INVOICE_CREATED",
            entity_type="VisaInvoice",
            entity_id=str(invoice.id),
            details={"invoice_number": inv_number, "total_tnd": str(total)},
        )
    )
    await db.commit()
    refreshed = (await db.execute(select(VisaInvoice).where(VisaInvoice.id == invoice.id))).scalar_one()
    return _serialize_invoice(refreshed)


@router.post("/{invoice_id}/payments", response_model=InvoiceResponse)
async def add_payment(
    invoice_id: uuid.UUID,
    payload: PaymentCreateRequest,
    current_user: CurrentUserContext = Depends(require_permission(Permission.VISA_WRITE.value)),
    db: AsyncSession = Depends(get_db),
) -> InvoiceResponse:
    invoice = (await db.execute(select(VisaInvoice).where(VisaInvoice.id == invoice_id))).scalar_one_or_none()
    if invoice is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Facture introuvable")

    actor_uuid = uuid.UUID(current_user.user_id)
    payment = InvoicePayment(
        invoice_id=invoice.id,
        amount_tnd=payload.amount_tnd,
        payment_method=payload.payment_method,
        reference=payload.reference,
        recorded_by=actor_uuid,
    )
    db.add(payment)
    invoice.paid_amount_tnd = invoice.paid_amount_tnd + payload.amount_tnd
    if invoice.paid_amount_tnd >= invoice.total_amount_tnd:
        invoice.status = "PAID"
    elif invoice.paid_amount_tnd > Decimal("0.000"):
        invoice.status = "PARTIALLY_PAID"

    db.add(
        AuditLog(
            actor_id=actor_uuid,
            actor_email=current_user.email,
            action="INVOICE_PAYMENT_RECORDED",
            entity_type="VisaInvoice",
            entity_id=str(invoice.id),
            details={"amount_tnd": str(payload.amount_tnd), "status": invoice.status},
        )
    )
    await db.commit()
    refreshed = (await db.execute(select(VisaInvoice).where(VisaInvoice.id == invoice.id))).scalar_one()
    return _serialize_invoice(refreshed)