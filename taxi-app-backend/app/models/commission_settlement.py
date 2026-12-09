from datetime import datetime
from sqlalchemy import DateTime, Float, ForeignKey, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class CommissionSettlement(Base):
    """Driver-to-platform commission settlement records."""

    __tablename__ = "commission_settlements"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    driver_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    amount: Mapped[float] = mapped_column(Float, nullable=False)
    # wallet | online | cash_to_admin | bank_transfer
    method: Mapped[str] = mapped_column(String(30), default="wallet", server_default="wallet", nullable=False)
    reference_id: Mapped[str | None] = mapped_column(String(120), unique=True, nullable=True)
    # pending | completed | failed
    status: Mapped[str] = mapped_column(String(30), default="completed", server_default="completed", index=True, nullable=False)
    approved_by: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
