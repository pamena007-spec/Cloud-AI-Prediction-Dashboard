"""
database.py
------------
Wraps all Firestore access behind small functions so routes.py never
talks to the Firebase SDK directly. Uses the Firebase Admin SDK on the
backend (service-account credentials), separate from the Firebase
client SDK used in the frontend (firebase/firebaseConfig.js).

Setup:
  1. In the Firebase console, create a service account key:
     Project Settings -> Service Accounts -> Generate new private key
  2. Save it as backend/serviceAccountKey.json (already in .gitignore)
  3. Set FIREBASE_CREDENTIALS_PATH in your .env if you use a different path

If no credentials are found, the app falls back to an in-memory store
so the project still runs end-to-end for local demos without Firebase
configured (clearly logged as DEMO MODE).
"""

import os
import uuid
from datetime import datetime, timezone

FIREBASE_CREDENTIALS_PATH = os.environ.get(
    "FIREBASE_CREDENTIALS_PATH", "serviceAccountKey.json"
)

_firestore_client = None
_demo_mode = False
_demo_store = {"predictions": {}, "users": {}}


def init_db():
    """Initialize Firebase Admin + Firestore. Called once from app.py."""
    global _firestore_client, _demo_mode

    if not os.path.exists(FIREBASE_CREDENTIALS_PATH):
        print(
            "[database.py] No serviceAccountKey.json found -> running in "
            "DEMO MODE with an in-memory store. Add Firebase credentials "
            "to enable real cloud storage."
        )
        _demo_mode = True
        return

    try:
        import firebase_admin
        from firebase_admin import credentials, firestore

        if not firebase_admin._apps:
            cred = credentials.Certificate(FIREBASE_CREDENTIALS_PATH)
            firebase_admin.initialize_app(cred, {
                "storageBucket": os.environ.get("FIREBASE_STORAGE_BUCKET", "")
            })
        _firestore_client = firestore.client()
        print("[database.py] Connected to Firebase Firestore.")
    except Exception as exc:
        print(f"[database.py] Firebase init failed ({exc}); falling back to DEMO MODE.")
        _demo_mode = True


def save_prediction(user_id: str, data: dict) -> dict:
    """Persist a prediction result under predictions/{predictionId}."""
    record = {
        **data,
        "userId": user_id,
        "createdAt": datetime.now(timezone.utc).isoformat(),
    }

    if _demo_mode or _firestore_client is None:
        pred_id = str(uuid.uuid4())
        record["id"] = pred_id
        _demo_store["predictions"][pred_id] = record
        return record

    doc_ref = _firestore_client.collection("predictions").document()
    record["id"] = doc_ref.id
    doc_ref.set(record)
    return record


def get_predictions(user_id: str, search: str = "") -> list:
    """Return this user's prediction history, newest first, optionally
    filtered by filename/prediction label containing `search`."""
    if _demo_mode or _firestore_client is None:
        items = [
            v for v in _demo_store["predictions"].values()
            if v.get("userId") == user_id
        ]
    else:
        query = _firestore_client.collection("predictions").where("userId", "==", user_id)
        items = [doc.to_dict() for doc in query.stream()]

    items.sort(key=lambda r: r.get("createdAt", ""), reverse=True)

    if search:
        s = search.lower()
        items = [
            r for r in items
            if s in r.get("filename", "").lower() or s in r.get("prediction", "").lower()
        ]
    return items


def delete_prediction(user_id: str, prediction_id: str) -> bool:
    """Delete a single prediction record, only if it belongs to user_id."""
    if _demo_mode or _firestore_client is None:
        record = _demo_store["predictions"].get(prediction_id)
        if record and record.get("userId") == user_id:
            del _demo_store["predictions"][prediction_id]
            return True
        return False

    doc_ref = _firestore_client.collection("predictions").document(prediction_id)
    doc = doc_ref.get()
    if not doc.exists or doc.to_dict().get("userId") != user_id:
        return False
    doc_ref.delete()
    return True


def get_dashboard_stats(user_id: str) -> dict:
    """Aggregate stats for the dashboard widgets."""
    items = get_predictions(user_id)
    total = len(items)
    avg_conf = round(sum(r.get("confidence", 0) for r in items) / total, 2) if total else 0
    churn = sum(1 for r in items if r.get("prediction") == "Churn")
    retained = total - churn

    return {
        "total_predictions": total,
        "average_confidence": avg_conf,
        "churn_count": churn,
        "retained_count": retained,
        "recent_predictions": items[:5],
    }
