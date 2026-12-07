import { api } from "../core/api.js";
import { setCurrentUser } from "../core/auth.js";
import { mergeGuestCartOnLogin } from "../core/cart.js";
import { initEdNavbar } from "../components/ed-navbar.js";
import { initEdFooter } from "../components/ed-footer.js";
import { showToast } from "../components/toast.js";

async function initAuthPage() {
  await initEdNavbar(window.location.pathname);
  initEdFooter();

  const params = new URLSearchParams(window.location.search);
  const redirectTarget = params.get("redirect") || "/account";

  const loginForm = document.getElementById("login-form");
  if (loginForm) {
    loginForm.onsubmit = async (e) => {
      e.preventDefault();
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
        showToast(err.message, "error");
      }
    };
  }

  const registerForm = document.getElementById("register-form");
  if (registerForm) {
    registerForm.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const res = await api.post("/auth/register", {
          name: registerForm.name.value,
          phone: registerForm.phone.value,
          email: registerForm.email.value,
          password: registerForm.password.value
        });
        setCurrentUser(res.data.user, res.data.token);
        await mergeGuestCartOnLogin();
        showToast("Account created!");
        window.location.href = "/account";
      } catch (err) {
        showToast(err.message, "error");
      }
    };
  }

  const forgotForm = document.getElementById("forgot-form");
  if (forgotForm) {
    forgotForm.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const res = await api.post("/auth/forgot-password", { email: forgotForm.email.value });
        showToast(res.message);
      } catch (err) {
        showToast(err.message, "error");
      }
    };
  }

  const resetForm = document.getElementById("reset-form");
  if (resetForm) {
    const token = params.get("token");
    if (token) resetForm.token.value = token;
    resetForm.onsubmit = async (e) => {
      e.preventDefault();
      try {
        await api.post("/auth/reset-password", {
          token: resetForm.token.value,
          password: resetForm.password.value
        });
        showToast("Password updated!");
        window.location.href = "/login";
      } catch (err) {
        showToast(err.message, "error");
      }
    };
  }
}

initAuthPage();
