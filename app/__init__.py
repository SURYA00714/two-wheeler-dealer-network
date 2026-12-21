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
                from sqlalchemy import event, inspect, select, text
                from app.models.dealer import Dealer

                if db.engine.dialect.name == "sqlite":
                    @event.listens_for(db.engine, "connect")
                    def _set_sqlite_pragmas(dbapi_conn, _conn_record):
                        cursor = dbapi_conn.cursor()
                        cursor.execute("PRAGMA foreign_keys=ON")
                        cursor.execute("PRAGMA journal_mode=WAL")
                        cursor.close()

                insp = inspect(db.engine)
                if not insp.has_table("dealers"):
                    db.create_all()
                elif db.engine.dialect.name == "postgresql":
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
                elif db.engine.dialect.name == "sqlite":
                    db.create_all()
                    _sync_sqlite_bikes_table(db)

                if db.session.scalar(select(Dealer.id).limit(1)) is None:
                    seed_initial_data()
            except Exception as exc:
                app.logger.warning("Skipping auto-seed on startup: %s", exc)

    @app.get("/")
    @limiter.exempt
    def root_index():
        return {"service": "DealerOS API", "health": "/api/v1/health", "docs": "/api/docs"}, 200

    return app


def _sync_sqlite_bikes_table(database) -> None:
    """Safely upgrade an existing local SQLite bikes table if columns or nullability changed."""
    from sqlalchemy import inspect, text

    insp = inspect(database.engine)
    if not insp.has_table("bikes"):
        return

    existing_cols = {c["name"]: c for c in insp.get_columns("bikes")}
    bikes_table = database.metadata.tables["bikes"]
    needs_rebuild = any(col.name not in existing_cols for col in bikes_table.columns) or any(
        col_name in existing_cols and not existing_cols[col_name]["nullable"]
        for col_name in ("chassis_number", "engine_number")
    )
    if not needs_rebuild:
        return

    shared_cols = [col.name for col in bikes_table.columns if col.name in existing_cols]
    cols_csv = ", ".join(shared_cols)

    with database.engine.begin() as conn:
        conn.execute(text("PRAGMA foreign_keys=OFF"))
        conn.execute(text("DROP TABLE IF EXISTS _bikes_legacy"))
        conn.execute(text("ALTER TABLE bikes RENAME TO _bikes_legacy"))
        for idx in list(bikes_table.indexes):
            conn.execute(text(f"DROP INDEX IF EXISTS {idx.name}"))
        bikes_table.create(bind=conn)
        conn.execute(text(f"INSERT INTO bikes ({cols_csv}) SELECT {cols_csv} FROM _bikes_legacy"))
        conn.execute(text("DROP TABLE _bikes_legacy"))
        conn.execute(text("PRAGMA foreign_keys=ON"))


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
