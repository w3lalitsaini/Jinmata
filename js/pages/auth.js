import { api } from "../core/api.js";
import { setCurrentUser } from "../core/auth.js";
import { mergeGuestCartOnLogin } from "../core/cart.js";
import { initEdNavbar } from "../components/ed-navbar.js";
import { initEdFooter } from "../components/ed-footer.js";
import { showToast } from "../components/toast.js";

function setupPasswordToggles() {
  document.querySelectorAll(".js-toggle-pass").forEach((btn) => {
    btn.onclick = () => {
      const input = document.getElementById(btn.dataset.target);
      if (!input) return;
      const isPass = input.type === "password";
      input.type = isPass ? "text" : "password";
      btn.textContent = isPass ? "Hide" : "Show";
    };
  });
}

function setupOtpBoxes(formEl, mode) {
  const params = new URLSearchParams(window.location.search);
  const emailInput = document.getElementById("otp-email-input");
  const preEmail = params.get("email") || sessionStorage.getItem("sc_pending_email") || "";
  if (emailInput && preEmail) emailInput.value = preEmail;

  const digits = Array.from(formEl.querySelectorAll(".js-otp-digit"));
  digits[0]?.focus();

  digits.forEach((input, idx) => {
    input.addEventListener("input", (e) => {
      const val = e.target.value.replace(/\D/g, "");
      e.target.value = val.slice(0, 1);
      if (val && idx < digits.length - 1) {
        digits[idx + 1].focus();
      }
    });

    input.addEventListener("keydown", (e) => {
      if (e.key === "Backspace" && !input.value && idx > 0) {
        digits[idx - 1].focus();
      }
    });

    input.addEventListener("paste", (e) => {
      e.preventDefault();
      const pasted = (e.clipboardData.getData("text") || "").replace(/\D/g, "").slice(0, 6);
      pasted.split("").forEach((ch, i) => {
        if (digits[i]) digits[i].value = ch;
      });
      digits[Math.min(pasted.length, digits.length - 1)]?.focus();
    });
  });

  // 60s Resend cooldown timer (UX only; backend enforces authoritative cooldown)
  const timerEl = document.getElementById("otp-timer");
  const resendBtn = document.getElementById("resend-otp-btn");
  let seconds = 60;
  let interval = null;

  function startCountdown() {
    clearInterval(interval);
    seconds = 60;
    resendBtn.disabled = true;
    timerEl.textContent = `Resend available in ${seconds}s`;
    interval = setInterval(() => {
      seconds -= 1;
      if (seconds <= 0) {
        clearInterval(interval);
        timerEl.textContent = "Didn't receive the code?";
        resendBtn.disabled = false;
      } else {
        timerEl.textContent = `Resend available in ${seconds}s`;
      }
    }, 1000);
  }
  startCountdown();

  resendBtn.onclick = async () => {
    const email = emailInput.value.trim();
    if (!email) return showToast("Please enter your email", "error");
    resendBtn.disabled = true;
    try {
      const endpoint = mode === "email_verification" ? "/auth/resend-email-otp" : "/auth/forgot-password";
      const res = await api.post(endpoint, { email });
      showToast(res.message);
      startCountdown();
    } catch (err) {
      showToast(err.message, "error");
      resendBtn.disabled = false;
    }
  };

  formEl.onsubmit = async (e) => {
    e.preventDefault();
    const otp = digits.map((d) => d.value).join("");
    const feedback = document.getElementById("otp-feedback");
    const verifyBtn = document.getElementById("otp-verify-btn");
    if (!/^\d{6}$/.test(otp)) {
      feedback.style.color = "var(--danger)";
      feedback.textContent = "Please enter all 6 digits.";
      return;
    }

    verifyBtn.disabled = true;
    feedback.textContent = "Verifying...";

    try {
      if (mode === "email_verification") {
        const res = await api.post("/auth/verify-email-otp", { email: emailInput.value.trim(), otp });
        setCurrentUser(res.data.user, res.data.token);
        await mergeGuestCartOnLogin();
        sessionStorage.removeItem("sc_pending_email");
        showToast("Email verified! Welcome to Shayam Cafe.");
        window.location.href = "/account";
      } else {
        const res = await api.post("/auth/verify-reset-otp", { email: emailInput.value.trim(), otp });
        sessionStorage.setItem("sc_reset_session", res.data.resetSessionToken);
        showToast("OTP verified! Set your new password.");
        window.location.href = "/reset-password";
      }
    } catch (err) {
      feedback.style.color = "var(--danger)";
      feedback.textContent = err.message;
      showToast(err.message, "error");
    } finally {
      verifyBtn.disabled = false;
    }
  };
}

