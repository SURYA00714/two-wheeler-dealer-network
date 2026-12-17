"""Flask Application Factory."""

import re
from flasgger import Swagger
from flask import Flask
from config import DevelopmentConfig
from app.errors import register_error_handlers
from app.extensions import cors, db, jwt, limiter, ma, migrate


def create_app(config_class=DevelopmentConfig) -> Flask:
    """Create and configure the Flask application instance."""
    app = Flask(__name__)
    app.config.from_object(config_class)

    db.init_app(app)
    migrate.init_app(app, db)
    ma.init_app(app)
    jwt.init_app(app)
    limiter.init_app(app)
    allowed_origins = list(app.config["CORS_ORIGINS"]) + [
        re.compile(r"^https://two-wheeler-dealer-network(-[a-z0-9-]+)?\.vercel\.app$"),
    ]
    cors.init_app(
        app,
        resources={r"/*": {"origins": allowed_origins}},
        supports_credentials=True,
        allow_headers=["Content-Type", "Authorization", "X-Idempotency-Key"],
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    )

    Swagger(
        app,
        config={
            "headers": [],
            "specs": [
                {
                    "endpoint": "apispec",
                    "route": "/api/v1/apispec.json",
                    "rule_filter": lambda _rule: True,
                    "model_filter": lambda _tag: True,
                }
            ],
            "static_url_path": "/flasgger_static",
            "swagger_ui": True,
            "specs_route": "/api/docs",
        },
        template={
            "info": {
                "title": "Two-Wheeler Dealer Network API",
                "version": "1.0.0",
                "description": "B2B Two-Wheeler Dealer Network & Inter-Dealer Inventory Management API",
            },
            "securityDefinitions": {
                "Bearer": {
                    "type": "apiKey",
                    "name": "Authorization",
                    "in": "header",
                    "description": "JWT Authorization header using the Bearer scheme. Example: 'Bearer {token}'",
                }
            },
        },
    )

    # Import models so Alembic sees all metadata (use alias to avoid shadowing `app`)
    from app import models as _models  # noqa: F401

    # Register blueprints
    from app.blueprints.admin import admin_bp
    from app.blueprints.analytics import analytics_bp
    from app.blueprints.auth import auth_bp
    from app.blueprints.dealers import dealers_bp
    from app.blueprints.health import health_bp
    from app.blueprints.inquiries import inquiries_bp
    from app.blueprints.inventory import inventory_bp
    from app.blueprints.transfers import transfers_bp

    app.register_blueprint(health_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(dealers_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(inventory_bp)
    app.register_blueprint(inquiries_bp)
    app.register_blueprint(transfers_bp)
    app.register_blueprint(analytics_bp)

    _register_jwt_callbacks()
    register_error_handlers(app)

    from app.cli import seed_command, seed_initial_data

    app.cli.add_command(seed_command)

    if not app.config.get("TESTING"):
        with app.app_context():
            try:
                from sqlalchemy import inspect, select
                from app.models.dealer import Dealer

                insp = inspect(db.engine)
                if not insp.has_table("dealers"):
                    db.create_all()
                elif db.engine.dialect.name == "postgresql":
                    from sqlalchemy import text

                    db.session.execute(text("ALTER TABLE bike_photos ALTER COLUMN image_url TYPE TEXT"))
                    db.session.execute(text("ALTER TABLE bikes ALTER COLUMN chassis_number DROP NOT NULL"))
                    db.session.execute(text("ALTER TABLE bikes ALTER COLUMN engine_number DROP NOT NULL"))
                    db.session.execute(text("ALTER TABLE bikes ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(20)"))
                    db.session.execute(text("ALTER TABLE bikes ADD COLUMN IF NOT EXISTS registration_number VARCHAR(20)"))
                    db.session.execute(
                        text(
                            "CREATE UNIQUE INDEX IF NOT EXISTS ix_bikes_registration_number "
                            "ON bikes (registration_number) WHERE registration_number IS NOT NULL"
                        )
                    )
                    db.session.commit()
                if db.session.scalar(select(Dealer.id).limit(1)) is None:
                    seed_initial_data()
            except Exception as exc:
                app.logger.warning("Skipping auto-seed on startup: %s", exc)

    @app.get("/")
    @limiter.exempt
    def root_index():
        return {"service": "DealerOS API", "health": "/api/v1/health", "docs": "/api/docs"}, 200

    return app


def _register_jwt_callbacks() -> None:
    """Return consistent JSON payloads for JWT errors."""
    from flask import jsonify

    @jwt.expired_token_loader
    def _expired_token(_jwt_header, _jwt_payload):
        return jsonify({"error": {"code": "TOKEN_EXPIRED", "message": "Token has expired."}}), 401

    @jwt.invalid_token_loader
    def _invalid_token(reason):
        return jsonify({"error": {"code": "INVALID_TOKEN", "message": reason}}), 401

    @jwt.unauthorized_loader
    def _missing_token(reason):
        return jsonify({"error": {"code": "UNAUTHORIZED", "message": reason}}), 401
