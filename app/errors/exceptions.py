"""Domain-specific HTTP exceptions."""


class APIError(Exception):
    """Base structured API error."""

    status_code = 400
    error_code = "BAD_REQUEST"

    def __init__(self, message: str, status_code: int | None = None, error_code: str | None = None, details=None):
        super().__init__(message)
        self.message = message
        if status_code is not None:
            self.status_code = status_code
        if error_code is not None:
            self.error_code = error_code
        self.details = details


class UnauthorizedError(APIError):
    status_code = 401
    error_code = "UNAUTHORIZED"


class ForbiddenError(APIError):
    status_code = 403
    error_code = "FORBIDDEN"


class NotFoundError(APIError):
    status_code = 404
    error_code = "NOT_FOUND"


class ConflictError(APIError):
    status_code = 409
    error_code = "CONFLICT"


class ValidationFailedError(APIError):
    status_code = 422
    error_code = "VALIDATION_ERROR"
