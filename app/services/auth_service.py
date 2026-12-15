"""Authentication service: registration, login, token rotation, and logout."""

from datetime import datetime, timezone
from flask_jwt_extended import create_access_token, create_refresh_token, decode_token
from sqlalchemy import select
from werkzeug.security import check_password_hash, generate_password_hash

from app.errors import ConflictError, ForbiddenError, UnauthorizedError
from app.extensions import db
from app.models.dealer import Dealer
from app.models.refresh_token import RefreshToken
from app.services.audit_service import record_audit
from app.utils.generators import generate_dealer_id


def _issue_token_pair(dealer: Dealer) -> tuple[str, str]:
    """Create access + refresh JWTs and persist the refresh token JTI."""
    identity = str(dealer.id)
    claims = {"dealer_id": dealer.dealer_id, "role": dealer.role}
    access_token = create_access_token(identity=identity, additional_claims=claims)
    refresh_token = create_refresh_token(identity=identity, additional_claims=claims)

    decoded = decode_token(refresh_token)
    expires_at = datetime.fromtimestamp(decoded["exp"], tz=timezone.utc)
    db.session.add(
        RefreshToken(
            jti=decoded["jti"],
            dealer_id=dealer.id,
            expires_at=expires_at,
        )
    )
    return access_token, refresh_token


def register_dealer(data: dict) -> Dealer:
    """Register a new dealership in PENDING_DEALER status."""
    email_norm = data["email"].strip().lower()
    existing = db.session.scalar(select(Dealer).where(Dealer.email == email_norm))
    if existing is not None:
        raise ConflictError("A dealership with this email is already registered.")

    dealer_id = generate_dealer_id()
    while db.session.scalar(select(Dealer).where(Dealer.dealer_id == dealer_id)) is not None:
        dealer_id = generate_dealer_id()

    dealer = Dealer(
        dealer_id=dealer_id,
        dealership_name=data["dealership_name"].strip(),
        owner_name=data["owner_name"].strip(),
        email=email_norm,
        phone=data["phone"].strip(),
        password_hash=generate_password_hash(data["password"]),
        address=data["address"].strip(),
        city=data["city"].strip(),
        state=data["state"].strip(),
        postal_code=data["postal_code"].strip(),
        latitude=data.get("latitude"),
        longitude=data.get("longitude"),
        role="PENDING_DEALER",
        verification_status="PENDING",
        account_status="ACTIVE",
    )
    db.session.add(dealer)
    db.session.flush()
    record_audit("DEALER_REGISTERED", "Dealer", dealer.id, actor_id=dealer.id, metadata={"dealer_id": dealer.dealer_id})
    db.session.commit()
    return dealer


def login_dealer(dealer_id: str, password: str) -> tuple[Dealer, str, str]:
    """Authenticate a dealer by Dealer ID and password."""
    dealer = db.session.scalar(select(Dealer).where(Dealer.dealer_id == dealer_id.strip().upper()))
    if dealer is None or not check_password_hash(dealer.password_hash, password):
        raise UnauthorizedError("Invalid Dealer ID or password.")
    if dealer.account_status != "ACTIVE":
        raise ForbiddenError("Account is suspended. Contact administrator.")

    access_token, refresh_token = _issue_token_pair(dealer)
    record_audit("DEALER_LOGIN", "Dealer", dealer.id, actor_id=dealer.id)
    db.session.commit()
    return dealer, access_token, refresh_token


def refresh_session(raw_refresh_token: str) -> tuple[Dealer, str, str]:
    """Validate and rotate a refresh token."""
    try:
        decoded = decode_token(raw_refresh_token)
    except Exception as exc:
        raise UnauthorizedError("Invalid or expired refresh token.") from exc

    if decoded.get("type") != "refresh":
        raise UnauthorizedError("Token is not a refresh token.")

    jti = decoded.get("jti")
    token_row = db.session.scalar(select(RefreshToken).where(RefreshToken.jti == jti))
    if token_row is None or token_row.is_revoked:
        raise UnauthorizedError("Refresh token has been revoked.")

    dealer = db.session.get(Dealer, int(decoded["sub"]))
    if dealer is None or dealer.account_status != "ACTIVE":
        raise ForbiddenError("Account is inactive or suspended.")

    token_row.revoked_at = datetime.now(timezone.utc)
    access_token, new_refresh_token = _issue_token_pair(dealer)
    db.session.commit()
    return dealer, access_token, new_refresh_token


def revoke_refresh_token(raw_refresh_token: str | None, actor_id: int | None = None) -> None:
    """Revoke a refresh token on logout."""
    if not raw_refresh_token:
        return
    try:
        decoded = decode_token(raw_refresh_token)
    except Exception:
        return

    token_row = db.session.scalar(select(RefreshToken).where(RefreshToken.jti == decoded.get("jti")))
    if token_row and not token_row.is_revoked:
        token_row.revoked_at = datetime.now(timezone.utc)
        if actor_id:
            record_audit("DEALER_LOGOUT", "Dealer", actor_id, actor_id=actor_id)
        db.session.commit()
