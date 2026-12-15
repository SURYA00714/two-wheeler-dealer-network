"""BikeModel catalog representing two-wheeler makes and models."""

from datetime import datetime, timezone
from sqlalchemy import CheckConstraint, DateTime, Integer, JSON, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.extensions import db


class BikeModel(db.Model):
    __tablename__ = "bike_models"
    __table_args__ = (
        UniqueConstraint("manufacturer", "model_name", "engine_capacity", name="uq_bike_model_spec"),
        CheckConstraint("category IN ('MOTORCYCLE', 'SCOOTER', 'ELECTRIC_TWO_WHEELER')", name="ck_bike_models_category"),
        CheckConstraint("engine_capacity >= 0", name="ck_bike_models_engine_capacity"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    manufacturer: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    model_name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    category: Mapped[str] = mapped_column(String(30), nullable=False, default="MOTORCYCLE")
    engine_capacity: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    specifications: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )

    bikes = relationship("Bike", back_populates="model", lazy="select")

    def __repr__(self) -> str:
        return f"<BikeModel {self.manufacturer} {self.model_name} ({self.engine_capacity}cc)>"
