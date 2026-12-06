import { api } from "./api.js";
import { CONFIG } from "./config.js";
import { getCurrentUser } from "./auth.js";

const listeners = new Set();
let serverCart = { items: [], appliedCouponCode: "", pricing: null };

function loadGuestCart() {
  try {
    const raw = localStorage.getItem(CONFIG.GUEST_CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveGuestCart(items) {
  localStorage.setItem(CONFIG.GUEST_CART_KEY, JSON.stringify(items));
  notify();
}

function notify() {
  listeners.forEach((fn) => fn());
}

export function subscribeCart(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function captureTableFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const table = params.get("table");
  if (table && /^[A-Za-z0-9_-]{1,16}$/.test(table)) {
    sessionStorage.setItem(CONFIG.TABLE_KEY, table.toUpperCase());
  }
  return sessionStorage.getItem(CONFIG.TABLE_KEY) || "";
}

export function getTableCode() {
  return sessionStorage.getItem(CONFIG.TABLE_KEY) || "";
}

export async function syncCart() {
  const user = await getCurrentUser();
  if (user) {
    try {
      const res = await api.get("/cart", { dedupe: false });
      serverCart = res.data;
    } catch {
      serverCart = { items: [], appliedCouponCode: "", pricing: null };
    }
  }
  notify();
}

export async function mergeGuestCartOnLogin() {
  const guest = loadGuestCart();
  if (!guest.length) return syncCart();
  for (const item of guest) {
    await api
      .post("/cart/items", {
        productId: item.product._id,
        quantity: item.quantity,
        customizations: item.customizations || []
      })
      .catch(() => {});
  }
  localStorage.removeItem(CONFIG.GUEST_CART_KEY);
  return syncCart();
}

export async function getCartItems() {
  const user = await getCurrentUser();
  return user ? serverCart.items || [] : loadGuestCart();
}

export async function getCartSummary() {
  const items = await getCartItems();
  const count = items.reduce((sum, i) => sum + (i.quantity || 1), 0);
  const subtotal = items.reduce((sum, i) => {
    const customSum = (i.customizations || []).reduce((s, c) => s + (c.additionalPrice || 0), 0);
    return sum + ((i.product?.price || 0) + customSum) * (i.quantity || 1);
  }, 0);
  return { items, count, subtotal, appliedCouponCode: serverCart.appliedCouponCode || "" };
}

export async function addToCart(product, quantity = 1, customizations = []) {
  const user = await getCurrentUser();
  if (user) {
    const res = await api.post("/cart/items", {
      productId: product._id,
      quantity,
      customizations
    });
    serverCart = res.data;
    notify();
    return serverCart;
  }

  const key = JSON.stringify(customizations.map((c) => c.name).sort());
  const next = loadGuestCart();
  const existing = next.find(
    (i) =>
      i.product._id === product._id &&
      JSON.stringify((i.customizations || []).map((c) => c.name).sort()) === key
  );
  if (existing) {
    existing.quantity = Math.min(50, existing.quantity + quantity);
  } else {
    next.push({ _id: `${product._id}-${Date.now()}`, product, quantity, customizations });
  }
  saveGuestCart(next);
  return { items: next };
}

export async function updateCartQuantity(itemId, quantity) {
  if (quantity < 1) return removeCartItem(itemId);
  const user = await getCurrentUser();
  if (user) {
    const res = await api.put(`/cart/items/${itemId}`, { quantity });
    serverCart = res.data;
    notify();
    return serverCart;
  }
  const next = loadGuestCart().map((i) => (i._id === itemId ? { ...i, quantity } : i));
  saveGuestCart(next);
  return { items: next };
}

export async function removeCartItem(itemId) {
  const user = await getCurrentUser();
  if (user) {
    const res = await api.delete(`/cart/items/${itemId}`);
    serverCart = res.data;
    notify();
    return serverCart;
  }
  const next = loadGuestCart().filter((i) => i._id !== itemId);
  saveGuestCart(next);
  return { items: next };
}

export async function clearCart() {
  const user = await getCurrentUser();
  if (user) {
    const res = await api.delete("/cart");
    serverCart = res.data;
    notify();
    return serverCart;
  }
  saveGuestCart([]);
  return { items: [] };
}
