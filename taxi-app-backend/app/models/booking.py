from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.shared_ride_group import SharedRideGroup
    from app.models.user import User
    from app.models.vehicle_category import VehicleCategory


class Booking(Base):
    """Ride booking model."""

    __tablename__ = "bookings"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    customer_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    driver_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    vehicle_category_id: Mapped[int | None] = mapped_column(
        ForeignKey("vehicle_categories.id", ondelete="SET NULL"),
        nullable=True,
    )
    assigned_vehicle_id: Mapped[int | None] = mapped_column(
        ForeignKey("vehicles.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )

    pickup_address: Mapped[str] = mapped_column(String(500), nullable=False)
    pickup_latitude: Mapped[float] = mapped_column(Float, nullable=False)
    pickup_longitude: Mapped[float] = mapped_column(Float, nullable=False)

    dropoff_address: Mapped[str] = mapped_column(String(500), nullable=False)
    dropoff_latitude: Mapped[float] = mapped_column(Float, nullable=False)
    dropoff_longitude: Mapped[float] = mapped_column(Float, nullable=False)

    distance_km: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    duration_minutes: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    base_fare: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    additional_charges: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    discount: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    final_fare: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    coupon_code: Mapped[str | None] = mapped_column(String(50), nullable=True)

    # Status: pending -> searching -> accepted -> driver_assigned -> arrived -> in_progress -> completed | cancelled
    status: Mapped[str] = mapped_column(String(50), default="driver_assigned", index=True, nullable=False)
    otp: Mapped[str | None] = mapped_column(String(10), nullable=True)
    payment_status: Mapped[str] = mapped_column(String(30), default="pending", server_default="pending", nullable=False)
    preferred_payment_method: Mapped[str] = mapped_column(String(30), default="cash", server_default="cash", nullable=False)
    is_scheduled: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false", nullable=False)
    scheduled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    cancellation_fee: Mapped[float] = mapped_column(Float, default=0.0, server_default="0.0", nullable=False)
    cancellation_reason: Mapped[str | None] = mapped_column(String(500), nullable=True)
    cancelled_by: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    arrived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    route_polyline: Mapped[str | None] = mapped_column(Text, nullable=True)  # JSON-encoded list of [lat, lng]

    # Shared Ride / Fare Splitting
    is_shared: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false", index=True, nullable=False)
    shared_group_id: Mapped[int | None] = mapped_column(
        ForeignKey("shared_ride_groups.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    fare_split_mode: Mapped[str] = mapped_column(String(30), default="equal", server_default="equal", nullable=False)
    seats_booked: Mapped[int] = mapped_column(Integer, default=1, server_default="1", nullable=False)
    original_solo_fare: Mapped[float] = mapped_column(Float, default=0.0, server_default="0.0", nullable=False)

    # Family, Women Safety & Senior Citizen Booking Fields
    family_member_id: Mapped[int | None] = mapped_column(
        ForeignKey("family_members.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    passenger_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    passenger_phone: Mapped[str | None] = mapped_column(String(30), nullable=True)
    women_driver_preferred: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false", nullable=False)
    senior_assistance_needed: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false", nullable=False)
    guardian_notes: Mapped[str | None] = mapped_column(String(300), nullable=True)
    share_token: Mapped[str | None] = mapped_column(String(64), unique=True, index=True, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    customer: Mapped["User"] = relationship("User", foreign_keys=[customer_id], back_populates="customer_bookings")
    driver: Mapped["User | None"] = relationship("User", foreign_keys=[driver_id], back_populates="driver_bookings")
    vehicle_category: Mapped["VehicleCategory | None"] = relationship("VehicleCategory")
    shared_group: Mapped["SharedRideGroup | None"] = relationship("SharedRideGroup", back_populates="bookings")
