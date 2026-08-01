"""
model.py
---------
Thin wrapper around the pickled scikit-learn model bundle produced by
ml_model/train_model.py. Exposes a small, stable interface to the rest
of the backend (predict.py / routes.py) so the storage format of the
.pkl file can change without touching calling code.
"""

import os
import pickle
import sys

# Allow importing the shared preprocess.py from ml_model/
sys.path.append(os.path.join(os.path.dirname(__file__), "..", "ml_model"))
from preprocess import preprocess_dataframe  # noqa: E402

MODEL_PATH = os.path.join(os.path.dirname(__file__), "..", "ml_model", "trained_model.pkl")


class ChurnModel:
    """Loads the trained model once and serves predictions."""

    def __init__(self, model_path: str = MODEL_PATH):
        self.model_path = model_path
        self.model = None
        self.feature_columns = []
        self.accuracy = None
        self.trained_at = None
        self.model_name = "Not loaded"
        self._load()

    def _load(self):
        if not os.path.exists(self.model_path):
            raise FileNotFoundError(
                f"Trained model not found at {self.model_path}. "
                "Run `python ml_model/train_model.py` first."
            )
        with open(self.model_path, "rb") as f:
            bundle = pickle.load(f)

        self.model = bundle["model"]
        self.feature_columns = bundle["feature_columns"]
        self.accuracy = bundle.get("accuracy")
        self.trained_at = bundle.get("trained_at")
        self.model_name = bundle.get("model_name", "RandomForestClassifier")

    @property
    def status(self):
        """Used by the dashboard's 'AI Model Status' widget."""
        return {
            "loaded": self.model is not None,
            "model_name": self.model_name,
            "accuracy": self.accuracy,
            "trained_at": self.trained_at,
            "features": self.feature_columns,
        }

    def predict_dataframe(self, df):
        """
        df: a pandas DataFrame of raw uploaded rows.
        Returns a list of dicts: [{prediction, confidence}, ...] one per row.
        """
        X = preprocess_dataframe(df)
        probabilities = self.model.predict_proba(X)
        predictions = self.model.predict(X)

        results = []
        for pred, proba in zip(predictions, probabilities):
            confidence = float(max(proba))
            label = "Churn" if int(pred) == 1 else "Retained"
            results.append({
                "prediction": label,
                "confidence": round(confidence * 100, 2),
            })
        return results


# Singleton instance imported by routes.py / predict.py
churn_model = ChurnModel()
