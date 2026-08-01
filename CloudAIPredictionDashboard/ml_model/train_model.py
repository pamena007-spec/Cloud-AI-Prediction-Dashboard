"""
train_model.py
----------------
Trains the AI prediction model used by the Cloud AI Prediction Dashboard.

Model: RandomForestClassifier (scikit-learn)
Task:  Binary classification — will a customer churn (1) or stay (0)?

Run:
    python train_model.py

Output:
    trained_model.pkl  -> a dict {"model": <fitted estimator>,
                                   "feature_columns": [...],
                                   "accuracy": float,
                                   "trained_at": iso timestamp}
"""

import pickle
from datetime import datetime, timezone

import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score

from preprocess import preprocess_dataframe, TARGET_COLUMN


def train():
    df = pd.read_csv("sample_dataset.csv")

    X = preprocess_dataframe(df)
    y = df[TARGET_COLUMN].astype(int)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    model = RandomForestClassifier(
        n_estimators=200,
        max_depth=6,
        random_state=42,
        class_weight="balanced",
    )
    model.fit(X_train, y_train)

    y_pred = model.predict(X_test)
    accuracy = accuracy_score(y_test, y_pred)
    print(f"Test accuracy: {accuracy:.4f}")

    bundle = {
        "model": model,
        "feature_columns": list(X.columns),
        "accuracy": round(float(accuracy), 4),
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "model_name": "RandomForestClassifier",
        "target": "churn",
    }

    with open("trained_model.pkl", "wb") as f:
        pickle.dump(bundle, f)

    print("Saved trained_model.pkl")


if __name__ == "__main__":
    train()
