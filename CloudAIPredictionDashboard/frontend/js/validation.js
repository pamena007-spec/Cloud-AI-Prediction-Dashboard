/**
 * validation.js
 * --------------
 * Small, dependency-free form validation helpers shared by the
 * login and register pages. Works directly on the DOM: pass it a
 * form element and a rules object, get back true/false plus inline
 * error messages under each field.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Show/hide the inline error message for a single field.
 * Expects markup:
 *   <div class="field" id="field-email">
 *     <input id="email">
 *     <span class="field-error">...</span>
 *   </div>
 */
function setFieldError(fieldId, message) {
  const wrap = document.getElementById(`field-${fieldId}`);
  if (!wrap) return;
  const errorEl = wrap.querySelector(".field-error");
  if (message) {
    wrap.classList.add("has-error");
    if (errorEl) errorEl.textContent = message;
  } else {
    wrap.classList.remove("has-error");
    if (errorEl) errorEl.textContent = "";
  }
}

function clearAllErrors(fieldIds) {
  fieldIds.forEach((id) => setFieldError(id, ""));
}

/** Validates the Login form. Returns {valid, values} */
function validateLoginForm() {
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  clearAllErrors(["email", "password"]);
  let valid = true;

  if (!email) {
    setFieldError("email", "Enter your email address.");
    valid = false;
  } else if (!EMAIL_RE.test(email)) {
    setFieldError("email", "Enter a valid email address.");
    valid = false;
  }

  if (!password) {
    setFieldError("password", "Enter your password.");
    valid = false;
  }

  return { valid, values: { email, password } };
}

/** Validates the Register form. Returns {valid, values} */
function validateRegisterForm() {
  const name = document.getElementById("name").value.trim();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const confirmPassword = document.getElementById("confirmPassword").value;

  clearAllErrors(["name", "email", "password", "confirmPassword"]);
  let valid = true;

  if (!name || name.length < 2) {
    setFieldError("name", "Enter your full name.");
    valid = false;
  }

  if (!email) {
    setFieldError("email", "Enter your email address.");
    valid = false;
  } else if (!EMAIL_RE.test(email)) {
    setFieldError("email", "Enter a valid email address.");
    valid = false;
  }

  if (!password || password.length < 6) {
    setFieldError("password", "Password must be at least 6 characters.");
    valid = false;
  }

  if (confirmPassword !== password) {
    setFieldError("confirmPassword", "Passwords do not match.");
    valid = false;
  }

  return { valid, values: { name, email, password } };
}

/** Validates a CSV file before upload: must exist, must end in .csv, size limit. */
function validateCsvFile(file, maxSizeMb = 10) {
  if (!file) return { valid: false, message: "Choose a CSV file to upload." };
  if (!file.name.toLowerCase().endsWith(".csv")) {
    return { valid: false, message: "Only .csv files are supported." };
  }
  if (file.size > maxSizeMb * 1024 * 1024) {
    return { valid: false, message: `File must be smaller than ${maxSizeMb}MB.` };
  }
  return { valid: true, message: "" };
}

// Expose globally (plain <script> include, no bundler in this project)
window.setFieldError = setFieldError;
window.validateLoginForm = validateLoginForm;
window.validateRegisterForm = validateRegisterForm;
window.validateCsvFile = validateCsvFile;
