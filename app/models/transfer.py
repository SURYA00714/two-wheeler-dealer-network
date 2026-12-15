"""TransferRequest model representing inter-dealer vehicle transfer lifecycle."""

from datetime import datetime, timezone
from decimal import Decimal
from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, Integer, Numeric, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.extensions import db


class TransferRequest(db.Model):
    __tablename__ = "transfer_requests"
    __table_args__ = (
        CheckConstraint("source_dealer_id != destination_dealer_id", name="ck_transfers_distinct_dealers"),
        CheckConstraint("proposed_price > 0", name="ck_transfers_proposed_price_positive"),
        CheckConstraint(
            "status IN ('REQUESTED', 'APPROVED', 'IN_TRANSIT', 'COMPLETED', 'REJECTED', 'CANCELLED', 'DISPUTED')",
            name="ck_transfers_status",
        ),
        Index(
            "uq_active_transfer_per_bike",
            "bike_id",
            unique=True,
            sqlite_where=text("status IN ('REQUESTED', 'APPROVED', 'IN_TRANSIT')"),
            postgresql_where=text("status IN ('REQUESTED', 'APPROVED', 'IN_TRANSIT')"),
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    source_dealer_id: Mapped[int] = mapped_column(
        ForeignKey("dealers.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    destination_dealer_id: Mapped[int] = mapped_column(
        ForeignKey("dealers.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    bike_id: Mapped[int] = mapped_column(ForeignKey("bikes.id", ondelete="RESTRICT"), nullable=False, index=True)
    proposed_price: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="REQUESTED", index=True)
    request_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    approval_notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    dispatched_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    received_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    source_dealer = relationship("Dealer", foreign_keys=[source_dealer_id])
    destination_dealer = relationship("Dealer", foreign_keys=[destination_dealer_id])
    bike = relationship("Bike", back_populates="transfer_requests")
    history = relationship("TransferHistory", back_populates="transfer", cascade="all, delete-orphan")
