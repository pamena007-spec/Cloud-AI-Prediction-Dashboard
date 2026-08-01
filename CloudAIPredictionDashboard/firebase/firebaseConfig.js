/**
 * firebaseConfig.js
 * ------------------
 * Initializes the Firebase client SDK (Auth, Firestore, Storage) used
 * throughout the frontend. Loaded as a plain <script type="module">
 * before auth.js / prediction.js / app.js on every page.
 *
 * SETUP:
 * 1. Go to https://console.firebase.google.com -> create a project
 * 2. Add a Web App to the project (</> icon) to get your config values
 * 3. Replace the placeholder values below with your real project config
 * 4. Enable Authentication -> Email/Password sign-in method
 * 5. Create a Firestore Database (production or test mode)
 * 6. Enable Storage
 */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

// TODO: replace with your project's config (Project Settings > General > Your apps)
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID",
};

const firebaseApp = initializeApp(firebaseConfig);

export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
export const storage = getStorage(firebaseApp);

// Base URL of the Flask backend API (change for production deployment)
export const API_BASE_URL = "http://localhost:5000/api";
