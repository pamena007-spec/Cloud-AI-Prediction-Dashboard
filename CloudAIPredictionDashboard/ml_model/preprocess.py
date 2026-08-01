"""
preprocess.py
--------------
Shared preprocessing utilities used by both the training script
(train_model.py) and the live prediction service (backend/predict.py).

Keeping preprocessing in one shared module guarantees that a CSV row
uploaded by a user is transformed EXACTLY the same way the training
data was transformed, which avoids the classic "training/serving skew"
bug in ML systems.

Use case: Customer Churn Prediction
The model predicts whether a telecom/subscription customer is likely
to CHURN (cancel their subscription) based on their account activity.
"""

import pandas as pd
import numpy as np

# The exact feature columns the model was trained on, in order.
FEATURE_COLUMNS = [
    "tenure_months",
    "monthly_charges",
    "total_charges",
    "support_calls",
    "contract_type",
]

# Categorical columns and the fixed mapping used to encode them.
# Using a fixed dict (instead of a fitted LabelEncoder) keeps encoding
# stable even if a new CSV doesn't contain every category.
CONTRACT_TYPE_MAP = {
    "Month-to-Month": 0,
    "One Year": 1,
    "Two Year": 2,
}

TARGET_COLUMN = "churn"


def encode_contract_type(series: pd.Series) -> pd.Series:
    """Map the human-readable contract type to an integer code.
    Unknown / missing values default to Month-to-Month (0)."""
    return series.map(CONTRACT_TYPE_MAP).fillna(0).astype(int)


def clean_numeric(series: pd.Series) -> pd.Series:
    """Coerce a column to numeric, filling any bad/missing values with 0."""
    return pd.to_numeric(series, errors="coerce").fillna(0)


def preprocess_dataframe(df: pd.DataFrame) -> pd.DataFrame:
    """
    Validate & transform a raw dataframe (e.g. a user-uploaded CSV) into
    the numeric feature matrix the model expects.

    Raises a ValueError with a friendly message if required columns
    are missing, so the Flask layer can return a clean 400 response.
    """
    df = df.copy()
    df.columns = [c.strip() for c in df.columns]

    missing = [c for c in FEATURE_COLUMNS if c not in df.columns]
    if missing:
        raise ValueError(
            f"CSV is missing required column(s): {', '.join(missing)}. "
            f"Expected columns: {', '.join(FEATURE_COLUMNS)}"
        )

    out = pd.DataFrame()
    out["tenure_months"] = clean_numeric(df["tenure_months"])
    out["monthly_charges"] = clean_numeric(df["monthly_charges"])
    out["total_charges"] = clean_numeric(df["total_charges"])
    out["support_calls"] = clean_numeric(df["support_calls"])
    out["contract_type"] = encode_contract_type(df["contract_type"])

    return out[FEATURE_COLUMNS]
