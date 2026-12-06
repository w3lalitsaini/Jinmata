const GUEST_CART_KEY = "sc_guest_cart";

export const store = {
  user: null,
  settings: null,
  categories: [],
  products: [],
  guestCart: loadGuestCart(),
  serverCart: { items: [], appliedCouponCode: "", pricing: null },
  listeners: []
};

function loadGuestCart() {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGuestCart(items) {
  store.guestCart = items;
  localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
  notify();
}

export function subscribe(fn) {
  store.listeners.push(fn);
}

export function notify() {
  store.listeners.forEach((fn) => fn(store));
}

export function getActiveCartItems() {
  if (store.user) {
    return store.serverCart.items || [];
  }
  return store.guestCart;
}

export function getCartCount() {
  return getActiveCartItems().reduce((sum, item) => sum + (item.quantity || 1), 0);
}
