"""Export all SQLAlchemy models so Alembic detects every table."""

from app.models.audit_log import AuditLog
from app.models.bike import Bike
from app.models.bike_model import BikeModel
from app.models.bike_photo import BikePhoto
from app.models.dealer import Dealer
from app.models.idempotency_key import IdempotencyKey
from app.models.inquiry import Inquiry
from app.models.inventory_history import InventoryHistory
from app.models.refresh_token import RefreshToken
from app.models.transfer import TransferRequest
from app.models.transfer_history import TransferHistory

__all__ = [
    "AuditLog",
    "Bike",
    "BikeModel",
    "BikePhoto",
    "Dealer",
    "IdempotencyKey",
    "Inquiry",
    "InventoryHistory",
    "RefreshToken",
    "TransferRequest",
    "TransferHistory",
]
