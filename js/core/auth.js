import { api } from "./api.js";
import { CONFIG } from "./config.js";

let cachedUser = undefined;

export async function getCurrentUser(forceRefresh = false) {
  if (cachedUser !== undefined && !forceRefresh) return cachedUser;
  try {
    const res = await api.get("/auth/me", { dedupe: true, retries: 0 });
    cachedUser = res.data.user;
    return cachedUser;
  } catch {
    cachedUser = null;
    return null;
  }
}

export function setCurrentUser(user, token = null) {
  cachedUser = user;
  if (token) localStorage.setItem(CONFIG.TOKEN_KEY, token);
}

export async function logoutUser(redirectTo = "/login") {
  await api.post("/auth/logout", {}).catch(() => {});
  localStorage.removeItem(CONFIG.TOKEN_KEY);
  cachedUser = null;
  if (redirectTo) window.location.href = redirectTo;
}

export async function requireAuth() {
  const user = await getCurrentUser(true);
  if (!user) {
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/login?redirect=${next}`;
    return null;
  }
  return user;
}

export async function requireStaff() {
  const user = await getCurrentUser(true);
  if (!user || !["staff", "manager", "admin", "super_admin"].includes(user.role)) {
    window.location.href = "/admin";
    return null;
  }
  return user;
}
