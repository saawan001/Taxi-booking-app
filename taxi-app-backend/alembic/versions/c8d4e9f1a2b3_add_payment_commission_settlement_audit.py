"""Add payment commission tracking, commission_settlements, and financial_audit_logs

Revision ID: c8d4e9f1a2b3
Revises: f7a9c2d1e4b8
Create Date: 2026-12-09 18:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "c8d4e9f1a2b3"
down_revision: Union[str, Sequence[str], None] = "f7a9c2d1e4b8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("commission_due", sa.Numeric(10, 2), server_default="0.00", nullable=False))

    op.add_column("payment_transactions", sa.Column("driver_id", sa.Integer(), nullable=True))
    op.add_column("payment_transactions", sa.Column("commission_rate", sa.Float(), server_default="0.0", nullable=False))
    op.add_column("payment_transactions", sa.Column("platform_commission", sa.Float(), server_default="0.0", nullable=False))
    op.add_column("payment_transactions", sa.Column("driver_earning", sa.Float(), server_default="0.0", nullable=False))
    op.add_column("payment_transactions", sa.Column("commission_recorded", sa.Boolean(), server_default="false", nullable=False))
    op.add_column("payment_transactions", sa.Column("confirmed_by_driver_id", sa.Integer(), nullable=True))
    op.add_column("payment_transactions", sa.Column("confirmed_at", sa.DateTime(timezone=True), nullable=True))

    op.create_index(op.f("ix_payment_transactions_driver_id"), "payment_transactions", ["driver_id"], unique=False)
    op.create_foreign_key("fk_pt_driver_id", "payment_transactions", "users", ["driver_id"], ["id"], ondelete="SET NULL")
    op.create_foreign_key("fk_pt_confirmed_by", "payment_transactions", "users", ["confirmed_by_driver_id"], ["id"], ondelete="SET NULL")

    op.create_table(
        "commission_settlements",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("driver_id", sa.Integer(), nullable=False),
        sa.Column("amount", sa.Float(), nullable=False),
        sa.Column("method", sa.String(length=30), server_default="wallet", nullable=False),
        sa.Column("reference_id", sa.String(length=120), nullable=True),
        sa.Column("status", sa.String(length=30), server_default="completed", nullable=False),
        sa.Column("approved_by", sa.Integer(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["approved_by"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["driver_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("reference_id"),
    )
    op.create_index(op.f("ix_commission_settlements_driver_id"), "commission_settlements", ["driver_id"], unique=False)
    op.create_index(op.f("ix_commission_settlements_id"), "commission_settlements", ["id"], unique=False)
    op.create_index(op.f("ix_commission_settlements_status"), "commission_settlements", ["status"], unique=False)

    op.create_table(
        "financial_audit_logs",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("actor_id", sa.Integer(), nullable=True),
        sa.Column("driver_id", sa.Integer(), nullable=True),
        sa.Column("booking_id", sa.Integer(), nullable=True),
        sa.Column("transaction_id", sa.Integer(), nullable=True),
        sa.Column("settlement_id", sa.Integer(), nullable=True),
        sa.Column("action", sa.String(length=60), nullable=False),
        sa.Column("amount", sa.Float(), server_default="0.0", nullable=False),
        sa.Column("details", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["actor_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["booking_id"], ["bookings.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["driver_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["settlement_id"], ["commission_settlements.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["transaction_id"], ["payment_transactions.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_financial_audit_logs_action"), "financial_audit_logs", ["action"], unique=False)
    op.create_index(op.f("ix_financial_audit_logs_actor_id"), "financial_audit_logs", ["actor_id"], unique=False)
    op.create_index(op.f("ix_financial_audit_logs_booking_id"), "financial_audit_logs", ["booking_id"], unique=False)
    op.create_index(op.f("ix_financial_audit_logs_driver_id"), "financial_audit_logs", ["driver_id"], unique=False)
    op.create_index(op.f("ix_financial_audit_logs_id"), "financial_audit_logs", ["id"], unique=False)


def downgrade() -> None:
    op.drop_table("financial_audit_logs")
    op.drop_table("commission_settlements")
    op.drop_constraint("fk_pt_confirmed_by", "payment_transactions", type_="foreignkey")
    op.drop_constraint("fk_pt_driver_id", "payment_transactions", type_="foreignkey")
    op.drop_index(op.f("ix_payment_transactions_driver_id"), table_name="payment_transactions")
    op.drop_column("payment_transactions", "confirmed_at")
    op.drop_column("payment_transactions", "confirmed_by_driver_id")
    op.drop_column("payment_transactions", "commission_recorded")
    op.drop_column("payment_transactions", "driver_earning")
    op.drop_column("payment_transactions", "platform_commission")
    op.drop_column("payment_transactions", "commission_rate")
    op.drop_column("payment_transactions", "driver_id")
    op.drop_column("users", "commission_due")
