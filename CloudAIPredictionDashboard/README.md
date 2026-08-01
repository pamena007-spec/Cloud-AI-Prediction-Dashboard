# Cloud AI Prediction Dashboard

A full-stack, cloud-native AI prediction dashboard built for a Cloud Computing mini project.
Users sign in, upload a CSV dataset, run it through a scikit-learn machine learning model
served by a Flask API, and see every result stored (and searchable) in Firebase Firestore —
with charts, live updates, and downloadable reports.

**Use case:** the shipped model predicts **customer churn** (will a subscriber cancel or stay)
from account features like tenure, monthly charges, and support calls. The pipeline is generic
enough to be repointed at a different CSV + target column if you want to reuse it for another
dataset — see [Swapping in your own model](#swapping-in-your-own-model).

---

## 1. Tech Stack

| Layer            | Technology                                   |
|-------------------|-----------------------------------------------|
| Frontend          | HTML5, CSS3, vanilla JavaScript (ES modules)  |
| Backend API       | Python 3 + Flask                              |
| Machine Learning  | scikit-learn (RandomForestClassifier)         |
| Cloud Database    | Firebase Firestore                            |
| Authentication    | Firebase Authentication (Email/Password)      |
| Cloud Storage     | Firebase Storage                              |
| Charts            | Chart.js                                      |

---

## 2. Project Structure

```
CloudAIPredictionDashboard/
├── frontend/         # Static site: HTML pages, css/, js/
├── backend/          # Flask API: app.py, routes.py, auth.py, database.py, predict.py, model.py
├── ml_model/         # Training script, preprocessing, sample dataset, trained_model.pkl
├── firebase/         # firebaseConfig.js, firestore.rules, storage.rules
├── assets/           # images/, icons/, datasets/
├── screenshots/       # Put your own screenshots here for submission
└── README.md
```

---

## 3. Prerequisites

- Python 3.10+
- A free [Firebase](https://console.firebase.google.com) project
- VS Code (recommended) with the "Live Server" extension, or any static file server

---

## 4. Firebase Setup

1. Go to the [Firebase Console](https://console.firebase.google.com) → **Add project**.
2. **Authentication** → *Sign-in method* → enable **Email/Password**.
3. **Firestore Database** → *Create database* → start in production mode (rules are provided below).
4. **Storage** → *Get started* (default bucket is fine).
5. **Project settings → General → Your apps** → click the **Web (`</>`)** icon to register a web
   app and copy the generated config object.
6. Paste those values into `firebase/firebaseConfig.js`:

   ```js
   const firebaseConfig = {
     apiKey: "...",
     authDomain: "...",
     projectId: "...",
     storageBucket: "...",
     messagingSenderId: "...",
     appId: "...",
   };
   ```

7. Deploy the security rules (or paste them into the console's Rules tab):
   - `firebase/firestore.rules` → Firestore → Rules tab
   - `firebase/storage.rules` → Storage → Rules tab

8. **Backend admin access (optional but recommended):** Project settings → Service accounts →
   *Generate new private key*. Save the downloaded JSON as `backend/serviceAccountKey.json`
   (already excluded via `.gitignore` — never commit this file).

> **Demo mode:** if you skip step 8, the backend automatically falls back to an in-memory
> data store so the app still runs end-to-end for local testing/grading — you'll see a
> `DEMO MODE` message printed in the Flask console. Firestore/Storage-backed frontend calls
> for auth, storage uploads, and real-time history reads still need real Firebase config
> from steps 1–7 to work.

---

## 5. Backend Setup (Flask API)

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

The API starts on **http://localhost:5000**. Verify it's alive:

```bash
curl http://localhost:5000/api/health
# {"status": "ok"}
```

If you changed the Flask port or are deploying the backend elsewhere, update
`API_BASE_URL` in `firebase/firebaseConfig.js` to match.

---

## 6. Train the ML Model

A trained model (`ml_model/trained_model.pkl`) is already included, trained on the bundled
`sample_dataset.csv`. To regenerate the dataset and retrain from scratch:

```bash
cd ml_model
python generate_sample_data.py   # writes sample_dataset.csv
python train_model.py            # writes trained_model.pkl
```

`train_model.py` prints the held-out test accuracy, which is also what the dashboard's
"Model Accuracy" widget reads from.

---

## 7. Run the Frontend

The frontend is plain static HTML/CSS/JS — no build step required.

**Option A — VS Code Live Server**
Right-click `frontend/index.html` → *Open with Live Server*.

**Option B — Python's built-in server**
```bash
cd frontend
python -m http.server 5500
```
Then open `http://localhost:5500`.

> Serve the frontend over HTTP (not by double-clicking the file), since ES module imports
> (`type="module"`) and `fetch()` calls need a proper origin to work correctly.

Make sure the Flask backend (step 5) is running at the same time — the frontend calls it
for predictions, dashboard stats, history, and reports.

---

## 8. Using the Dashboard

1. Open `index.html` → **Get Started** → create an account (Firebase Authentication).
2. **Upload Dataset** — drag a CSV into the dropzone to store it in Firebase Cloud Storage.
   A ready-made sample is at `ml_model/sample_dataset.csv`.
3. **AI Prediction** — upload a CSV, pick the model, click **Predict Output**. The result
   (label + confidence) is shown immediately and saved to Firestore under `predictions/{id}`.
4. **Prediction History** — every prediction appears here in real time (via a Firestore
   `onSnapshot` listener), with search, delete, and a plain-text report download.
5. **Dashboard** — widgets and Chart.js graphs summarize your totals, model accuracy,
   storage usage, and recent activity.

Expected CSV columns for prediction: `tenure_months, monthly_charges, total_charges, support_calls, contract_type`.

---

## 9. Firestore Data Model

```
users/{userId}
  name, email, role

predictions/{predictionId}
  filename, prediction, confidence, model, rows_processed, breakdown, createdAt, userId
```

---

## 10. Swapping in your own model

The ML pipeline is intentionally split so you can retarget it:

1. Replace `ml_model/sample_dataset.csv` with your own labeled data.
2. Edit `ml_model/preprocess.py` — update `FEATURE_COLUMNS`, `TARGET_COLUMN`, and any
   categorical encodings for your dataset.
3. Re-run `python train_model.py` to produce a new `trained_model.pkl`.
4. Adjust the label text in `backend/model.py` (`predict_dataframe`) if your classes
   aren't "Churn / Retained".

No other backend or frontend code needs to change — `predict.py`, `routes.py`, and the
UI all work off the generic `{prediction, confidence}` shape.

---

## 11. Deployment Notes

- **Backend:** any Python host works (Render, Railway, a VM, Cloud Run). Run with
  `gunicorn app:app` in production instead of `python app.py`.
- **Frontend:** deploy the static `frontend/` folder to Firebase Hosting, Netlify, or Vercel.
- Remember to update `API_BASE_URL` in `firebase/firebaseConfig.js` to your deployed
  backend's URL, and add your production frontend domain to Firebase Auth's
  *Authorized domains* list.

---

## 12. Troubleshooting

| Symptom | Fix |
|---|---|
| "Firebase isn't configured" toast on login | Fill in real values in `firebase/firebaseConfig.js` |
| CORS error in browser console | Confirm Flask is running on port 5000, or update `API_BASE_URL` |
| `Trained model not found` error | Run `python ml_model/train_model.py` |
| Predictions don't appear in history | Check Firestore rules are deployed and the backend has `serviceAccountKey.json` |
| CSV upload rejected | Confirm the file has the 5 required columns and is under 10MB |

---

Built as a Cloud Computing mini project demonstrating authentication, cloud storage,
a cloud database, and a served machine learning model working together end to end.
