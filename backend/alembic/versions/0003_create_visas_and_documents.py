"""Create visa_applications and visa_documents tables

Revision ID: 0003_create_visas_and_documents
Revises: 0002_create_clients_table
Create Date: 2026-11-26 11:30:00
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0003_create_visas_and_documents"
down_revision: Union[str, None] = "0002_create_clients_table"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "visa_applications",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("reference_number", sa.String(length=32), nullable=False),
        sa.Column("client_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("assigned_officer_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("destination_country", sa.String(length=80), nullable=False),
        sa.Column("visa_type", sa.String(length=80), nullable=False),
        sa.Column("stage", sa.String(length=40), nullable=False),
        sa.Column("travel_date", sa.Date(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("mrz_verified", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("mrz_data", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("created_by", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["assigned_officer_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["client_id"], ["clients.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("reference_number"),
    )
    op.create_index("ix_visa_applications_reference_number", "visa_applications", ["reference_number"], unique=True)
    op.create_index("ix_visa_applications_client_id", "visa_applications", ["client_id"], unique=False)
    op.create_index("ix_visa_applications_assigned_officer_id", "visa_applications", ["assigned_officer_id"], unique=False)
    op.create_index("ix_visa_applications_destination_country", "visa_applications", ["destination_country"], unique=False)
    op.create_index("ix_visa_applications_visa_type", "visa_applications", ["visa_type"], unique=False)
    op.create_index("ix_visa_applications_stage", "visa_applications", ["stage"], unique=False)
    op.create_index("ix_visa_applications_created_at", "visa_applications", ["created_at"], unique=False)
    op.create_index("ix_visa_applications_deleted_at", "visa_applications", ["deleted_at"], unique=False)

    op.create_table(
        "visa_documents",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("application_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("code", sa.String(length=64), nullable=False),
        sa.Column("label", sa.String(length=160), nullable=False),
        sa.Column("is_mandatory", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("file_name", sa.String(length=255), nullable=True),
        sa.Column("storage_path", sa.String(length=500), nullable=True),
        sa.Column("mime_type", sa.String(length=100), nullable=True),
        sa.Column("rejection_reason", sa.String(length=500), nullable=True),
        sa.Column("verified_by", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("verified_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["application_id"], ["visa_applications.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["verified_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_visa_documents_application_id", "visa_documents", ["application_id"], unique=False)
    op.create_index("ix_visa_documents_status", "visa_documents", ["status"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_visa_documents_status", table_name="visa_documents")
    op.drop_index("ix_visa_documents_application_id", table_name="visa_documents")
    op.drop_table("visa_documents")

    op.drop_index("ix_visa_applications_deleted_at", table_name="visa_applications")
    op.drop_index("ix_visa_applications_created_at", table_name="visa_applications")
    op.drop_index("ix_visa_applications_stage", table_name="visa_applications")
    op.drop_index("ix_visa_applications_visa_type", table_name="visa_applications")
    op.drop_index("ix_visa_applications_destination_country", table_name="visa_applications")
    op.drop_index("ix_visa_applications_assigned_officer_id", table_name="visa_applications")
    op.drop_index("ix_visa_applications_client_id", table_name="visa_applications")
    op.drop_index("ix_visa_applications_reference_number", table_name="visa_applications")
    op.drop_table("visa_applications")