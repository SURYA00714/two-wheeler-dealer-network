"""Dealer model representing registered dealerships and admins."""

from datetime import datetime, timezone
from sqlalchemy import CheckConstraint, DateTime, Float, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.extensions import db


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Dealer(db.Model):
    __tablename__ = "dealers"
    __table_args__ = (
        CheckConstraint(
            "role IN ('SUPER_ADMIN', 'VERIFIED_DEALER', 'PENDING_DEALER')",
            name="ck_dealers_role",
        ),
        CheckConstraint(
            "verification_status IN ('PENDING', 'VERIFIED', 'REJECTED')",
            name="ck_dealers_verification_status",
        ),
        CheckConstraint(
            "account_status IN ('ACTIVE', 'SUSPENDED')",
            name="ck_dealers_account_status",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    dealer_id: Mapped[str] = mapped_column(String(20), unique=True, nullable=False, index=True)
    dealership_name: Mapped[str] = mapped_column(String(150), nullable=False)
    owner_name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(180), unique=True, nullable=False, index=True)
    phone: Mapped[str] = mapped_column(String(30), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)

    address: Mapped[str] = mapped_column(String(255), nullable=False)
    city: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    state: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    postal_code: Mapped[str] = mapped_column(String(20), nullable=False)
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)

    role: Mapped[str] = mapped_column(String(30), nullable=False, default="PENDING_DEALER")
    verification_status: Mapped[str] = mapped_column(String(20), nullable=False, default="PENDING", index=True)
    account_status: Mapped[str] = mapped_column(String(20), nullable=False, default="ACTIVE", index=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow)

    bikes = relationship("Bike", back_populates="dealer", lazy="select")
    refresh_tokens = relationship("RefreshToken", back_populates="dealer", cascade="all, delete-orphan")

    def __repr__(self) -> str:
        return f"<Dealer {self.dealer_id} ({self.dealership_name})>"
