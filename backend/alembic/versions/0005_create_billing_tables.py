"""Create visa_invoices and invoice_payments tables

Revision ID: 0005_create_billing_tables
Revises: 0004_create_groups_and_appointments
Create Date: 2026-11-26 12:35:00
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0005_create_billing_tables"
down_revision: Union[str, None] = "0004_create_groups_and_appointments"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "visa_invoices",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("invoice_number", sa.String(length=40), nullable=False),
        sa.Column("visa_application_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("client_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("currency", sa.String(length=8), nullable=False),
        sa.Column("agency_fee_tnd", sa.Numeric(precision=12, scale=3), nullable=False),
        sa.Column("consular_fee_tnd", sa.Numeric(precision=12, scale=3), nullable=False),
        sa.Column("service_fee_tnd", sa.Numeric(precision=12, scale=3), nullable=False),
        sa.Column("total_amount_tnd", sa.Numeric(precision=12, scale=3), nullable=False),
        sa.Column("paid_amount_tnd", sa.Numeric(precision=12, scale=3), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("due_date", sa.Date(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_by", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["client_id"], ["clients.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["visa_application_id"], ["visa_applications.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("invoice_number"),
    )
    op.create_index("ix_visa_invoices_invoice_number", "visa_invoices", ["invoice_number"], unique=True)
    op.create_index("ix_visa_invoices_visa_application_id", "visa_invoices", ["visa_application_id"], unique=False)
    op.create_index("ix_visa_invoices_client_id", "visa_invoices", ["client_id"], unique=False)
    op.create_index("ix_visa_invoices_status", "visa_invoices", ["status"], unique=False)

    op.create_table(
        "invoice_payments",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("invoice_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("amount_tnd", sa.Numeric(precision=12, scale=3), nullable=False),
        sa.Column("payment_method", sa.String(length=32), nullable=False),
        sa.Column("reference", sa.String(length=120), nullable=True),
        sa.Column("paid_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("recorded_by", postgresql.UUID(as_uuid=True), nullable=True),
        sa.ForeignKeyConstraint(["invoice_id"], ["visa_invoices.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["recorded_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_invoice_payments_invoice_id", "invoice_payments", ["invoice_id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_invoice_payments_invoice_id", table_name="invoice_payments")
    op.drop_table("invoice_payments")

    op.drop_index("ix_visa_invoices_status", table_name="visa_invoices")
    op.drop_index("ix_visa_invoices_client_id", table_name="visa_invoices")
    op.drop_index("ix_visa_invoices_visa_application_id", table_name="visa_invoices")
    op.drop_index("ix_visa_invoices_invoice_number", table_name="visa_invoices")
    op.drop_table("visa_invoices")