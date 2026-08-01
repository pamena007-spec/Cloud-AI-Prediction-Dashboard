/**
 * app.js
 * -------
 * Shared UI behavior used on every dashboard page: toast notifications,
 * the mobile sidebar toggle, and the dark-mode switch. Loaded on every
 * page AFTER auth.js.
 */

/* ---------------- Toast notifications ---------------- */
function ensureToastContainer() {
  let el = document.getElementById("toast-container");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast-container";
    document.body.appendChild(el);
  }
  return el;
}

/**
 * showToast("Prediction saved", "success")
 * type: "success" | "error" | "info"
 */
function showToast(message, type = "info", duration = 3500) {
  const container = ensureToastContainer();
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), duration);
}
window.showToast = showToast;

/* ---------------- Page loader ---------------- */
function hidePageLoader() {
  const loader = document.getElementById("page-loader");
  if (loader) {
    loader.style.opacity = "0";
    setTimeout(() => loader.remove(), 200);
  }
}
window.hidePageLoader = hidePageLoader;

/* ---------------- Mobile sidebar ---------------- */
function initSidebarToggle() {
  const menuBtn = document.querySelector(".mobile-menu-btn");
  const sidebar = document.querySelector(".sidebar");
  const backdrop = document.querySelector(".sidebar-backdrop");
  if (!menuBtn || !sidebar || !backdrop) return;

  const open = () => { sidebar.classList.add("open"); backdrop.classList.add("show"); };
  const close = () => { sidebar.classList.remove("open"); backdrop.classList.remove("show"); };

  menuBtn.addEventListener("click", open);
  backdrop.addEventListener("click", close);
}

/* ---------------- Dark mode ---------------- */
function initThemeToggle() {
  const toggle = document.querySelector(".theme-toggle");
  const saved = localStorage.getItem("cloudai-theme");
  if (saved === "dark") document.body.classList.add("dark-mode");

  if (!toggle) return;
  toggle.addEventListener("click", () => {
    document.body.classList.toggle("dark-mode");
    localStorage.setItem(
      "cloudai-theme",
      document.body.classList.contains("dark-mode") ? "dark" : "light"
    );
  });
}

/* ---------------- Sidebar active link highlighting ---------------- */
function highlightActiveNav() {
  const current = window.location.pathname.split("/").pop() || "dashboard.html";
  document.querySelectorAll(".sidebar .nav-item[data-page]").forEach((item) => {
    if (item.dataset.page === current) item.classList.add("active");
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initSidebarToggle();
  initThemeToggle();
  highlightActiveNav();
});
