from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.booking import Booking
    from app.models.user import User
    from app.models.vehicle_category import VehicleCategory


class SharedRideGroup(Base):
    """Pool group linking multiple passenger bookings sharing one vehicle."""

    __tablename__ = "shared_ride_groups"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    driver_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    vehicle_category_id: Mapped[int | None] = mapped_column(
        ForeignKey("vehicle_categories.id", ondelete="SET NULL"),
        nullable=True,
    )

    # Anchor corridor coordinates (first rider's pickup & dropoff)
    anchor_pickup_lat: Mapped[float] = mapped_column(Float, nullable=False)
    anchor_pickup_lng: Mapped[float] = mapped_column(Float, nullable=False)
    anchor_dropoff_lat: Mapped[float] = mapped_column(Float, nullable=False)
    anchor_dropoff_lng: Mapped[float] = mapped_column(Float, nullable=False)

    max_seats: Mapped[int] = mapped_column(Integer, default=4, server_default="4", nullable=False)
    seats_occupied: Mapped[int] = mapped_column(Integer, default=1, server_default="1", nullable=False)

    # equal | distance_proportional
    split_mode: Mapped[str] = mapped_column(String(30), default="equal", server_default="equal", nullable=False)
    total_pool_fare: Mapped[float] = mapped_column(Float, default=0.0, server_default="0.0", nullable=False)

    # searching | active | completed | cancelled
    status: Mapped[str] = mapped_column(String(30), default="searching", server_default="searching", index=True, nullable=False)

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

    driver: Mapped["User | None"] = relationship("User", foreign_keys=[driver_id])
    vehicle_category: Mapped["VehicleCategory | None"] = relationship("VehicleCategory")
    bookings: Mapped[list["Booking"]] = relationship("Booking", back_populates="shared_group")
