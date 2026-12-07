import { CONFIG } from "./config.js";

const inFlightGetRequests = new Map();
let activeRequestCount = 0;

function updateLoadingIndicator(delta) {
  activeRequestCount = Math.max(0, activeRequestCount + delta);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("sc:api-loading", { detail: { count: activeRequestCount } }));
  }
}

async function executeFetch(path, options = {}, retries = 0) {
  const isMutation = Boolean(options.method && options.method !== "GET");
  if (isMutation) updateLoadingIndicator(1);
  const isFormData = options.body instanceof FormData;
  const headers = isFormData
    ? { ...(options.headers || {}) }
    : { "Content-Type": "application/json", ...(options.headers || {}) };

  const token = localStorage.getItem(CONFIG.TOKEN_KEY);
  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const res = await fetch(`${CONFIG.API_BASE}${path}`, {
      credentials: "include",
      ...options,
      headers
    });

    const data = await res.json().catch(() => ({
      success: false,
      message: "Invalid server response"
    }));

    if (!res.ok) {
      const err = new Error(data.message || `Request failed (${res.status})`);
      err.status = res.status;
      err.details = data.details || null;
      throw err;
    }
    return data;
  } catch (err) {
    if (err.name === "AbortError") throw err;
    const isSafeGet = (!options.method || options.method === "GET") && retries > 0;
    if (isSafeGet && (!err.status || err.status >= 500)) {
      await new Promise((r) => setTimeout(r, 450));
      return executeFetch(path, options, retries - 1);
    }
    throw err;
  } finally {
    if (isMutation) updateLoadingIndicator(-1);
  }
}

export const api = {
  get(path, { signal, dedupe = true, retries = 1 } = {}) {
    if (dedupe && !signal && inFlightGetRequests.has(path)) {
      return inFlightGetRequests.get(path);
    }
    const promise = executeFetch(path, { method: "GET", signal }, retries).finally(() => {
      inFlightGetRequests.delete(path);
    });
    if (dedupe && !signal) inFlightGetRequests.set(path, promise);
    return promise;
  },
  post(path, body, { signal } = {}) {
    return executeFetch(
      path,
      { method: "POST", body: body instanceof FormData ? body : JSON.stringify(body), signal },
      0
    );
  },
  put(path, body, { signal } = {}) {
    return executeFetch(
      path,
      { method: "PUT", body: body instanceof FormData ? body : JSON.stringify(body), signal },
      0
    );
  },
  patch(path, body, { signal } = {}) {
    return executeFetch(
      path,
      { method: "PATCH", body: body instanceof FormData ? body : JSON.stringify(body), signal },
      0
    );
  },
  delete(path, { signal } = {}) {
    return executeFetch(path, { method: "DELETE", signal }, 0);
  }
};
