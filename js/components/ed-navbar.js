import { api } from "../core/api.js";
import { getCurrentUser } from "../core/auth.js";
import { fetchSiteSettings, applyGlobalBranding } from "../core/cms.js";
import { applyDynamicSeo } from "../core/seo.js";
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

export async function initEdNavbar(activePath = window.location.pathname) {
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
    <div id="ed-top-loader" class="ed-top-loader hidden" aria-hidden="true"></div>
    <div id="announcement-bar" class="ed-ticker">
      Welcome to Shayam Cafe, Near CLC, Piprali Road, Sikar — Open daily 8:00 AM – 10:30 PM · Call/WhatsApp: 9887374746
    </div>
    <header id="navbar" class="ed-navbar">
      <div class="ed-nav-inner">
        <a href="/" class="ed-wordmark" aria-label="Shayam Cafe Home">
          SHAYAM <span class="ed-wordmark-dot" aria-hidden="true"></span>
        </a>

        <nav class="ed-nav-center" aria-label="Primary Navigation">
          ${links
            .map(
              (l) =>
                `<a href="${l.href}" class="ed-nav-link ${activePath === l.href ? "active" : ""}">${l.label}</a>`
            )
            .join("")}
        </nav>

        <div class="ed-nav-right">
          <a href="/menu" class="ed-btn ed-btn-accent ed-btn-sm ed-nav-hide-xs">Menu</a>
          <a href="/login" id="nav-auth-link" class="ed-btn ed-btn-outline ed-btn-sm ed-nav-hide-xs">Account</a>
          <a href="/admin" id="nav-admin-link" class="ed-btn ed-btn-ink ed-btn-sm ed-nav-hide-xs hidden">Admin</a>
          <button type="button" id="open-cart-btn" class="ed-cart-pill" aria-label="Open Cart">
            Cart <span id="cart-badge" class="ed-cart-count">0</span>
          </button>
          <button type="button" id="mobile-toggle-btn" class="ed-hamburger" aria-label="Open Menu" aria-expanded="false">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path d="M3 7h18M3 12h18M3 17h18" />
            </svg>
          </button>
        </div>
      </div>
    </header>

    <div id="mobile-drawer" class="ed-mobile-drawer hidden" role="dialog" aria-modal="true" aria-label="Mobile Navigation">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <span class="ed-wordmark" style="color:var(--bg-primary);">SHAYAM <span class="ed-wordmark-dot"></span></span>
        <button type="button" id="mobile-close-btn" class="ed-btn ed-btn-accent ed-btn-sm">Close</button>
      </div>
      <nav class="ed-mobile-links">
        ${links.map((l) => `<a href="${l.href}">${l.label}</a>`).join("")}
        <a href="/reservation" style="color:var(--accent-secondary);">Book a Table</a>
        <a href="/account">My Account</a>
      </nav>
      <div style="font-size:0.82rem;color:rgba(245,241,232,0.65);">SHAYAM CAFE · SIKAR</div>
    </div>

    <div id="cart-overlay" class="overlay hidden"></div>
    <aside id="cart-drawer" class="drawer hidden" aria-label="Shopping Cart">
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--ink);padding-bottom:0.85rem;">
        <h2 style="font-size:1.35rem;">Your Order</h2>
        <button type="button" id="close-cart-btn" class="ed-btn ed-btn-outline ed-btn-sm">Close</button>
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

  const mobileDrawer = document.getElementById("mobile-drawer");
  document.getElementById("mobile-toggle-btn").onclick = () => mobileDrawer.classList.remove("hidden");
  document.getElementById("mobile-close-btn").onclick = () => mobileDrawer.classList.add("hidden");
  mobileDrawer.querySelectorAll("a").forEach((a) => {
    a.addEventListener("click", () => mobileDrawer.classList.add("hidden"));
  });

  window.addEventListener("scroll", () => {
    document.getElementById("navbar")?.classList.toggle("scrolled", window.scrollY > 12);
  });

  window.addEventListener("sc:api-loading", (e) => {
    const bar = document.getElementById("ed-top-loader");
    if (bar) bar.classList.toggle("hidden", e.detail.count === 0);
  });

  async function renderDrawer() {
    const { items, count, subtotal } = await getCartSummary();
    document.getElementById("cart-badge").textContent = count;

    const body = document.getElementById("cart-drawer-body");
    const footer = document.getElementById("cart-drawer-footer");
    if (!items.length) {
      body.innerHTML = `<div class="empty-state"><p style="margin-bottom:1rem;">Your bag is empty.</p><a href="/menu" class="ed-btn ed-btn-ink ed-btn-sm">Explore Menu</a></div>`;
      footer.innerHTML = "";
      return;
    }

    body.innerHTML = items
      .map((i) => {
        const prod = i.product || {};
        const customSum = (i.customizations || []).reduce((s, c) => s + (c.additionalPrice || 0), 0);
        const unit = (prod.price || 0) + customSum;
        return `
          <div style="display:flex;justify-content:space-between;align-items:flex-start;padding:0.85rem 0;border-bottom:1px solid var(--border-ink);">
            <div>
              <strong>${escapeHtml(prod.name || "Item")}</strong>
              <div style="font-size:0.84rem;color:var(--text-muted);">₹${unit} × ${i.quantity} = <strong>₹${unit * i.quantity}</strong></div>
              <div class="qty-stepper" style="margin-top:0.45rem;">
                <button type="button" class="js-drw-qty" data-id="${escapeHtml(i._id)}" data-qty="${i.quantity - 1}">−</button>
                <span>${i.quantity}</span>
                <button type="button" class="js-drw-qty" data-id="${escapeHtml(i._id)}" data-qty="${i.quantity + 1}">+</button>
              </div>
            </div>
            <button type="button" class="js-drw-rem" data-id="${escapeHtml(i._id)}" style="color:var(--danger);font-weight:700;">✕</button>
          </div>
        `;
      })
      .join("");

    footer.innerHTML = `
      <div style="border-top:1px solid var(--ink);padding-top:1rem;">
        <div style="display:flex;justify-content:space-between;font-weight:700;font-size:1.05rem;margin-bottom:0.85rem;">
          <span>Subtotal</span><span>₹${subtotal}</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:0.5rem;">
          <a href="/cart" class="ed-btn ed-btn-accent ed-btn-full">Review Cart &amp; Checkout</a>
          <button type="button" id="drawer-clear-btn" class="ed-btn ed-btn-outline ed-btn-sm ed-btn-full">Clear Bag</button>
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

  const [user, siteSettings] = await Promise.all([
    getCurrentUser(),
    fetchSiteSettings().catch(() => null)
  ]);

  if (user) {
    const authLink = document.getElementById("nav-auth-link");
    authLink.href = "/account";
    authLink.textContent = user.name.split(" ")[0];
    if (["staff", "manager", "admin", "super_admin", "content_manager", "order_manager", "marketing_manager", "viewer"].includes(user.role)) {
      document.getElementById("nav-admin-link").classList.remove("hidden");
    }
  }

  if (siteSettings) {
    applyGlobalBranding(siteSettings);
  }
  applyDynamicSeo(activePath);
}
