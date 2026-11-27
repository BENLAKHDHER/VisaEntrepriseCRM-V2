"""add national_id to clients

Revision ID: 202611261515
Revises: 0005_create_billing_tables
Create Date: 2026-11-26T15:15:46.284078+00:00
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "202611261515"
down_revision: Union[str, Sequence[str], None] = "0005_create_billing_tables"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    columns = {col["name"] for col in inspector.get_columns("clients")}
    if "national_id" not in columns:
        op.add_column("clients", sa.Column("national_id", sa.String(length=32), nullable=True))
    indexes = {idx["name"] for idx in inspector.get_indexes("clients")}
    if "ix_clients_national_id" not in indexes:
        op.create_index("ix_clients_national_id", "clients", ["national_id"], unique=False)


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    indexes = {idx["name"] for idx in inspector.get_indexes("clients")}
    if "ix_clients_national_id" in indexes:
        op.drop_index("ix_clients_national_id", table_name="clients")
    columns = {col["name"] for col in inspector.get_columns("clients")}
    if "national_id" in columns:
        op.drop_column("clients", "national_id")
