"""
predict.py
-----------
Prediction service layer. Sits between routes.py (HTTP layer) and
model.py (ML layer). Handles CSV parsing, running predictions on every
row, and summarizing the results for the API response + Firestore
history record.
"""

import io
import pandas as pd

from model import churn_model


def run_prediction_on_csv(file_storage, model_choice: str = "random_forest"):
    """
    file_storage: a werkzeug FileStorage object from Flask's request.files
    model_choice: which model the user selected on the UI (for now the
                   dashboard ships one production model, but the field
                   is kept so more models can be added later).

    Returns a summary dict ready to be:
      1) sent back to the frontend as JSON, and
      2) written into Firestore under predictions/{id}
    """
    raw_bytes = file_storage.read()
    try:
        df = pd.read_csv(io.BytesIO(raw_bytes))
    except Exception as exc:
        raise ValueError(f"Could not read CSV file: {exc}")

    if df.empty:
        raise ValueError("Uploaded CSV has no rows.")

    row_results = churn_model.predict_dataframe(df)

    churn_count = sum(1 for r in row_results if r["prediction"] == "Churn")
    retained_count = len(row_results) - churn_count
    avg_confidence = round(
        sum(r["confidence"] for r in row_results) / len(row_results), 2
    )

    # Overall headline prediction = majority class across the uploaded rows
    overall_prediction = "Churn" if churn_count >= retained_count else "Retained"

    return {
        "filename": file_storage.filename,
        "model": model_choice,
        "rows_processed": len(row_results),
        "prediction": overall_prediction,
        "confidence": avg_confidence,
        "breakdown": {
            "churn": churn_count,
            "retained": retained_count,
        },
        "row_results": row_results[:50],  # cap payload size for very large files
    }
