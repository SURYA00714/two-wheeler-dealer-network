"""Bike model representing ONE physical motorcycle or scooter unit."""

from datetime import datetime, timezone
from decimal import Decimal
from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.extensions import db


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Bike(db.Model):
    __tablename__ = "bikes"
    __table_args__ = (
        CheckConstraint("listing_price > 0", name="ck_bikes_listing_price_positive"),
        CheckConstraint("manufacturing_year >= 1980 AND manufacturing_year <= 2100", name="ck_bikes_year"),
        CheckConstraint(
            "availability_status IN ('DRAFT', 'AVAILABLE', 'RESERVED', 'IN_TRANSIT', 'SOLD_OR_REMOVED')",
            name="ck_bikes_availability_status",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    dealer_id: Mapped[int] = mapped_column(ForeignKey("dealers.id", ondelete="RESTRICT"), nullable=False, index=True)
    model_id: Mapped[int] = mapped_column(ForeignKey("bike_models.id", ondelete="RESTRICT"), nullable=False, index=True)

    bike_name: Mapped[str | None] = mapped_column(String(160), nullable=True)
    variant: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    colour: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    manufacturing_year: Mapped[int] = mapped_column(Integer, nullable=False)
    emission_standard: Mapped[str] = mapped_column(String(20), nullable=False, default="BS6")
    chassis_number: Mapped[str | None] = mapped_column(String(50), unique=True, nullable=True, index=True)
    engine_number: Mapped[str | None] = mapped_column(String(50), unique=True, nullable=True, index=True)
    registration_number: Mapped[str | None] = mapped_column(String(20), unique=True, nullable=True, index=True)
    contact_phone: Mapped[str | None] = mapped_column(String(20), nullable=True)
    listing_price: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, index=True)
    availability_status: Mapped[str] = mapped_column(String(30), nullable=False, default="AVAILABLE", index=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow)

    dealer = relationship("Dealer", back_populates="bikes")
    model = relationship("BikeModel", back_populates="bikes")
    photos = relationship("BikePhoto", back_populates="bike", cascade="all, delete-orphan", lazy="selectin")
    inquiries = relationship("Inquiry", back_populates="bike", lazy="select")
    transfer_requests = relationship("TransferRequest", back_populates="bike", lazy="select")
    inventory_history = relationship("InventoryHistory", back_populates="bike", cascade="all, delete-orphan")

    def __repr__(self) -> str:
        return f"<Bike #{self.id} {self.variant} [{self.availability_status}]>"
