"""add passport_issue_date to clients

Revision ID: 202611271530
Revises: 202611261515
Create Date: 2026-11-27 15:30:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "202611271530"
down_revision: Union[str, None] = "202611261515"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("clients", sa.Column("passport_issue_date", sa.Date(), nullable=True))


def downgrade() -> None:
    op.drop_column("clients", "passport_issue_date")
