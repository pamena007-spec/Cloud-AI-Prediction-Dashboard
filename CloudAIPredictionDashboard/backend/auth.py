"""
auth.py
--------
Verifies Firebase Authentication ID tokens sent from the frontend on
every API request (Authorization: Bearer <idToken>). The frontend logs
the user in with the Firebase client SDK (js/auth.js); the backend
only ever sees the short-lived ID token, never a password.

If Firebase Admin isn't configured (DEMO MODE, see database.py), a
fixed demo user is used instead so the whole app still runs locally.
"""

import os
from functools import wraps
from flask import request, jsonify, g

DEMO_MODE = not os.path.exists(
    os.environ.get("FIREBASE_CREDENTIALS_PATH", "serviceAccountKey.json")
)


def verify_token(id_token: str):
    """Verify a Firebase ID token and return the decoded claims."""
    if DEMO_MODE:
        # Local/demo fallback — treat any token (or none) as a demo user.
        return {"uid": "demo-user", "email": "demo@example.com"}

    from firebase_admin import auth as firebase_auth
    return firebase_auth.verify_id_token(id_token)


def login_required(f):
    """Decorator for Flask routes that require a signed-in user.
    Populates g.user_id / g.user_email on success."""

    @wraps(f)
    def wrapper(*args, **kwargs):
        header = request.headers.get("Authorization", "")
        token = header.replace("Bearer ", "").strip() if header else None

        if not token and not DEMO_MODE:
            return jsonify({"error": "Missing Authorization token"}), 401

        try:
            decoded = verify_token(token)
        except Exception as exc:
            return jsonify({"error": f"Invalid or expired token: {exc}"}), 401

        g.user_id = decoded.get("uid")
        g.user_email = decoded.get("email")
        return f(*args, **kwargs)

    return wrapper
