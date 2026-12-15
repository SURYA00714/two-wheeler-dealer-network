"""BikePhoto model for four-side external vehicle photograph URLs."""

from datetime import datetime, timezone
from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.extensions import db


class BikePhoto(db.Model):
    __tablename__ = "bike_photos"
    __table_args__ = (
        UniqueConstraint("bike_id", "image_side", name="uq_bike_photo_side"),
        CheckConstraint("image_side IN ('FRONT', 'BACK', 'LEFT', 'RIGHT')", name="ck_bike_photos_side"),
        CheckConstraint("image_type IN ('PRIMARY', 'SIDE', 'ODOMETER', 'DOCUMENT', 'OTHER')", name="ck_bike_photos_type"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    bike_id: Mapped[int] = mapped_column(ForeignKey("bikes.id", ondelete="CASCADE"), nullable=False, index=True)
    image_url: Mapped[str] = mapped_column(String(500), nullable=False)
    image_side: Mapped[str] = mapped_column(String(10), nullable=False, default="FRONT")
    image_type: Mapped[str] = mapped_column(String(30), nullable=False, default="PRIMARY")
    uploaded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )

    bike = relationship("Bike", back_populates="photos")
