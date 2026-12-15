"""Identifier generators."""

import secrets
import string


def generate_dealer_id(prefix: str = "DLR") -> str:
    """Generate a unique human-readable Dealer ID like DLR-8F3A9C."""
    alphabet = string.ascii_uppercase + string.digits
    token = "".join(secrets.choice(alphabet) for _ in range(6))
    return f"{prefix}-{token}"
