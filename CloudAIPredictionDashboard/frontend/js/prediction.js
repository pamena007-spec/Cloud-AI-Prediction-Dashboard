/**
 * prediction.js
 * --------------
 * Handles everything related to datasets & predictions:
 *   - Drag-and-drop CSV upload widget (shared by upload.html & prediction.html)
 *   - Uploading the raw dataset to Firebase Cloud Storage
 *   - Calling the Flask backend (/api/predict) to run the AI model
 *   - Real-time prediction history via Firestore onSnapshot
 *   - Search, delete, and "download report" actions
 *
 * Loaded as an ES module, after firebaseConfig.js and auth.js.
 */

import { auth, db, storage, API_BASE_URL } from "../../firebase/firebaseConfig.js";
import {
  ref,
  uploadBytes,
  getDownloadURL,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";
import {
  collection,
  query,
  where,
  onSnapshot,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

/* ---------------- Authenticated fetch helper ---------------- */
async function apiFetch(path, options = {}) {
  const token = await window.CloudAI.getIdToken();
  const headers = { ...(options.headers || {}) };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res;
}

/* ---------------- Dataset upload to Firebase Storage ---------------- */
async function uploadDatasetToStorage(file) {
  const user = window.CloudAI.getCurrentUser();
  if (!user) throw new Error("You must be signed in to upload a dataset.");

  const storageRef = ref(storage, `datasets/${user.uid}/${Date.now()}_${file.name}`);
  const snapshot = await uploadBytes(storageRef, file, { contentType: "text/csv" });
  const url = await getDownloadURL(snapshot.ref);
  return { path: snapshot.ref.fullPath, url };
}

/* ---------------- Run AI prediction via backend ---------------- */
async function runPrediction(file, modelChoice) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("model", modelChoice);

  const res = await apiFetch("/predict", { method: "POST", body: formData });
  return res.json();
}

/* ---------------- Dashboard stats ---------------- */
async function fetchDashboardStats() {
  const res = await apiFetch("/dashboard/stats");
  return res.json();
}

async function fetchModelStatus() {
  const res = await apiFetch("/model/status");
  return res.json();
}

/* ---------------- Real-time prediction history (Firestore) ---------------- */
function listenPredictionsRealtime(callback) {
  const user = window.CloudAI.getCurrentUser();
  if (!user) return () => {};

  const q = query(collection(db, "predictions"), where("userId", "==", user.uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      items.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
      callback(items);
    },
    (err) => {
      // Fall back to a one-off REST fetch if Firestore rules/config aren't set up yet
      console.warn("Firestore realtime listener unavailable, falling back to REST:", err.message);
      apiFetch("/predictions").then((r) => r.json()).then(callback).catch(() => callback([]));
    }
  );
}

/* ---------------- Delete / report ---------------- */
async function deletePredictionRecord(id) {
  await apiFetch(`/predictions/${id}`, { method: "DELETE" });
}

async function downloadPredictionReport(id, filenameHint = "report") {
  const res = await apiFetch(`/predictions/${id}/report`);
  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filenameHint}_report.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

/* ---------------- Reusable dropzone widget ---------------- */
function initDropzone({ zoneId, inputId, chipId, onFileSelected }) {
  const zone = document.getElementById(zoneId);
  const input = document.getElementById(inputId);
  const chip = chipId ? document.getElementById(chipId) : null;
  if (!zone || !input) return;

  const handleFile = (file) => {
    const { valid, message } = window.validateCsvFile(file);
    if (!valid) {
      window.showToast(message, "error");
      return;
    }
    if (chip) {
      chip.innerHTML = `📄 ${file.name} <span class="cell-muted">(${(file.size / 1024).toFixed(1)} KB)</span> <button type="button" aria-label="Remove file">✕</button>`;
      chip.style.display = "inline-flex";
      chip.querySelector("button").addEventListener("click", () => {
        input.value = "";
        chip.style.display = "none";
        onFileSelected(null);
      });
    }
    onFileSelected(file);
  };

  zone.addEventListener("click", () => input.click());
  zone.addEventListener("dragover", (e) => { e.preventDefault(); zone.classList.add("dragover"); });
  zone.addEventListener("dragleave", () => zone.classList.remove("dragover"));
  zone.addEventListener("drop", (e) => {
    e.preventDefault();
    zone.classList.remove("dragover");
    if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
  });
  input.addEventListener("change", () => {
    if (input.files.length) handleFile(input.files[0]);
  });
}

window.CloudAIPrediction = {
  uploadDatasetToStorage,
  runPrediction,
  fetchDashboardStats,
  fetchModelStatus,
  listenPredictionsRealtime,
  deletePredictionRecord,
  downloadPredictionReport,
  initDropzone,
};
