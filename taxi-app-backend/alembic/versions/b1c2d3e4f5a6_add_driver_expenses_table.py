"""Add driver_expenses table for fuel & maintenance tracking

Revision ID: b1c2d3e4f5a6
Revises: a9b3c4d5e6f7
Create Date: 2026-12-10 15:10:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b1c2d3e4f5a6"
down_revision: Union[str, Sequence[str], None] = "a9b3c4d5e6f7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "driver_expenses",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("driver_id", sa.Integer(), nullable=False),
        sa.Column("category", sa.String(length=30), server_default="fuel", nullable=False),
        sa.Column("amount", sa.Float(), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("expense_date", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["driver_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_driver_expenses_category"), "driver_expenses", ["category"], unique=False)
    op.create_index(op.f("ix_driver_expenses_driver_id"), "driver_expenses", ["driver_id"], unique=False)
    op.create_index(op.f("ix_driver_expenses_id"), "driver_expenses", ["id"], unique=False)


def downgrade() -> None:
    op.drop_table("driver_expenses")
