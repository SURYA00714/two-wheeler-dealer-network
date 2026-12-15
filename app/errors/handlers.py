"""Consistent JSON error handlers registered on the Flask application."""

from flask import jsonify
from marshmallow import ValidationError
from sqlalchemy.exc import IntegrityError
from werkzeug.exceptions import HTTPException

from app.errors.exceptions import APIError


def register_error_handlers(app):
    """Register structured JSON error handlers."""

    @app.errorhandler(APIError)
    def handle_api_error(err: APIError):
        payload = {"error": {"code": err.error_code, "message": err.message}}
        if err.details is not None:
            payload["error"]["details"] = err.details
        return jsonify(payload), err.status_code

    @app.errorhandler(ValidationError)
    def handle_marshmallow_error(err: ValidationError):
        return (
            jsonify(
                {
                    "error": {
                        "code": "VALIDATION_ERROR",
                        "message": "Request validation failed.",
                        "details": err.messages,
                    }
                }
            ),
            422,
        )

    @app.errorhandler(IntegrityError)
    def handle_integrity_error(_err: IntegrityError):
        return (
            jsonify(
                {
                    "error": {
                        "code": "CONFLICT",
                        "message": "Database integrity constraint violated.",
                    }
                }
            ),
            409,
        )

    @app.errorhandler(HTTPException)
    def handle_http_exception(err: HTTPException):
        return (
            jsonify(
                {
                    "error": {
                        "code": err.name.upper().replace(" ", "_"),
                        "message": err.description,
                    }
                }
            ),
            err.code or 500,
        )

    @app.errorhandler(Exception)
    def handle_unexpected_error(err: Exception):
        app.logger.exception("Unhandled exception: %s", err)
        return (
            jsonify(
                {
                    "error": {
                        "code": "INTERNAL_SERVER_ERROR",
                        "message": "An unexpected internal error occurred.",
                    }
                }
            ),
            500,
        )
