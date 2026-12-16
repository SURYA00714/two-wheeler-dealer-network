"""External vehicle image validation and upload service."""

import logging
import os
import uuid
import cloudinary
import cloudinary.uploader
from flask import current_app
from werkzeug.datastructures import FileStorage
from app.errors import ValidationFailedError

logger = logging.getLogger(__name__)

ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg", "webp"}
ALLOWED_MIMETYPES = {"image/png", "image/jpeg", "image/webp"}
MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB


def validate_image_file(file: FileStorage) -> None:
    """Validate uploaded image filename, MIME type, and size."""
    if not file or not file.filename:
        raise ValidationFailedError("Image file is required.")

    ext = file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else ""
    if ext not in ALLOWED_EXTENSIONS:
        raise ValidationFailedError(f"Unsupported image extension '{ext}'. Allowed: {sorted(ALLOWED_EXTENSIONS)}")

    if file.mimetype and file.mimetype.lower() not in ALLOWED_MIMETYPES:
        raise ValidationFailedError(f"Unsupported MIME type '{file.mimetype}'.")

    file.stream.seek(0, 2)
    size = file.stream.tell()
    file.stream.seek(0)
    if size <= 0:
        raise ValidationFailedError("Uploaded image file is empty.")
    if size > MAX_IMAGE_BYTES:
        raise ValidationFailedError("Image file exceeds 5 MB limit.")


def upload_vehicle_image(file: FileStorage, bike_id: int, side: str = "FRONT") -> str:
    """Upload validated image to Cloudinary when configured, or safe fallback URL."""
    validate_image_file(file)
    provider = (current_app.config.get("IMAGE_STORAGE_PROVIDER") or "mock").lower()
    creds = (
        current_app.config.get("IMAGE_STORAGE_CREDENTIALS")
        or os.getenv("CLOUDINARY_URL")
        or ""
    ).strip().strip('"').strip("'")

    if provider == "cloudinary" and creds:
        if not creds.startswith("cloudinary://"):
            raise ValidationFailedError(
                "Invalid IMAGE_STORAGE_CREDENTIALS format. Expected cloudinary://<api_key>:<api_secret>@<cloud_name>."
            )
        try:
            cloudinary.config(cloudinary_url=creds)
            file.stream.seek(0)
            result = cloudinary.uploader.upload(
                file.stream.read(),
                folder=f"two_wheeler_network/bikes/{bike_id}",
                resource_type="image",
            )
            return result["secure_url"]
        except Exception as exc:
            logger.exception("Cloudinary upload failed for bike %s: %s", bike_id, exc)
            raise ValidationFailedError(f"External image upload failed: {exc}") from exc

    if provider == "cloudinary" and not creds:
        logger.warning("IMAGE_STORAGE_CREDENTIALS not configured; using fallback URL for bike %s.", bike_id)
        return f"https://placehold.co/800x600/0b1120/f8fafc.png?text=Bike+{bike_id}+{side}"

    ext = file.filename.rsplit(".", 1)[-1].lower()
    return f"https://mock-cdn.local/bikes/{bike_id}/{uuid.uuid4().hex}.{ext}"
