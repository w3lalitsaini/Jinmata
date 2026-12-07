import { api } from "../core/api.js";
import { getCurrentUser } from "../core/auth.js";
import {
  syncCart,
  subscribeCart,
  getCartSummary,
  updateCartQuantity,
  removeCartItem,
  clearCart,
  captureTableFromUrl
} from "../core/cart.js";
import { escapeHtml } from "../utils/sanitize.js";

export async function initNavbar(activePath = window.location.pathname) {
  captureTableFromUrl();
  const mount = document.getElementById("site-header");
  if (!mount) return;

  const links = [
    { href: "/", label: "Home" },
    { href: "/menu", label: "Menu" },
    { href: "/about", label: "About" },
    { href: "/gallery", label: "Gallery" },
    { href: "/contact", label: "Contact" }
  ];

  mount.innerHTML = `
    <div id="announcement-bar" class="announcement-bar">
      Freshly brewed single-origin coffee &amp; handcrafted bites daily — Order online or reserve a table.
    </div>
    <header id="navbar" class="navbar">
      <div class="nav-inner">
        <a href="/" class="brand" id="nav-brand">Shayam <span>Cafe</span></a>
        <nav class="nav-links" aria-label="Primary Navigation">
          ${links
            .map(
              (l) =>
                `<a href="${l.href}" class="nav-link ${activePath === l.href ? "active" : ""}">${l.label}</a>`
            )
            .join("")}
        </nav>
        <div class="nav-actions">
          <a href="/reservation" class="btn btn-accent btn-sm nav-reserve-cta">Book a Table</a>
          <a href="/login" id="nav-auth-link" class="btn btn-outline btn-sm">Sign In</a>
          <a href="/admin" id="nav-admin-link" class="btn btn-primary btn-sm hidden">Admin</a>
          <button type="button" class="icon-btn" id="open-cart-btn" aria-label="Open Shopping Cart">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <circle cx="9" cy="21" r="1"></circle>
              <circle cx="20" cy="21" r="1"></circle>
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
            </svg>
            <span class="cart-badge hidden" id="cart-badge">0</span>
          </button>
          <button type="button" class="hamburger-btn" id="mobile-toggle-btn" aria-label="Toggle Menu" aria-expanded="false">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </div>
      </div>
      <div id="mobile-menu" class="mobile-menu hidden">
        ${links.map((l) => `<a href="${l.href}" class="nav-link">${l.label}</a>`).join("")}
        <a href="/reservation" class="nav-link" style="color:var(--terracotta);font-weight:600;">Book a Table</a>
        <a href="/track-order" class="nav-link">Track Order</a>
        <a href="/account" class="nav-link">My Account</a>
      </div>
    </header>
    <div id="cart-overlay" class="overlay hidden"></div>
    <aside id="cart-drawer" class="drawer hidden" aria-label="Shopping Cart">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <h2 style="font-size:1.3rem;">Your Cart</h2>
        <button type="button" id="close-cart-btn" class="icon-btn" aria-label="Close Cart">✕</button>
      </div>
      <div id="cart-drawer-body" class="drawer-body"></div>
      <div id="cart-drawer-footer"></div>
    </aside>
  `;

  const drawer = document.getElementById("cart-drawer");
  const overlay = document.getElementById("cart-overlay");
  const openDrawer = () => {
    overlay.classList.remove("hidden");
    drawer.classList.remove("hidden");
  };
  const closeDrawer = () => {
    overlay.classList.add("hidden");
    drawer.classList.add("hidden");
  };

  document.getElementById("open-cart-btn").onclick = openDrawer;
  document.getElementById("close-cart-btn").onclick = closeDrawer;
  overlay.onclick = closeDrawer;

  const mobileBtn = document.getElementById("mobile-toggle-btn");
  const mobileMenu = document.getElementById("mobile-menu");
  mobileBtn.onclick = () => {
    const isHidden = mobileMenu.classList.toggle("hidden");
    mobileBtn.setAttribute("aria-expanded", String(!isHidden));
  };

  window.addEventListener("scroll", () => {
    document.getElementById("navbar")?.classList.toggle("scrolled", window.scrollY > 30);
  });

  async function renderDrawer() {
    const { items, count, subtotal } = await getCartSummary();
    const badge = document.getElementById("cart-badge");
    if (count > 0) {
      badge.textContent = count;
      badge.classList.remove("hidden");
    } else {
      badge.classList.add("hidden");
    }

    const body = document.getElementById("cart-drawer-body");
    const footer = document.getElementById("cart-drawer-footer");
    if (!items.length) {
      body.innerHTML = `<div class="empty-state"><p>Your cart is empty.</p><a href="/menu" class="btn btn-primary btn-sm" style="margin-top:0.85rem;">Browse Menu</a></div>`;
      footer.innerHTML = "";
      return;
    }

    body.innerHTML = items
      .map((i) => {
        const prod = i.product || {};
        const customSum = (i.customizations || []).reduce((s, c) => s + (c.additionalPrice || 0), 0);
        const unit = (prod.price || 0) + customSum;
        return `
          <div style="display:flex;justify-content:space-between;align-items:flex-start;padding:0.75rem 0;border-bottom:1px solid var(--border-soft);">
            <div>
              <strong>${escapeHtml(prod.name || "Item")}</strong>
              <div style="font-size:0.84rem;color:var(--stone);">₹${unit} × ${i.quantity} = <strong>₹${unit * i.quantity}</strong></div>
              <div style="display:flex;gap:0.4rem;margin-top:0.35rem;">
                <button type="button" class="pill-btn js-drw-qty" data-id="${escapeHtml(i._id)}" data-qty="${i.quantity - 1}">−</button>
                <button type="button" class="pill-btn js-drw-qty" data-id="${escapeHtml(i._id)}" data-qty="${i.quantity + 1}">+</button>
              </div>
            </div>
            <button type="button" class="js-drw-rem" data-id="${escapeHtml(i._id)}" style="color:var(--danger);font-weight:700;" aria-label="Remove">✕</button>
          </div>
        `;
      })
      .join("");

    footer.innerHTML = `
      <div style="border-top:1px solid var(--border-soft);padding-top:1rem;">
        <div style="display:flex;justify-content:space-between;font-weight:700;margin-bottom:0.85rem;">
          <span>Subtotal</span><span>₹${subtotal}</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:0.5rem;">
          <a href="/cart" class="btn btn-primary btn-full">View Cart &amp; Checkout</a>
          <button type="button" class="btn btn-outline btn-sm btn-full" id="drawer-clear-btn">Clear Cart</button>
        </div>
      </div>
    `;

    body.querySelectorAll(".js-drw-qty").forEach((b) => {
      b.onclick = () => updateCartQuantity(b.dataset.id, Number(b.dataset.qty));
    });
    body.querySelectorAll(".js-drw-rem").forEach((b) => {
      b.onclick = () => removeCartItem(b.dataset.id);
    });
    document.getElementById("drawer-clear-btn").onclick = clearCart;
  }

  subscribeCart(renderDrawer);
  await syncCart();

  // Auth nav state & announcement text
  const [user, settingsRes] = await Promise.all([
    getCurrentUser(),
    api.get("/settings").catch(() => null)
  ]);

  if (user) {
    const authLink = document.getElementById("nav-auth-link");
    authLink.href = "/account";
    authLink.textContent = user.name.split(" ")[0];
    if (["staff", "manager", "admin", "super_admin"].includes(user.role)) {
      document.getElementById("nav-admin-link").classList.remove("hidden");
    }
  }

  if (settingsRes?.data?.settings) {
    const s = settingsRes.data.settings;
    const ann = document.getElementById("announcement-bar");
    if (ann && s.announcementText) ann.textContent = s.announcementText;
  }
}
