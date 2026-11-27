"""Create visa_groups, visa_group_members and consular_appointments tables

Revision ID: 0004_create_groups_and_appointments
Revises: 0003_create_visas_and_documents
Create Date: 2026-11-26 12:15:00
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0004_create_groups_and_appointments"
down_revision: Union[str, None] = "0003_create_visas_and_documents"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "visa_groups",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("name", sa.String(length=150), nullable=False),
        sa.Column("group_type", sa.String(length=40), nullable=False),
        sa.Column("destination_country", sa.String(length=80), nullable=False),
        sa.Column("travel_date", sa.Date(), nullable=True),
        sa.Column("lead_client_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_by", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["lead_client_id"], ["clients.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_visa_groups_name", "visa_groups", ["name"], unique=False)
    op.create_index("ix_visa_groups_group_type", "visa_groups", ["group_type"], unique=False)
    op.create_index("ix_visa_groups_destination_country", "visa_groups", ["destination_country"], unique=False)

    op.create_table(
        "visa_group_members",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("group_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("client_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("visa_application_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("member_role", sa.String(length=40), nullable=False),
        sa.Column("added_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["client_id"], ["clients.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["group_id"], ["visa_groups.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["visa_application_id"], ["visa_applications.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("group_id", "client_id", name="uq_group_client"),
    )
    op.create_index("ix_visa_group_members_group_id", "visa_group_members", ["group_id"], unique=False)
    op.create_index("ix_visa_group_members_client_id", "visa_group_members", ["client_id"], unique=False)

    op.create_table(
        "consular_appointments",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("visa_application_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("provider", sa.String(length=60), nullable=False),
        sa.Column("center_city", sa.String(length=80), nullable=False),
        sa.Column("appointment_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("booking_reference", sa.String(length=100), nullable=True),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("alert_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_by", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["visa_application_id"], ["visa_applications.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_consular_appointments_visa_application_id", "consular_appointments", ["visa_application_id"], unique=False)
    op.create_index("ix_consular_appointments_provider", "consular_appointments", ["provider"], unique=False)
    op.create_index("ix_consular_appointments_appointment_at", "consular_appointments", ["appointment_at"], unique=False)
    op.create_index("ix_consular_appointments_status", "consular_appointments", ["status"], unique=False)
    op.create_index("ix_consular_appointments_alert_active", "consular_appointments", ["alert_active"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_consular_appointments_alert_active", table_name="consular_appointments")
    op.drop_index("ix_consular_appointments_status", table_name="consular_appointments")
    op.drop_index("ix_consular_appointments_appointment_at", table_name="consular_appointments")
    op.drop_index("ix_consular_appointments_provider", table_name="consular_appointments")
    op.drop_index("ix_consular_appointments_visa_application_id", table_name="consular_appointments")
    op.drop_table("consular_appointments")

    op.drop_index("ix_visa_group_members_client_id", table_name="visa_group_members")
    op.drop_index("ix_visa_group_members_group_id", table_name="visa_group_members")
    op.drop_table("visa_group_members")

    op.drop_index("ix_visa_groups_destination_country", table_name="visa_groups")
    op.drop_index("ix_visa_groups_group_type", table_name="visa_groups")
    op.drop_index("ix_visa_groups_name", table_name="visa_groups")
    op.drop_table("visa_groups")