"""Audit logging helper for security-sensitive actions."""

from app.extensions import db
from app.models.audit_log import AuditLog


def record_audit(
    action: str,
    entity_type: str,
    entity_id: int | None = None,
    actor_id: int | None = None,
    metadata: dict | None = None,
) -> AuditLog:
    """Add an AuditLog entry to the current database session."""
    entry = AuditLog(
        actor_id=actor_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        metadata_json=metadata,
    )
    db.session.add(entry)
    return entry
