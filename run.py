"""Application entry point for local development and Gunicorn."""

import os
from dotenv import load_dotenv

load_dotenv()

from app import create_app  # noqa: E402
from config import CONFIG_MAP  # noqa: E402

env_name = os.getenv("FLASK_ENV", "development").lower()
app = create_app(CONFIG_MAP.get(env_name, CONFIG_MAP["development"]))

if __name__ == "__main__":
    port = int(os.getenv("PORT", "5000"))
    app.run(host="0.0.0.0", port=port)
