/**
 * auth.js
 * --------
 * Handles all Firebase Authentication flows:
 *   - Register (creates Firebase Auth user + users/{uid} Firestore doc)
 *   - Login
 *   - Logout
 *   - Route guarding (redirect signed-out users away from protected pages,
 *     redirect signed-in users away from login/register)
 *
 * Loaded as an ES module (type="module") on every page, right after
 * firebaseConfig.js. Other plain scripts (prediction.js, charts.js) read
 * the current user via window.CloudAI.getCurrentUser() / getIdToken().
 */

import { auth, db } from "../../firebase/firebaseConfig.js";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  doc,
  setDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const PUBLIC_PAGES = ["login.html", "register.html", "index.html", ""];

function currentPage() {
  return window.location.pathname.split("/").pop();
}

/* ---------------- Route guarding + shared auth state ---------------- */
let currentUser = null;

onAuthStateChanged(auth, (user) => {
  currentUser = user;
  const page = currentPage();

  if (!user && !PUBLIC_PAGES.includes(page)) {
    // Not signed in but on a protected page -> send to login
    window.location.href = "login.html";
    return;
  }
  if (user && (page === "login.html" || page === "register.html")) {
    // Already signed in -> skip straight to the dashboard
    window.location.href = "dashboard.html";
    return;
  }

  // Populate the user chip in the sidebar, if present on this page
  const nameEl = document.querySelector("[data-user-name]");
  const emailEl = document.querySelector("[data-user-email]");
  const avatarEl = document.querySelector("[data-user-avatar]");
  if (user) {
    const displayName = user.displayName || user.email.split("@")[0];
    if (nameEl) nameEl.textContent = displayName;
    if (emailEl) emailEl.textContent = user.email;
    if (avatarEl) avatarEl.textContent = displayName.slice(0, 2).toUpperCase();
  }

  window.hidePageLoader && window.hidePageLoader();
  document.dispatchEvent(new CustomEvent("cloudai:auth-ready", { detail: { user } }));
});

/* ---------------- Register ---------------- */
async function registerUser({ name, email, password }) {
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(credential.user, { displayName: name });

  // Create the users/{uid} profile document described in the project spec
  await setDoc(doc(db, "users", credential.user.uid), {
    name,
    email,
    role: "user",
    createdAt: serverTimestamp(),
  });

  return credential.user;
}

/* ---------------- Login ---------------- */
async function loginUser({ email, password }) {
  const credential = await signInWithEmailAndPassword(auth, email, password);
  return credential.user;
}

/* ---------------- Logout ---------------- */
async function logoutUser() {
  await signOut(auth);
  window.location.href = "login.html";
}

/* ---------------- Wire up forms if present on this page ---------------- */
document.addEventListener("DOMContentLoaded", () => {
  const loginForm = document.getElementById("login-form");
  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const { valid, values } = window.validateLoginForm();
      if (!valid) return;

      const submitBtn = loginForm.querySelector("button[type=submit]");
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span class="spinner"></span> Signing in…';

      try {
        await loginUser(values);
        window.showToast("Welcome back!", "success");
      } catch (err) {
        window.showToast(friendlyAuthError(err), "error");
        submitBtn.disabled = false;
        submitBtn.textContent = "Sign In";
      }
    });
  }

  const registerForm = document.getElementById("register-form");
  if (registerForm) {
    registerForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const { valid, values } = window.validateRegisterForm();
      if (!valid) return;

      const submitBtn = registerForm.querySelector("button[type=submit]");
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span class="spinner"></span> Creating account…';

      try {
        await registerUser(values);
        window.showToast("Account created — welcome to Cloud AI!", "success");
      } catch (err) {
        window.showToast(friendlyAuthError(err), "error");
        submitBtn.disabled = false;
        submitBtn.textContent = "Create Account";
      }
    });
  }

  document.querySelectorAll("[data-action='logout']").forEach((btn) => {
    btn.addEventListener("click", logoutUser);
  });
});

function friendlyAuthError(err) {
  const code = err && err.code ? err.code : "";
  const map = {
    "auth/user-not-found": "No account found with that email.",
    "auth/wrong-password": "Incorrect password. Please try again.",
    "auth/invalid-credential": "Incorrect email or password.",
    "auth/email-already-in-use": "An account with that email already exists.",
    "auth/weak-password": "Password must be at least 6 characters.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/network-request-failed": "Network error — check your connection.",
    "auth/configuration-not-found": "Firebase isn't configured yet — see firebase/firebaseConfig.js.",
  };
  return map[code] || err.message || "Something went wrong. Please try again.";
}

/* ---------------- Public helpers for other scripts ---------------- */
window.CloudAI = window.CloudAI || {};
window.CloudAI.getCurrentUser = () => currentUser || auth.currentUser;
window.CloudAI.getIdToken = () => {
  const user = auth.currentUser;
  return user ? user.getIdToken() : Promise.resolve(null);
};
window.CloudAI.logout = logoutUser;
