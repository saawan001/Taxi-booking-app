"""Add family_members, emergency_contacts, sos_alerts, and booking safety fields

Revision ID: a9b3c4d5e6f7
Revises: c8d4e9f1a2b3
Create Date: 2026-12-10 15:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a9b3c4d5e6f7"
down_revision: Union[str, Sequence[str], None] = "c8d4e9f1a2b3"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "family_members",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("owner_id", sa.Integer(), nullable=False),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("phone", sa.String(length=30), nullable=False),
        sa.Column("relationship_type", sa.String(length=30), server_default="parent", nullable=False),
        sa.Column("profile_type", sa.String(length=30), server_default="standard", nullable=False),
        sa.Column("age", sa.Integer(), nullable=True),
        sa.Column("require_otp", sa.Boolean(), server_default="true", nullable=False),
        sa.Column("auto_share_trip", sa.Boolean(), server_default="true", nullable=False),
        sa.Column("women_driver_preferred", sa.Boolean(), server_default="false", nullable=False),
        sa.Column("assistance_needed", sa.Boolean(), server_default="false", nullable=False),
        sa.Column("max_fare_limit", sa.Float(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["owner_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_family_members_id"), "family_members", ["id"], unique=False)
    op.create_index(op.f("ix_family_members_owner_id"), "family_members", ["owner_id"], unique=False)

    op.create_table(
        "emergency_contacts",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("phone", sa.String(length=30), nullable=False),
        sa.Column("relationship", sa.String(length=50), server_default="family", nullable=False),
        sa.Column("is_primary", sa.Boolean(), server_default="false", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_emergency_contacts_id"), "emergency_contacts", ["id"], unique=False)
    op.create_index(op.f("ix_emergency_contacts_user_id"), "emergency_contacts", ["user_id"], unique=False)

    op.create_table(
        "sos_alerts",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("booking_id", sa.Integer(), nullable=True),
        sa.Column("latitude", sa.Float(), nullable=True),
        sa.Column("longitude", sa.Float(), nullable=True),
        sa.Column("message", sa.Text(), nullable=True),
        sa.Column("status", sa.String(length=30), server_default="active", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["booking_id"], ["bookings.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_sos_alerts_booking_id"), "sos_alerts", ["booking_id"], unique=False)
    op.create_index(op.f("ix_sos_alerts_id"), "sos_alerts", ["id"], unique=False)
    op.create_index(op.f("ix_sos_alerts_status"), "sos_alerts", ["status"], unique=False)
    op.create_index(op.f("ix_sos_alerts_user_id"), "sos_alerts", ["user_id"], unique=False)

    op.add_column("bookings", sa.Column("family_member_id", sa.Integer(), nullable=True))
    op.add_column("bookings", sa.Column("passenger_name", sa.String(length=120), nullable=True))
    op.add_column("bookings", sa.Column("passenger_phone", sa.String(length=30), nullable=True))
    op.add_column("bookings", sa.Column("women_driver_preferred", sa.Boolean(), server_default="false", nullable=False))
    op.add_column("bookings", sa.Column("senior_assistance_needed", sa.Boolean(), server_default="false", nullable=False))
    op.add_column("bookings", sa.Column("guardian_notes", sa.String(length=300), nullable=True))
    op.add_column("bookings", sa.Column("share_token", sa.String(length=64), nullable=True))
    op.create_index(op.f("ix_bookings_family_member_id"), "bookings", ["family_member_id"], unique=False)
    op.create_index(op.f("ix_bookings_share_token"), "bookings", ["share_token"], unique=True)
    op.create_foreign_key(
        "fk_bookings_family_member_id",
        "bookings",
        "family_members",
        ["family_member_id"],
        ["id"],
        ondelete="SET NULL",
    )


def downgrade() -> None:
    op.drop_constraint("fk_bookings_family_member_id", "bookings", type_="foreignkey")
    op.drop_index(op.f("ix_bookings_share_token"), table_name="bookings")
    op.drop_index(op.f("ix_bookings_family_member_id"), table_name="bookings")
    op.drop_column("bookings", "share_token")
    op.drop_column("bookings", "guardian_notes")
    op.drop_column("bookings", "senior_assistance_needed")
    op.drop_column("bookings", "women_driver_preferred")
    op.drop_column("bookings", "passenger_phone")
    op.drop_column("bookings", "passenger_name")
    op.drop_column("bookings", "family_member_id")
    op.drop_table("sos_alerts")
    op.drop_table("emergency_contacts")
    op.drop_table("family_members")
