"""Idempotency helper for mutating API endpoints using X-Idempotency-Key."""

from functools import wraps
from flask import jsonify, request
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from app.errors import ConflictError
from app.extensions import db
from app.models.idempotency_key import IdempotencyKey
from app.security.decorators import get_current_dealer


def idempotent(endpoint_name: str):
    """Replay stored JSON responses when X-Idempotency-Key is reused by the same actor."""

    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            key = request.headers.get("X-Idempotency-Key")
            if not key:
                return fn(*args, **kwargs)

            key = key.strip()[:128]
            dealer = get_current_dealer()

            existing = db.session.scalar(
                select(IdempotencyKey).where(
                    IdempotencyKey.actor_id == dealer.id,
                    IdempotencyKey.endpoint == endpoint_name,
                    IdempotencyKey.key == key,
                )
            )
            if existing is not None:
                if existing.status_code is None:
                    raise ConflictError("Request with this X-Idempotency-Key is currently in progress.")
                return jsonify(existing.response_body), existing.status_code

            record = IdempotencyKey(actor_id=dealer.id, endpoint=endpoint_name, key=key)
            db.session.add(record)
            try:
                db.session.commit()
            except IntegrityError as exc:
                db.session.rollback()
                raise ConflictError("Duplicate X-Idempotency-Key request.") from exc

            try:
                result = fn(*args, **kwargs)
                resp, status_code = result if isinstance(result, tuple) else (result, 200)
                record.status_code = status_code
                record.response_body = resp.get_json()
                db.session.commit()
                return resp, status_code
            except Exception:
                db.session.rollback()
                db.session.delete(record)
                db.session.commit()
                raise

        return wrapper

    return decorator
