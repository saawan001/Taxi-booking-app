from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.user import User


class FamilyMember(Base):
    """Family profile for parents, children, spouse, or women-safety riders."""

    __tablename__ = "family_members"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    owner_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    phone: Mapped[str] = mapped_column(String(30), nullable=False)
    # parent | child | spouse | other
    relationship_type: Mapped[str] = mapped_column(String(30), default="parent", server_default="parent", nullable=False)
    # senior_citizen | child | women_safety | standard
    profile_type: Mapped[str] = mapped_column(String(30), default="standard", server_default="standard", nullable=False)
    age: Mapped[int | None] = mapped_column(Integer, nullable=True)

    # Guardian & safety controls
    require_otp: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true", nullable=False)
    auto_share_trip: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true", nullable=False)
    women_driver_preferred: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false", nullable=False)
    assistance_needed: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false", nullable=False)
    max_fare_limit: Mapped[float | None] = mapped_column(Float, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    owner: Mapped["User"] = relationship("User", foreign_keys=[owner_id])
