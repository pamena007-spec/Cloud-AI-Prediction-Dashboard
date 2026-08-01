"""
generate_sample_data.py
------------------------
One-off script that generates ml_model/sample_dataset.csv — a synthetic
but realistic "customer churn" dataset used to train the demo model and
to give users something to upload on the Prediction page.

Run once:  python generate_sample_data.py
"""

import numpy as np
import pandas as pd

np.random.seed(42)
N = 400

contract_types = np.random.choice(
    ["Month-to-Month", "One Year", "Two Year"], size=N, p=[0.55, 0.25, 0.20]
)
tenure_months = np.random.randint(1, 72, size=N)
monthly_charges = np.round(np.random.uniform(19.99, 120.0, size=N), 2)
total_charges = np.round(monthly_charges * tenure_months * np.random.uniform(0.9, 1.05, size=N), 2)
support_calls = np.random.poisson(1.5, size=N)

# Churn probability rises with monthly charges & support calls,
# and falls with tenure and longer contracts.
contract_bonus = np.where(contract_types == "Two Year", -1.2,
                    np.where(contract_types == "One Year", -0.6, 0.4))
score = (
    0.03 * monthly_charges
    + 0.4 * support_calls
    - 0.05 * tenure_months
    + contract_bonus
    + np.random.normal(0, 1.2, size=N)
)
churn_prob = 1 / (1 + np.exp(-((score - score.mean()) / score.std())))
churn = (churn_prob > 0.5).astype(int)

df = pd.DataFrame({
    "tenure_months": tenure_months,
    "monthly_charges": monthly_charges,
    "total_charges": total_charges,
    "support_calls": support_calls,
    "contract_type": contract_types,
    "churn": churn,
})

df.to_csv("sample_dataset.csv", index=False)
print(f"sample_dataset.csv written with {len(df)} rows. Churn rate: {df['churn'].mean():.2%}")
