"""Inquiry model for inter-dealer vehicle inquiries."""

from datetime import datetime, timezone
from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.extensions import db


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Inquiry(db.Model):
    __tablename__ = "inquiries"
    __table_args__ = (
        CheckConstraint("requesting_dealer_id != supplying_dealer_id", name="ck_inquiries_distinct_dealers"),
        CheckConstraint("status IN ('OPEN', 'REPLIED', 'ACCEPTED', 'REJECTED', 'CLOSED')", name="ck_inquiries_status"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    requesting_dealer_id: Mapped[int] = mapped_column(
        ForeignKey("dealers.id", ondelete="CASCADE"), nullable=False, index=True
    )
    supplying_dealer_id: Mapped[int] = mapped_column(
        ForeignKey("dealers.id", ondelete="CASCADE"), nullable=False, index=True
    )
    bike_id: Mapped[int] = mapped_column(ForeignKey("bikes.id", ondelete="CASCADE"), nullable=False, index=True)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    reply_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="OPEN", index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow)

    requesting_dealer = relationship("Dealer", foreign_keys=[requesting_dealer_id])
    supplying_dealer = relationship("Dealer", foreign_keys=[supplying_dealer_id])
    bike = relationship("Bike", back_populates="inquiries")
