"""Vehicle image validation, compression, and database-backed WebP encoding."""

import base64
import io
from PIL import Image, UnidentifiedImageError
from werkzeug.datastructures import FileStorage
from app.errors import ValidationFailedError

ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg", "webp"}
ALLOWED_MIMETYPES = {"image/png", "image/jpeg", "image/webp"}
MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_DIMENSION = 1024


def validate_image_file(file: FileStorage) -> bytes:
    """Validate uploaded image filename, MIME type, size, and return raw bytes."""
    if not file or not file.filename:
        raise ValidationFailedError("Image file is required.")

    ext = file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else ""
    if ext not in ALLOWED_EXTENSIONS:
        raise ValidationFailedError(f"Unsupported image extension '{ext}'. Allowed: {sorted(ALLOWED_EXTENSIONS)}")

    if file.mimetype and file.mimetype.lower() not in ALLOWED_MIMETYPES:
        raise ValidationFailedError(f"Unsupported MIME type '{file.mimetype}'.")

    file.stream.seek(0)
    raw = file.stream.read(MAX_IMAGE_BYTES + 1)
    if not raw:
        raise ValidationFailedError("Uploaded image file is empty.")
    if len(raw) > MAX_IMAGE_BYTES:
        raise ValidationFailedError("Image file exceeds 5 MB limit.")
    return raw


def upload_vehicle_image(file: FileStorage, bike_id: int, side: str = "FRONT") -> str:
    """Validate, resize/compress to WebP, and return a data URI stored in PostgreSQL."""
    raw = validate_image_file(file)

    try:
        img = Image.open(io.BytesIO(raw))
        img = img.convert("RGB")
        img.thumbnail((MAX_DIMENSION, MAX_DIMENSION), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        img.save(buf, format="WEBP", quality=80, method=4)
        encoded = base64.b64encode(buf.getvalue()).decode("ascii")
        return f"data:image/webp;base64,{encoded}"
    except UnidentifiedImageError as exc:
        raise ValidationFailedError("Uploaded file is not a valid image.") from exc
