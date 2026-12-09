"""Add shared_ride_groups table and shared ride columns on bookings

Revision ID: f7a9c2d1e4b8
Revises: 13b4b0c5f81d
Create Date: 2026-12-09 15:10:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "f7a9c2d1e4b8"
down_revision: Union[str, Sequence[str], None] = "13b4b0c5f81d"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "shared_ride_groups",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("driver_id", sa.Integer(), nullable=True),
        sa.Column("vehicle_category_id", sa.Integer(), nullable=True),
        sa.Column("anchor_pickup_lat", sa.Float(), nullable=False),
        sa.Column("anchor_pickup_lng", sa.Float(), nullable=False),
        sa.Column("anchor_dropoff_lat", sa.Float(), nullable=False),
        sa.Column("anchor_dropoff_lng", sa.Float(), nullable=False),
        sa.Column("max_seats", sa.Integer(), server_default="4", nullable=False),
        sa.Column("seats_occupied", sa.Integer(), server_default="1", nullable=False),
        sa.Column("split_mode", sa.String(length=30), server_default="equal", nullable=False),
        sa.Column("total_pool_fare", sa.Float(), server_default="0.0", nullable=False),
        sa.Column("status", sa.String(length=30), server_default="searching", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["driver_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["vehicle_category_id"], ["vehicle_categories.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_shared_ride_groups_id"), "shared_ride_groups", ["id"], unique=False)
    op.create_index(op.f("ix_shared_ride_groups_driver_id"), "shared_ride_groups", ["driver_id"], unique=False)
    op.create_index(op.f("ix_shared_ride_groups_status"), "shared_ride_groups", ["status"], unique=False)

    op.add_column("bookings", sa.Column("is_shared", sa.Boolean(), server_default="false", nullable=False))
    op.add_column("bookings", sa.Column("shared_group_id", sa.Integer(), nullable=True))
    op.add_column("bookings", sa.Column("fare_split_mode", sa.String(length=30), server_default="equal", nullable=False))
    op.add_column("bookings", sa.Column("seats_booked", sa.Integer(), server_default="1", nullable=False))
    op.add_column("bookings", sa.Column("original_solo_fare", sa.Float(), server_default="0.0", nullable=False))

    op.create_index(op.f("ix_bookings_is_shared"), "bookings", ["is_shared"], unique=False)
    op.create_index(op.f("ix_bookings_shared_group_id"), "bookings", ["shared_group_id"], unique=False)
    op.create_foreign_key(
        "fk_bookings_shared_group_id",
        "bookings",
        "shared_ride_groups",
        ["shared_group_id"],
        ["id"],
        ondelete="SET NULL",
    )


def downgrade() -> None:
    op.drop_constraint("fk_bookings_shared_group_id", "bookings", type_="foreignkey")
    op.drop_index(op.f("ix_bookings_shared_group_id"), table_name="bookings")
    op.drop_index(op.f("ix_bookings_is_shared"), table_name="bookings")
    op.drop_column("bookings", "original_solo_fare")
    op.drop_column("bookings", "seats_booked")
    op.drop_column("bookings", "fare_split_mode")
    op.drop_column("bookings", "shared_group_id")
    op.drop_column("bookings", "is_shared")

    op.drop_index(op.f("ix_shared_ride_groups_status"), table_name="shared_ride_groups")
    op.drop_index(op.f("ix_shared_ride_groups_driver_id"), table_name="shared_ride_groups")
    op.drop_index(op.f("ix_shared_ride_groups_id"), table_name="shared_ride_groups")
    op.drop_table("shared_ride_groups")
