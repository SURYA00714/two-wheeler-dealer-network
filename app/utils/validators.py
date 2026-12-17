"""Strict domain-specific input validators."""

import re
from datetime import datetime, timezone
from marshmallow import ValidationError

PHONE_RE = re.compile(r"^\+?[1-9]\d{9,14}$")
POSTAL_RE = re.compile(r"^[A-Za-z0-9\-\s]{4,10}$")
COLOUR_RE = re.compile(r"^[A-Za-z\s\-/]{2,40}$")
HAS_ALPHA_RE = re.compile(r"[A-Za-z]")
SERIAL_RE = re.compile(r"^[A-Z0-9\-]{5,50}$")
REG_NO_RE = re.compile(r"^[A-Z0-9\-]{4,20}$")


def validate_phone(value: str) -> str:
    """Validate and normalize phone numbers (10-15 digits, optional leading +)."""
    cleaned = re.sub(r"[\s\-()]", "", value.strip())
    if not PHONE_RE.match(cleaned):
        raise ValidationError("Enter a valid phone number (10 to 15 digits, e.g. 9876543210).")
    return cleaned


def validate_alpha_text(value: str, field_name: str = "Value") -> str:
    """Ensure text fields contain letters and are not pure numbers or whitespace."""
    trimmed = value.strip()
    if not trimmed or not HAS_ALPHA_RE.search(trimmed):
        raise ValidationError(f"{field_name} must contain alphabetic characters.")
    return trimmed


def validate_colour(value: str) -> str:
    trimmed = value.strip()
    if not COLOUR_RE.match(trimmed):
        raise ValidationError("Colour must contain only letters, spaces, or hyphens (e.g. Racing Blue).")
    return trimmed


def validate_postal_code(value: str) -> str:
    trimmed = value.strip()
    if not POSTAL_RE.match(trimmed):
        raise ValidationError("Postal code must be 4 to 10 alphanumeric characters.")
    return trimmed


def validate_model_year(value: int) -> int:
    max_year = datetime.now(timezone.utc).year + 1
    if value < 1980 or value > max_year:
        raise ValidationError(f"Model year must be between 1980 and {max_year}.")
    return value


def validate_serial_number(value: str, field_name: str = "Serial number") -> str:
    cleaned = re.sub(r"\s+", "", value.strip().upper())
    if not SERIAL_RE.match(cleaned):
        raise ValidationError(f"{field_name} must be 5 to 50 alphanumeric characters.")
    return cleaned


def validate_registration_number(value: str) -> str:
    cleaned = re.sub(r"\s+", "", value.strip().upper())
    if not REG_NO_RE.match(cleaned) or not HAS_ALPHA_RE.search(cleaned) or not re.search(r"\d", cleaned):
        raise ValidationError("Registration number must be 4 to 20 alphanumeric characters containing letters and digits (e.g. TN01AB1234).")
    return cleaned
