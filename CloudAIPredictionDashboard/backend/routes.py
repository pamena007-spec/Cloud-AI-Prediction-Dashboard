"""
routes.py
----------
All REST API endpoints for the Cloud AI Prediction Dashboard, grouped
under a single Flask Blueprint and mounted at /api in app.py.

Endpoints
---------
GET  /api/health                 -> liveness check
GET  /api/model/status           -> AI model status widget
GET  /api/dashboard/stats        -> dashboard widgets (totals, accuracy...)
POST /api/predict                -> upload a CSV, run prediction, save to Firestore
GET  /api/predictions             -> prediction history (supports ?search=)
DELETE /api/predictions/<id>     -> delete one prediction record
GET  /api/predictions/<id>/report -> download a text report for one prediction
"""

from flask import Blueprint, request, jsonify, g, Response

from auth import login_required
from predict import run_prediction_on_csv
from model import churn_model
import database as db

api = Blueprint("api", __name__)

ALLOWED_EXTENSIONS = {"csv"}


def _allowed_file(filename: str) -> bool:
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS


@api.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"})


@api.route("/model/status", methods=["GET"])
@login_required
def model_status():
    return jsonify(churn_model.status)


@api.route("/dashboard/stats", methods=["GET"])
@login_required
def dashboard_stats():
    stats = db.get_dashboard_stats(g.user_id)
    stats["model_status"] = churn_model.status
    return jsonify(stats)


@api.route("/predict", methods=["POST"])
@login_required
def predict():
    if "file" not in request.files:
        return jsonify({"error": "No file uploaded. Use form field 'file'."}), 400

    file = request.files["file"]
    if file.filename == "":
        return jsonify({"error": "No file selected."}), 400
    if not _allowed_file(file.filename):
        return jsonify({"error": "Only .csv files are supported."}), 400

    model_choice = request.form.get("model", "random_forest")

    try:
        result = run_prediction_on_csv(file, model_choice=model_choice)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:
        return jsonify({"error": f"Prediction failed: {exc}"}), 500

    saved = db.save_prediction(g.user_id, result)
    return jsonify(saved), 201


@api.route("/predictions", methods=["GET"])
@login_required
def list_predictions():
    search = request.args.get("search", "")
    items = db.get_predictions(g.user_id, search=search)
    return jsonify(items)


@api.route("/predictions/<prediction_id>", methods=["DELETE"])
@login_required
def delete_prediction(prediction_id):
    ok = db.delete_prediction(g.user_id, prediction_id)
    if not ok:
        return jsonify({"error": "Prediction not found."}), 404
    return jsonify({"deleted": prediction_id})


@api.route("/predictions/<prediction_id>/report", methods=["GET"])
@login_required
def download_report(prediction_id):
    items = db.get_predictions(g.user_id)
    record = next((r for r in items if r.get("id") == prediction_id), None)
    if not record:
        return jsonify({"error": "Prediction not found."}), 404

    lines = [
        "CLOUD AI PREDICTION DASHBOARD - PREDICTION REPORT",
        "=" * 50,
        f"Prediction ID : {record.get('id')}",
        f"Dataset File  : {record.get('filename')}",
        f"Model Used    : {record.get('model')}",
        f"Rows Processed: {record.get('rows_processed')}",
        f"Prediction    : {record.get('prediction')}",
        f"Confidence    : {record.get('confidence')}%",
        f"Created At    : {record.get('createdAt')}",
        "-" * 50,
        f"Breakdown -> Churn: {record.get('breakdown', {}).get('churn')}"
        f" | Retained: {record.get('breakdown', {}).get('retained')}",
    ]
    report_text = "\n".join(lines)

    return Response(
        report_text,
        mimetype="text/plain",
        headers={
            "Content-Disposition": f"attachment; filename=report_{prediction_id}.txt"
        },
    )
