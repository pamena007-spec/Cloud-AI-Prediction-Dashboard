"""
app.py
-------
Entry point for the Cloud AI Prediction Dashboard backend.

Run locally:
    cd backend
    pip install -r requirements.txt
    python app.py

The API is served at http://localhost:5000/api/*
The frontend (static HTML/CSS/JS in ../frontend) can be opened directly
in a browser, or served by any static file server / VS Code Live Server.
CORS is enabled so the two can run on different ports during development.
"""

import os
from flask import Flask

from routes import api
import database as db


def _add_cors_headers(response):
    """Allow the static frontend (served from a different port/origin,
    e.g. VS Code Live Server on :5500) to call this API during local dev."""
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, DELETE, OPTIONS"
    return response


def create_app():
    app = Flask(__name__)
    app.after_request(_add_cors_headers)

    @app.route("/api/<path:_any>", methods=["OPTIONS"])
    def cors_preflight(_any):
        return "", 204

    db.init_db()

    app.register_blueprint(api, url_prefix="/api")

    @app.route("/")
    def index():
        return {
            "message": "Cloud AI Prediction Dashboard API is running.",
            "docs": "/api/health",
        }

    return app


app = create_app()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=True)
