import { api } from "../core/api.js";
import { CONFIG } from "../core/config.js";
import { showToast } from "../components/toast.js";

let socket = null;
let audioCtx = null;
let swRegistration = null;
let lastSyncTime = null;
const seenEventIds = new Set();

let currentPrefs = {
  emailEnabled: true,
  browserEnabled: true,
  soundEnabled: true,
  soundVolume: 0.7
};

export function setNotificationPrefs(prefs = {}) {
  currentPrefs = { ...currentPrefs, ...prefs };
}

export function getNotificationPrefs() {
  return currentPrefs;
}

function unlockAudio() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
  } catch {
    // Unsupported browser
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", unlockAudio, { once: true });
  window.addEventListener("keydown", unlockAudio, { once: true });
}

export function playOrderAlertSound(volumeOverride = null) {
  if (!currentPrefs.soundEnabled && volumeOverride === null) return;
  try {
    unlockAudio();
    if (!audioCtx) return;
    const vol = Math.max(0, Math.min(1, volumeOverride ?? currentPrefs.soundVolume ?? 0.7));
    if (vol <= 0) return;

    const now = audioCtx.currentTime;
    const freqs = [880, 1174.66];
    freqs.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      gain.gain.setValueAtTime(0.001, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(vol * 0.35, now + i * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.28);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.3);
    });
  } catch {
    // Browser autoplay restriction until interaction
  }
}

export async function registerAdminServiceWorker() {
  if (!("serviceWorker" in navigator)) return null;
  try {
    swRegistration = await navigator.serviceWorker.register("/admin-sw.js");
    return swRegistration;
  } catch {
    return null;
  }
}

export async function showDesktopOrderNotification(order) {
  if (!currentPrefs.browserEnabled) return false;
  if (!("Notification" in window) || Notification.permission !== "granted") return false;

  const title = `New Order ${order.orderNumber}`;
  const body = `${order.customerDetails?.name || "Customer"} — ₹${order.pricing?.grandTotal ?? 0}`;
  const targetUrl = `/admin/orders?order=${encodeURIComponent(order.orderNumber)}`;

  try {
    if (swRegistration?.showNotification) {
      await swRegistration.showNotification(title, {
        body,
        icon: "/favicon.svg",
        tag: `order-${order._id}`,
        data: { url: targetUrl }
      });
      return true;
    }
    const n = new Notification(title, {
      body,
      icon: "/favicon.svg",
      tag: `order-${order._id}`
    });
    n.onclick = () => {
      window.focus();
      window.location.href = targetUrl;
    };
    return true;
  } catch {
    return false;
  }
}

export async function initAdminRealtime({ onUpdateBadge, onNewOrder } = {}) {
  await registerAdminServiceWorker();

  try {
    const initRes = await api.get("/admin/notifications");
    if (initRes.data?.settings) setNotificationPrefs(initRes.data.settings);
    (initRes.data?.notifications || []).forEach((n) => {
      if (n.eventId) seenEventIds.add(n.eventId);
    });
    lastSyncTime = new Date().toISOString();
    onUpdateBadge?.(initRes.data?.unreadCount || 0, initRes.data?.notifications || []);
  } catch {
    // Non-fatal
  }

  if (socket) return socket;

  try {
    const { io } = await import("https://cdn.socket.io/4.8.1/socket.io.esm.min.js");
    const token = localStorage.getItem(CONFIG.TOKEN_KEY) || "";
    socket = io(CONFIG.SOCKET_URL, {
      auth: { token },
      withCredentials: true,
      reconnection: true,
      reconnectionDelay: 2000,
      reconnectionAttempts: Infinity
    });

    socket.on("connect", async () => {
      if (lastSyncTime) {
        try {
          const syncRes = await api.get(`/admin/notifications?since=${encodeURIComponent(lastSyncTime)}`);
          const missed = (syncRes.data?.notifications || []).filter((n) => !n.eventId || !seenEventIds.has(n.eventId));
          missed.forEach((n) => {
            if (n.eventId) seenEventIds.add(n.eventId);
          });
          if (missed.length) {
            showToast(`${missed.length} missed notification(s) synced`, "info");
          }
          onUpdateBadge?.(syncRes.data?.unreadCount || 0);
        } catch {
          // Ignore sync error
        }
      }
      lastSyncTime = new Date().toISOString();
    });

    socket.on("order:new", (payload) => {
      if (!payload || (payload.eventId && seenEventIds.has(payload.eventId))) return;
      if (payload.eventId) seenEventIds.add(payload.eventId);
      lastSyncTime = new Date().toISOString();

      const { order, notification } = payload;
      showToast(`New Order ${order.orderNumber} — ₹${order.pricing?.grandTotal ?? 0} (${order.customerDetails?.name || "Customer"})`, "success", 6000);
      playOrderAlertSound();
      showDesktopOrderNotification(order);

      window.dispatchEvent(new CustomEvent("sc:new-order", { detail: payload }));
      onNewOrder?.(payload, notification);
    });

    socket.on("connect_error", () => {
      // Auto-reconnection handles transient failures silently
    });
  } catch {
    // Socket CDN unavailable; polling/manual refresh fallback remains functional
  }

  return socket;
}

export function disconnectAdminRealtime() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