async function initAuthPage() {
  await initEdNavbar(window.location.pathname);
  initEdFooter();
  setupPasswordToggles();

  const params = new URLSearchParams(window.location.search);
  const redirectTarget = params.get("redirect") || "/account";

  const loginForm = document.getElementById("login-form");
  if (loginForm) {
    loginForm.onsubmit = async (e) => {
      e.preventDefault();
      const btn = loginForm.querySelector('button[type="submit"]');
      const origText = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Signing in...";
      try {
        const res = await api.post("/auth/login", {
          email: loginForm.email.value,
          password: loginForm.password.value
        });
        setCurrentUser(res.data.user, res.data.token);
        await mergeGuestCartOnLogin();
        showToast("Signed in successfully!");
        window.location.href = redirectTarget;
      } catch (err) {
        if (err.status === 403 && (err.data?.requiresVerification || err.message.toLowerCase().includes("verify"))) {
          sessionStorage.setItem("sc_pending_email", loginForm.email.value);
          showToast(err.message || "Please verify your email OTP first.", err.message.toLowerCase().includes("could not send") ? "error" : "info");
          window.location.href = `/verify-otp?email=${encodeURIComponent(loginForm.email.value)}`;
          return;
        }
        showToast(err.message, "error");
      } finally {
        btn.disabled = false;
        btn.textContent = origText;
      }
    };
  }

  const registerForm = document.getElementById("register-form");
  if (registerForm) {
    registerForm.onsubmit = async (e) => {
      e.preventDefault();
      const btn = document.getElementById("rg-submit");
      if (registerForm.password.value !== registerForm.confirmPassword.value) {
        return showToast("Passwords do not match", "error");
      }
      btn.disabled = true;
      btn.textContent = "Sending OTP...";
      try {
        const res = await api.post("/auth/register", {
          name: registerForm.name.value,
          phone: registerForm.phone.value,
          email: registerForm.email.value,
          password: registerForm.password.value,
          confirmPassword: registerForm.confirmPassword.value,
          acceptTerms: registerForm.acceptTerms.checked
        });
        sessionStorage.setItem("sc_pending_email", res.data.email);
        showToast("OTP sent to your email!");
        window.location.href = `/verify-otp?email=${encodeURIComponent(res.data.email)}`;
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        btn.disabled = false;
        btn.textContent = "Register & Send OTP →";
      }
    };
  }

  const verifyEmailForm = document.getElementById("verify-email-otp-form");
  if (verifyEmailForm) setupOtpBoxes(verifyEmailForm, "email_verification");

  const verifyResetForm = document.getElementById("verify-reset-otp-form");
  if (verifyResetForm) setupOtpBoxes(verifyResetForm, "password_reset");

  const forgotForm = document.getElementById("forgot-form");
  if (forgotForm) {
    forgotForm.onsubmit = async (e) => {
      e.preventDefault();
      const btn = forgotForm.querySelector('button[type="submit"]');
      const origText = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Sending Reset OTP...";
      try {
        const email = forgotForm.email.value.trim();
        const res = await api.post("/auth/forgot-password", { email });
        sessionStorage.setItem("sc_pending_email", email);
        showToast(res.message);
        window.location.href = `/verify-reset-otp?email=${encodeURIComponent(email)}`;
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        btn.disabled = false;
        btn.textContent = origText;
      }
    };
  }

  const resetForm = document.getElementById("reset-form");
  if (resetForm) {
    resetForm.onsubmit = async (e) => {
      e.preventDefault();
      if (resetForm.password.value !== resetForm.confirmPassword.value) {
        return showToast("Passwords do not match", "error");
      }
      const resetSessionToken = sessionStorage.getItem("sc_reset_session") || params.get("token");
      if (!resetSessionToken) {
        showToast("Reset session expired. Please request a new OTP.", "error");
        window.location.href = "/forgot-password";
        return;
      }
      const btn = resetForm.querySelector('button[type="submit"]');
      const origText = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Updating Password...";
      try {
        await api.post("/auth/reset-password", {
          resetSessionToken,
          password: resetForm.password.value
        });
        sessionStorage.removeItem("sc_reset_session");
        sessionStorage.removeItem("sc_pending_email");
        showToast("Password updated! Please sign in.");
        window.location.href = "/login";
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        btn.disabled = false;
        btn.textContent = origText;
      }
    };
  }
}

initAuthPage();
