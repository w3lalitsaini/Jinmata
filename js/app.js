import { api } from "./services/api.js";
import { store, saveGuestCart, subscribe, getActiveCartItems, getCartCount } from "./core/state.js";
import { Animations } from "./core/animations.js";
import { renderProductCard } from "./components/productCard.js";

const appRoot = document.getElementById("app-root");
const cartBadge = document.getElementById("cart-badge");
const cartOverlay = document.getElementById("cart-overlay");
const cartDrawer = document.getElementById("cart-drawer");
const cartDrawerBody = document.getElementById("cart-drawer-body");
const cartDrawerFooter = document.getElementById("cart-drawer-footer");
const modalOverlay = document.getElementById("modal-overlay");
const modalBox = document.getElementById("modal-box");
const toastContainer = document.getElementById("toast-container");
const navAuthLink = document.getElementById("nav-auth-link");
const navAdminLink = document.getElementById("nav-admin-link");

let activeCouponCode = "";

function showToast(message, type = "success") {
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = message;
  toastContainer.appendChild(el);
  Animations.showToast(el);
}

function openModal(html) {
  modalBox.innerHTML = html;
  modalOverlay.classList.remove("hidden");
  modalBox.classList.remove("hidden");
}

function closeModal() {
  modalOverlay.classList.add("hidden");
  modalBox.classList.add("hidden");
  modalBox.innerHTML = "";
}

function setDocumentMeta(title, description) {
  document.title = title;
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc && description) metaDesc.setAttribute("content", description);
}

// --- Cart Actions ---
async function refreshServerCart() {
  if (!store.user) return;
  try {
    const res = await api.get("/cart");
    store.serverCart = res.data;
    activeCouponCode = res.data.appliedCouponCode || "";
    updateCartUI();
  } catch {
    // Ignore if unauthenticated
  }
}

async function addToCart(product, quantity = 1, customizations = []) {
  if (store.user) {
    try {
      const res = await api.post("/cart/items", {
        productId: product._id,
        quantity,
        customizations
      });
      store.serverCart = res.data;
      updateCartUI();
      showToast(`${product.name} added to cart`);
    } catch (err) {
      showToast(err.message, "error");
    }
    return;
  }

  const key = JSON.stringify(customizations.map((c) => c.name).sort());
  const next = [...store.guestCart];
  const existing = next.find(
    (i) => i.product._id === product._id && JSON.stringify((i.customizations || []).map((c) => c.name).sort()) === key
  );
  if (existing) {
    existing.quantity = Math.min(50, existing.quantity + quantity);
  } else {
    next.push({ _id: `${product._id}-${Date.now()}`, product, quantity, customizations });
  }
  saveGuestCart(next);
  showToast(`${product.name} added to cart`);
}

async function updateCartItemQty(itemId, quantity) {
  if (quantity < 1) return removeCartItem(itemId);
  if (store.user) {
    try {
      const res = await api.put(`/cart/items/${itemId}`, { quantity });
      store.serverCart = res.data;
      updateCartUI();
    } catch (err) {
      showToast(err.message, "error");
    }
    return;
  }
  const next = store.guestCart.map((i) => (i._id === itemId ? { ...i, quantity } : i));
  saveGuestCart(next);
}

async function removeCartItem(itemId) {
  if (store.user) {
    try {
      const res = await api.delete(`/cart/items/${itemId}`);
      store.serverCart = res.data;
      updateCartUI();
    } catch (err) {
      showToast(err.message, "error");
    }
    return;
  }
  saveGuestCart(store.guestCart.filter((i) => i._id !== itemId));
}

async function clearCart() {
  if (store.user) {
    try {
      const res = await api.delete("/cart");
      store.serverCart = res.data;
      activeCouponCode = "";
      updateCartUI();
    } catch (err) {
      showToast(err.message, "error");
    }
    return;
  }
  activeCouponCode = "";
  saveGuestCart([]);
}

function updateCartUI() {
  const count = getCartCount();
  if (count > 0) {
    cartBadge.textContent = count;
    cartBadge.classList.remove("hidden");
  } else {
    cartBadge.classList.add("hidden");
  }

  const items = getActiveCartItems();
  if (items.length === 0) {
    cartDrawerBody.innerHTML = `<div class="empty-state"><p>Your cart is empty.</p><a href="#/menu" class="btn btn-primary btn-sm" style="margin-top:1rem;" id="drawer-browse-btn">Browse Menu</a></div>`;
    cartDrawerFooter.innerHTML = "";
    return;
  }

  let subtotal = 0;
  cartDrawerBody.innerHTML = items
    .map((item) => {
      const prod = item.product || {};
      const customSum = (item.customizations || []).reduce((s, c) => s + (c.additionalPrice || 0), 0);
      const unit = (prod.price || 0) + customSum;
      const line = unit * item.quantity;
      subtotal += line;
      return `
        <div style="display:flex;justify-content:space-between;align-items:flex-start;padding:0.75rem 0;border-bottom:1px solid var(--border-soft);">
          <div>
            <strong style="color:var(--espresso);">${prod.name || "Item"}</strong>
            ${
              item.customizations?.length
                ? `<div style="font-size:0.76rem;color:var(--stone);">${item.customizations.map((c) => c.name).join(", ")}</div>`
                : ""
            }
            <div style="font-size:0.85rem;color:var(--stone);">₹${unit} × ${item.quantity} = <strong>₹${line}</strong></div>
            <div style="display:flex;gap:0.4rem;margin-top:0.4rem;">
              <button type="button" class="pill-btn js-cart-qty" data-id="${item._id}" data-qty="${item.quantity - 1}">−</button>
              <button type="button" class="pill-btn js-cart-qty" data-id="${item._id}" data-qty="${item.quantity + 1}">+</button>
            </div>
          </div>
          <button type="button" class="js-cart-remove" data-id="${item._id}" style="color:var(--danger);font-weight:700;">✕</button>
        </div>
      `;
    })
    .join("");

  cartDrawerFooter.innerHTML = `
    <div style="border-top:1px solid var(--border-soft);padding-top:1rem;">
      <div style="display:flex;justify-content:space-between;font-weight:700;margin-bottom:0.85rem;">
        <span>Subtotal</span>
        <span>₹${subtotal}</span>
      </div>
      <div style="display:flex;flex-direction:column;gap:0.5rem;">
        <a href="#/cart" class="btn btn-primary btn-full" id="drawer-view-cart">Review Cart &amp; Checkout</a>
        <button type="button" class="btn btn-outline btn-sm btn-full" id="drawer-clear-cart">Clear Cart</button>
      </div>
    </div>
  `;
}

// --- Product Details Modal ---
async function openProductDetailsModal(slug) {
  try {
    openModal(`<div class="skeleton" style="height:320px;"></div>`);
    const res = await api.get(`/products/${slug}`);
    const { product, related } = res.data;

    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;">
        <span class="badge badge-special">${product.category?.name || "Menu"}</span>
        <button type="button" class="icon-btn" id="close-modal-btn">✕</button>
      </div>
      <div class="grid-2" style="gap:1.5rem;">
        <img src="${product.image}" alt="${product.name}" style="width:100%;height:280px;object-fit:cover;border-radius:var(--radius-md);" onerror="this.src='images/cafe.jpg'" />
        <div>
          <h2 style="font-size:1.7rem;color:var(--espresso);margin-bottom:0.4rem;">${product.name}</h2>
          <p style="font-size:1.25rem;font-weight:700;color:var(--terracotta);margin-bottom:0.75rem;">₹${product.price}</p>
          <p style="font-size:0.92rem;color:var(--stone);margin-bottom:1rem;">${product.description}</p>
          ${
            product.customizations?.length
              ? `
                <div style="margin-bottom:1rem;">
                  <strong style="font-size:0.86rem;display:block;margin-bottom:0.4rem;">Customizations</strong>
                  ${product.customizations
                    .map(
                      (c, idx) => `
                    <label style="display:flex;align-items:center;gap:0.5rem;font-size:0.88rem;margin-bottom:0.3rem;cursor:pointer;">
                      <input type="checkbox" class="js-custom-opt" data-name="${c.name}" data-price="${c.additionalPrice}" id="cust-${idx}" />
                      <span>${c.name} (+₹${c.additionalPrice})</span>
                    </label>
                  `
                    )
                    .join("")}
                </div>
              `
              : ""
          }
          <div style="display:flex;align-items:center;gap:0.75rem;margin-bottom:1rem;">
            <label style="font-size:0.88rem;font-weight:600;">Qty:</label>
            <input type="number" id="modal-qty" value="1" min="1" max="20" class="input" style="width:80px;" />
          </div>
          <button type="button" class="btn btn-primary btn-full" id="modal-add-btn" ${!product.isAvailable ? "disabled" : ""}>
            ${product.isAvailable ? "Add to Cart" : "Currently Sold Out"}
          </button>
        </div>
      </div>
      ${
        related?.length
          ? `
            <div style="margin-top:2rem;border-top:1px solid var(--border-soft);padding-top:1.25rem;">
              <h3 style="margin-bottom:0.85rem;font-size:1.15rem;">Pairs Well With</h3>
              <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:0.85rem;">
                ${related
                  .map(
                    (r) => `
                  <div class="card-panel js-open-product" data-slug="${r.slug}" style="padding:0.6rem;cursor:pointer;">
                    <img src="${r.image}" alt="${r.name}" style="width:100%;height:90px;object-fit:cover;border-radius:6px;margin-bottom:0.4rem;" onerror="this.src='images/cafe.jpg'" />
                    <div style="font-size:0.85rem;font-weight:600;">${r.name}</div>
                    <div style="font-size:0.8rem;color:var(--terracotta);">₹${r.price}</div>
                  </div>
                `
                  )
                  .join("")}
              </div>
            </div>
          `
          : ""
      }
    `);

    document.getElementById("close-modal-btn").onclick = closeModal;
    document.getElementById("modal-add-btn").onclick = async () => {
      const qty = Math.max(1, Number(document.getElementById("modal-qty").value) || 1);
      const selected = Array.from(document.querySelectorAll(".js-custom-opt:checked")).map((cb) => ({
        name: cb.dataset.name,
        additionalPrice: Number(cb.dataset.price)
      }));
      await addToCart(product, qty, selected);
      closeModal();
    };
  } catch (err) {
    closeModal();
    showToast(err.message, "error");
  }
}

// --- Bootstrap Settings & Auth ---
async function loadBootstrapData() {
  try {
    const [settingsRes, catRes, prodRes] = await Promise.all([
      api.get("/settings"),
      api.get("/categories"),
      api.get("/products?limit=100")
    ]);
    store.settings = settingsRes.data.settings;
    store.categories = catRes.data.categories;
    store.products = prodRes.data.products;
    applyBrandSettings();
  } catch {
    // Graceful fallback if API is unreachable
  }

  try {
    const meRes = await api.get("/auth/me");
    store.user = meRes.data.user;
    updateAuthNav();
    await refreshServerCart();
  } catch {
    store.user = null;
    updateAuthNav();
  }
}

function applyBrandSettings() {
  const s = store.settings;
  if (!s) return;
  const announcement = document.getElementById("announcement-bar");
  if (announcement && s.announcementText) announcement.textContent = s.announcementText;

  const brandName = s.cafeName || "Shayam Cafe";
  const footerCopy = document.getElementById("footer-copy-name");
  if (footerCopy) footerCopy.textContent = brandName;

  const footerInfo = document.getElementById("footer-contact-info");
  if (footerInfo && s.contact) {
    footerInfo.innerHTML = `
      <li>${s.contact.address}</li>
      <li>${s.contact.businessPhone}</li>
      <li>${s.contact.businessEmail}</li>
      <li>${s.contact.openingHours}</li>
    `;
  }
}

function updateAuthNav() {
  if (store.user) {
    navAuthLink.href = "#/dashboard";
    navAuthLink.textContent = store.user.name.split(" ")[0];
    if (["staff", "manager", "admin", "super_admin"].includes(store.user.role)) {
      navAdminLink.classList.remove("hidden");
    } else {
      navAdminLink.classList.add("hidden");
    }
  } else {
    navAuthLink.href = "#/login";
    navAuthLink.textContent = "Sign In";
    navAdminLink.classList.add("hidden");
  }
}

// --- Page Renderers ---
async function renderHome() {
  const s = store.settings || {};
  const hero = s.hero || {
    badge: "Freshly Brewed Everyday",
    title: "Crafted Coffee, Warm Moments",
    subtitle: "An artisanal neighborhood cafe serving specialty roasts, cold-pressed juices, and comforting plates.",
    backgroundImage: "images/cafe.jpg"
  };

  setDocumentMeta(`${s.cafeName || "Shayam Cafe"} — Specialty Coffee & Kitchen`, hero.subtitle);

  const specials = store.products.filter((p) => p.isSpecial).slice(0, 4);
  const popular = store.products.slice(0, 4);

  let reviews = [];
  try {
    const revRes = await api.get("/reviews");
    reviews = revRes.data.reviews || [];
  } catch {
    reviews = [];
  }

  appRoot.innerHTML = `
    <section class="hero" style="background-image:url('${hero.backgroundImage || "images/cafe.jpg"}')">
      <div class="hero-scrim"></div>
      <div class="container">
        <div class="hero-content">
          <span class="hero-pill gs-hero">${hero.badge}</span>
          <h1 class="hero-title gs-hero">${hero.title}</h1>
          <p class="hero-subtitle gs-hero">${hero.subtitle}</p>
          <div class="hero-cta-group gs-hero">
            <a href="#/menu" class="btn btn-accent">Explore Menu</a>
            <a href="#/reservations" class="btn btn-outline-light">Reserve a Table</a>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-header">
          <span class="section-eyebrow">Chef's Selection</span>
          <h2 class="section-title">Today's Specials</h2>
          <p class="section-desc">Seasonal pours and freshly prepared favorites from our espresso bar and kitchen.</p>
        </div>
        <div class="grid-4" id="home-specials-grid">
          ${
            specials.length
              ? specials.map(renderProductCard).join("")
              : `<div class="empty-state">Loading menu items...</div>`
          }
        </div>
      </div>
    </section>

    <section class="section section-dark">
      <div class="container">
        <div class="section-header">
          <span class="section-eyebrow">Our Craft</span>
          <h2 class="section-title">Why Choose ${s.cafeName || "Shayam Cafe"}</h2>
          <p class="section-desc">Thoughtful sourcing, slow brewing, and warm hospitality in every cup.</p>
        </div>
        <div class="grid-3">
          <div class="feature-card"><div class="feature-icon">☕</div><h3>Single-Origin Roasts</h3><p>Small-batch Indian Arabica beans roasted weekly and dialed in daily.</p></div>
          <div class="feature-card"><div class="feature-icon">🍊</div><h3>Cold-Pressed Juices</h3><p>Fresh seasonal fruit pressed to order with zero refined sugar.</p></div>
          <div class="feature-card"><div class="feature-icon">🥐</div><h3>Scratch Kitchen</h3><p>Artisanal sandwiches, burgers, and warm brownies baked fresh every morning.</p></div>
        </div>
      </div>
    </section>

    <section class="section section-alt">
      <div class="container">
        <div class="section-header">
          <span class="section-eyebrow">Browse by Category</span>
          <h2 class="section-title">Food &amp; Beverage Categories</h2>
        </div>
        <div class="grid-4">
          ${store.categories
            .map(
              (c) => `
            <a href="#/menu?category=${c.slug}" class="card-panel" style="text-align:center;">
              <h3 style="color:var(--espresso);margin-bottom:0.35rem;">${c.name}</h3>
              <p style="font-size:0.86rem;color:var(--stone);">${c.description || "Explore selection"}</p>
            </a>
          `
            )
            .join("")}
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-header">
          <span class="section-eyebrow">Guest Favorites</span>
          <h2 class="section-title">Popular Menu Items</h2>
        </div>
        <div class="grid-4">
          ${popular.map(renderProductCard).join("")}
        </div>
      </div>
    </section>

    <section class="section section-alt">
      <div class="container grid-2">
        <div>
          <span class="section-eyebrow">Our Story</span>
          <h2 class="section-title">${s.about?.storyTitle || "Rooted in Slow Mornings"}</h2>
          <p style="color:var(--stone);margin-bottom:1.25rem;">${s.about?.storyText || ""}</p>
          <a href="#/about" class="btn btn-outline">Read Our Story</a>
        </div>
        <img src="images/1.jpg" alt="Inside Shayam Cafe" style="border-radius:var(--radius-md);width:100%;height:340px;object-fit:cover;" />
      </div>
    </section>

    ${
      reviews.length
        ? `
      <section class="section">
        <div class="container">
          <div class="section-header">
            <span class="section-eyebrow">Guest Voices</span>
            <h2 class="section-title">What Our Customers Say</h2>
          </div>
          <div class="marquee-viewport" id="reviews-viewport">
            <div class="marquee-track" id="reviews-track">
              ${[...reviews, ...reviews]
                .map(
                  (r) => `
                <div class="testimonial-card">
                  <div class="stars">${"★".repeat(r.rating)}</div>
                  <p style="font-style:italic;margin-bottom:0.75rem;">“${r.comment}”</p>
                  <strong>${r.customerName}</strong>
                </div>
              `
                )
                .join("")}
            </div>
          </div>
        </div>
      </section>
    `
        : ""
    }

    <section class="section">
      <div class="container">
        <div class="cta-banner">
          <div>
            <h2 style="font-size:1.9rem;margin-bottom:0.35rem;">Planning a Coffee Date or Gathering?</h2>
            <p style="color:rgba(250,244,232,0.85);">Book your table in seconds and skip the weekend wait.</p>
          </div>
          <a href="#/reservations" class="btn btn-accent">Reserve a Table</a>
        </div>
      </div>
    </section>
  `;

  Animations.animateHero();
  if (reviews.length) {
    Animations.setupMarquee(
      document.getElementById("reviews-viewport"),
      document.getElementById("reviews-track"),
      32
    );
  }
}

async function renderMenu(queryParams) {
  setDocumentMeta("Menu — Shayam Cafe", "Browse freshly brewed coffee, juices, fast food, and snacks.");
  const initialCat = queryParams.get("category") || "all";

  appRoot.innerHTML = `
    <section class="section">
      <div class="container">
        <div class="section-header">
          <span class="section-eyebrow">Freshly Prepared</span>
          <h2 class="section-title">Our Menu</h2>
          <p class="section-desc">Filter by category, dietary preference, or search for your favorite dish.</p>
        </div>

        <div class="menu-toolbar">
          <div class="filter-pills" id="menu-cat-pills">
            <button type="button" class="pill-btn ${initialCat === "all" ? "active" : ""}" data-cat="all">All</button>
            ${store.categories
              .map(
                (c) =>
                  `<button type="button" class="pill-btn ${initialCat === c.slug ? "active" : ""}" data-cat="${c.slug}">${c.name}</button>`
              )
              .join("")}
          </div>
          <div class="toolbar-controls">
            <input type="search" id="menu-search" class="input" placeholder="Search menu..." />
            <select id="menu-diet" class="select">
              <option value="">All Dietary</option>
              <option value="veg">Veg</option>
              <option value="vegan">Vegan</option>
              <option value="non-veg">Non-Veg</option>
            </select>
            <select id="menu-sort" class="select">
              <option value="popular">Most Popular</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        <div id="menu-products-grid" class="grid-4">
          <div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>
        </div>
      </div>
    </section>
  `;

  let selectedCat = initialCat;

  async function fetchAndRenderProducts() {
    const grid = document.getElementById("menu-products-grid");
    const params = new URLSearchParams();
    if (selectedCat && selectedCat !== "all") params.set("category", selectedCat);
    const search = document.getElementById("menu-search").value.trim();
    const diet = document.getElementById("menu-diet").value;
    const sort = document.getElementById("menu-sort").value;
    if (search) params.set("search", search);
    if (diet) params.set("dietaryType", diet);
    if (sort) params.set("sort", sort);

    try {
      const res = await api.get(`/products?${params.toString()}`);
      const list = res.data.products || [];
      if (!list.length) {
        grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">No menu items matched your filters.</div>`;
        return;
      }
      grid.innerHTML = list.map(renderProductCard).join("");
      Animations.animateCards("#menu-products-grid .product-card");
    } catch (err) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Unable to load menu: ${err.message}</div>`;
    }
  }

  document.getElementById("menu-cat-pills").addEventListener("click", (e) => {
    const btn = e.target.closest(".pill-btn");
    if (!btn) return;
    selectedCat = btn.dataset.cat;
    document.querySelectorAll("#menu-cat-pills .pill-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    fetchAndRenderProducts();
  });

  document.getElementById("menu-search").addEventListener("input", fetchAndRenderProducts);
  document.getElementById("menu-diet").addEventListener("change", fetchAndRenderProducts);
  document.getElementById("menu-sort").addEventListener("change", fetchAndRenderProducts);

  await fetchAndRenderProducts();
}

async function renderReservations() {
  setDocumentMeta("Reserve a Table — Shayam Cafe", "Book your table online at Shayam Cafe.");
  const today = new Date().toISOString().slice(0, 10);

  appRoot.innerHTML = `
    <section class="section">
      <div class="container" style="max-width:780px;">
        <div class="section-header">
          <span class="section-eyebrow">Dine With Us</span>
          <h2 class="section-title">Table Reservations</h2>
          <p class="section-desc">Select a date to view live seating availability and reserve your spot.</p>
        </div>
        <form id="reservation-form" class="card-panel form-stack">
          <div class="grid-2" style="gap:1rem;">
            <div class="form-group">
              <label>Full Name</label>
              <input type="text" name="customerName" required class="input" value="${store.user?.name || ""}" />
            </div>
            <div class="form-group">
              <label>Email</label>
              <input type="email" name="email" required class="input" value="${store.user?.email || ""}" />
            </div>
          </div>
          <div class="grid-2" style="gap:1rem;">
            <div class="form-group">
              <label>Phone Number</label>
              <input type="tel" name="phone" required class="input" value="${store.user?.phone || ""}" />
            </div>
            <div class="form-group">
              <label>Guests</label>
              <input type="number" name="guests" min="1" max="20" value="2" required class="input" id="res-guests" />
            </div>
          </div>
          <div class="form-group">
            <label>Date</label>
            <input type="date" name="date" min="${today}" value="${today}" required class="input" id="res-date" />
          </div>
          <div class="form-group">
            <label>Available Time Slots</label>
            <div id="res-slots" class="slot-grid">Loading slots...</div>
            <input type="hidden" name="timeSlot" id="res-selected-slot" required />
          </div>
          <div class="form-group">
            <label>Special Requests (Optional)</label>
            <textarea name="specialRequests" rows="3" class="textarea" placeholder="Window table, birthday setup, allergies..."></textarea>
          </div>
          <button type="submit" class="btn btn-primary" id="res-submit-btn">Confirm Reservation</button>
        </form>
      </div>
    </section>
  `;

  async function loadSlots() {
    const dateVal = document.getElementById("res-date").value;
    const slotsEl = document.getElementById("res-slots");
    document.getElementById("res-selected-slot").value = "";
    try {
      const res = await api.get(`/reservations/availability?date=${dateVal}`);
      const slots = res.data.availability || [];
      slotsEl.innerHTML = slots
        .map(
          (s) => `
        <button type="button" class="slot-btn" data-slot="${s.timeSlot}" ${!s.isAvailable ? "disabled" : ""}>
          <div style="font-weight:600;">${s.timeSlot}</div>
          <div style="font-size:0.74rem;color:var(--stone);">${s.remainingSeats} seats left</div>
        </button>
      `
        )
        .join("");
    } catch (err) {
      slotsEl.innerHTML = `<p style="color:var(--danger);">${err.message}</p>`;
    }
  }

  document.getElementById("res-date").addEventListener("change", loadSlots);
  document.getElementById("res-slots").addEventListener("click", (e) => {
    const btn = e.target.closest(".slot-btn");
    if (!btn || btn.disabled) return;
    document.querySelectorAll(".slot-btn").forEach((b) => b.classList.remove("selected"));
    btn.classList.add("selected");
    document.getElementById("res-selected-slot").value = btn.dataset.slot;
  });

  document.getElementById("reservation-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.target;
    if (!form.timeSlot.value) {
      showToast("Please select a time slot", "error");
      return;
    }
    try {
      const res = await api.post("/reservations", {
        customerName: form.customerName.value,
        email: form.email.value,
        phone: form.phone.value,
        date: form.date.value,
        timeSlot: form.timeSlot.value,
        guests: Number(form.guests.value),
        specialRequests: form.specialRequests.value
      });
      showToast(`Reservation ${res.data.reservation.reservationCode} submitted!`);
      form.reset();
      await loadSlots();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  await loadSlots();
}

async function renderGallery() {
  setDocumentMeta("Gallery — Shayam Cafe", "Moments from our espresso bar and kitchen.");
  appRoot.innerHTML = `
    <section class="section">
      <div class="container">
        <div class="section-header">
          <span class="section-eyebrow">Visual Journal</span>
          <h2 class="section-title">Cafe Moments</h2>
        </div>
        <div class="filter-pills" style="justify-content:center;margin-bottom:2rem;" id="gallery-filters">
          ${["All", "Ambiance", "Coffee", "Food", "Events"]
            .map((c, idx) => `<button type="button" class="pill-btn ${idx === 0 ? "active" : ""}" data-cat="${c}">${c}</button>`)
            .join("")}
        </div>
        <div id="gallery-grid" class="grid-3"></div>
      </div>
    </section>
  `;

  async function loadGallery(cat = "All") {
    const grid = document.getElementById("gallery-grid");
    try {
      const res = await api.get(`/gallery?category=${encodeURIComponent(cat)}`);
      const items = res.data.items || [];
      if (!items.length) {
        grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">No gallery images in this category.</div>`;
        return;
      }
      grid.innerHTML = items
        .map(
          (item) => `
        <div class="gallery-item js-lightbox" data-url="${item.imageUrl}" data-title="${item.title}" data-caption="${item.caption || ""}">
          <img src="${item.imageUrl}" alt="${item.title}" loading="lazy" />
          <div class="gallery-caption"><strong>${item.title}</strong></div>
        </div>
      `
        )
        .join("");
      Animations.animateCards("#gallery-grid .gallery-item");
    } catch (err) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">${err.message}</div>`;
    }
  }

  document.getElementById("gallery-filters").addEventListener("click", (e) => {
    const btn = e.target.closest(".pill-btn");
    if (!btn) return;
    document.querySelectorAll("#gallery-filters .pill-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    loadGallery(btn.dataset.cat);
  });

  document.getElementById("gallery-grid").addEventListener("click", (e) => {
    const card = e.target.closest(".js-lightbox");
    if (!card) return;
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem;">
        <h3>${card.dataset.title}</h3>
        <button type="button" class="icon-btn" id="close-modal-btn">✕</button>
      </div>
      <img src="${card.dataset.url}" alt="${card.dataset.title}" style="width:100%;max-height:70vh;object-fit:contain;border-radius:8px;" />
      <p style="margin-top:0.75rem;color:var(--stone);">${card.dataset.caption}</p>
    `);
    document.getElementById("close-modal-btn").onclick = closeModal;
  });

  await loadGallery("All");
}

function renderAbout() {
  const s = store.settings || {};
  setDocumentMeta("About Us — Shayam Cafe", "The story and culinary philosophy behind Shayam Cafe.");
  appRoot.innerHTML = `
    <section class="section">
      <div class="container grid-2">
        <div>
          <span class="section-eyebrow">Our Story</span>
          <h1 class="section-title">${s.about?.storyTitle || "Our Story & Craft"}</h1>
          <p style="margin-bottom:1rem;color:var(--stone);">${s.about?.storyText || ""}</p>
          <p style="margin-bottom:1.5rem;color:var(--stone);">${s.about?.philosophyText || ""}</p>
          <a href="#/contact" class="btn btn-primary">Visit or Contact Us</a>
        </div>
        <img src="images/2.jpg" alt="Shayam Cafe Interior" style="border-radius:var(--radius-md);width:100%;height:380px;object-fit:cover;" />
      </div>
    </section>
  `;
}

function renderContact() {
  const s = store.settings || {};
  const c = s.contact || {
    businessEmail: "hello@shayamcafe.com",
    businessPhone: "+91 98765 43210",
    address: "123 Heritage Lane, C-Scheme, Jaipur, Rajasthan 302001",
    openingHours: "Mon - Sun: 8:00 AM - 10:30 PM",
    googleMapsEmbedUrl:
      "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d113874.2933808785!2d75.720517!3d26.885141!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x396c4adf4c57e281%3A0xce1c63a0cf22e09!2sJaipur%2C%20Rajasthan!5e0!3m2!1sen!2sin!4v1700000000000!5m2!1sen!2sin"
  };

  setDocumentMeta("Contact — Shayam Cafe", "Get in touch with Shayam Cafe.");
  appRoot.innerHTML = `
    <section class="section">
      <div class="container">
        <div class="section-header">
          <span class="section-eyebrow">We'd Love to Hear From You</span>
          <h1 class="section-title">Contact ${s.cafeName || "Shayam Cafe"}</h1>
        </div>
        <div class="grid-2" style="align-items:start;">
          <div class="card-panel form-stack">
            <h3>Cafe Details</h3>
            <p><strong>Address:</strong> ${c.address}</p>
            <p><strong>Phone:</strong> ${c.businessPhone}</p>
            <p><strong>Email:</strong> ${c.businessEmail}</p>
            <p><strong>Hours:</strong> ${c.openingHours}</p>
            <iframe
              title="Shayam Cafe Location"
              src="${c.googleMapsEmbedUrl}"
              width="100%"
              height="240"
              style="border:0;border-radius:8px;margin-top:0.5rem;"
              loading="lazy"
            ></iframe>
          </div>
          <form id="contact-form" class="card-panel form-stack">
            <h3>Send a Message</h3>
            <div class="form-group"><label>Name</label><input type="text" name="name" required class="input" /></div>
            <div class="form-group"><label>Email</label><input type="email" name="email" required class="input" /></div>
            <div class="form-group"><label>Phone</label><input type="tel" name="phone" class="input" /></div>
            <div class="form-group"><label>Subject</label><input type="text" name="subject" class="input" placeholder="Private event, catering, feedback..." /></div>
            <div class="form-group"><label>Message</label><textarea name="message" rows="4" required class="textarea"></textarea></div>
            <button type="submit" class="btn btn-primary">Send Message</button>
          </form>
        </div>
      </div>
    </section>
  `;

  document.getElementById("contact-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.target;
    try {
      await api.post("/contact", {
        name: form.name.value,
        email: form.email.value,
        phone: form.phone.value,
        subject: form.subject.value || "General Inquiry",
        message: form.message.value
      });
      showToast("Message sent! We will respond shortly.");
      form.reset();
    } catch (err) {
      showToast(err.message, "error");
    }
  });
}

async function renderCartAndCheckout(isCheckoutPage = false) {
  const items = getActiveCartItems();
  setDocumentMeta(isCheckoutPage ? "Checkout — Shayam Cafe" : "Your Cart — Shayam Cafe", "Review your order.");

  if (!items.length) {
    appRoot.innerHTML = `
      <section class="section">
        <div class="container empty-state">
          <h2>Your Cart is Empty</h2>
          <p style="margin:0.75rem 0 1.25rem;">Add freshly brewed coffee or bites from our menu.</p>
          <a href="#/menu" class="btn btn-primary">Browse Menu</a>
        </div>
      </section>
    `;
    return;
  }

  let selectedOrderType = "delivery";

  async function calculateServerPreview(orderType, couponCode) {
    const payloadItems = items.map((i) => ({
      productId: i.product._id,
      quantity: i.quantity,
      customizations: i.customizations || []
    }));
    const res = await api.post("/cart/calculate", {
      items: payloadItems,
      orderType,
      couponCode
    });
    return res.data;
  }

  appRoot.innerHTML = `
    <section class="section">
      <div class="container">
        <h1 class="section-title" style="margin-bottom:1.5rem;">${isCheckoutPage ? "Checkout" : "Shopping Cart"}</h1>
        <div class="grid-2" style="align-items:start;">
          <div class="card-panel" id="cart-items-panel"></div>
          <div class="card-panel" id="cart-summary-panel">Loading server calculation...</div>
        </div>
      </div>
    </section>
  `;

  async function refreshView() {
    const itemsPanel = document.getElementById("cart-items-panel");
    const summaryPanel = document.getElementById("cart-summary-panel");
    const currentItems = getActiveCartItems();

    if (!currentItems.length) {
      renderCartAndCheckout(isCheckoutPage);
      return;
    }

    if (isCheckoutPage) {
      const savedAddr = store.user?.addresses?.[0]
        ? `${store.user.addresses[0].street}, ${store.user.addresses[0].city} ${store.user.addresses[0].postalCode}`
        : "";
      itemsPanel.innerHTML = `
        <h3 style="margin-bottom:1rem;">Order &amp; Delivery Details</h3>
        <form id="checkout-form" class="form-stack">
          <div class="form-group"><label>Full Name</label><input type="text" name="name" required class="input" value="${store.user?.name || ""}" /></div>
          <div class="form-group"><label>Email</label><input type="email" name="email" required class="input" value="${store.user?.email || ""}" /></div>
          <div class="form-group"><label>Phone</label><input type="tel" name="phone" required class="input" value="${store.user?.phone || ""}" /></div>
          <div class="form-group">
            <label>Order Type</label>
            <select name="orderType" id="co-order-type" class="select">
              <option value="delivery" ${selectedOrderType === "delivery" ? "selected" : ""}>Delivery</option>
              <option value="pickup" ${selectedOrderType === "pickup" ? "selected" : ""}>Pickup</option>
              <option value="dine-in" ${selectedOrderType === "dine-in" ? "selected" : ""}>Dine-in</option>
            </select>
          </div>
          <div class="form-group" id="co-address-wrap">
            <label>Delivery Address</label>
            <textarea name="address" rows="2" class="textarea">${savedAddr}</textarea>
          </div>
          <div class="form-group">
            <label>Order Notes</label>
            <input type="text" name="orderNotes" class="input" placeholder="Less sugar, ring doorbell..." />
          </div>
          <div class="form-group">
            <label>Payment Method</label>
            <select name="paymentMethod" class="select">
              <option value="cod">Cash on Delivery / Counter</option>
              ${store.user ? `<option value="razorpay">Online Payment (Razorpay)</option>` : ""}
            </select>
            ${!store.user ? `<small style="color:var(--stone);">Sign in to pay online via Razorpay.</small>` : ""}
          </div>
          <button type="submit" class="btn btn-accent btn-full" id="place-order-btn">Place Order</button>
        </form>
      `;

      document.getElementById("co-order-type").addEventListener("change", (e) => {
        selectedOrderType = e.target.value;
        refreshSummary();
      });

      document.getElementById("checkout-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const form = e.target;
        const btn = document.getElementById("place-order-btn");
        btn.disabled = true;
        btn.textContent = "Processing...";

        try {
          const orderPayload = {
            customerDetails: {
              name: form.name.value,
              email: form.email.value,
              phone: form.phone.value,
              address: form.address.value
            },
            orderType: form.orderType.value,
            orderNotes: form.orderNotes.value,
            paymentMethod: form.paymentMethod.value,
            couponCode: activeCouponCode,
            items: currentItems.map((i) => ({
              productId: i.product._id,
              quantity: i.quantity,
              customizations: i.customizations || []
            }))
          };

          const orderRes = await api.post("/orders", orderPayload);
          const createdOrder = orderRes.data.order;

          if (form.paymentMethod.value === "razorpay") {
            const rpRes = await api.post("/payments/create-order", { orderId: createdOrder._id });
            const rpData = rpRes.data;

            if (typeof window.Razorpay === "undefined") {
              showToast("Razorpay SDK unavailable. Order saved as pending.", "error");
              return;
            }

            const rzp = new window.Razorpay({
              key: rpData.keyId,
              amount: rpData.amount,
              currency: rpData.currency,
              name: "Shayam Cafe",
              description: `Order ${rpData.orderNumber}`,
              order_id: rpData.razorpayOrderId,
              handler: async (response) => {
                try {
                  await api.post("/payments/verify", {
                    orderId: createdOrder._id,
                    razorpayOrderId: response.razorpay_order_id,
                    razorpayPaymentId: response.razorpay_payment_id,
                    razorpaySignature: response.razorpay_signature
                  });
                  await clearCart();
                  showToast(`Payment verified! Order ${createdOrder.orderNumber} confirmed.`);
                  window.location.hash = "#/dashboard";
                } catch (verErr) {
                  showToast(verErr.message, "error");
                }
              }
            });
            rzp.open();
          } else {
            await clearCart();
            showToast(`Order ${createdOrder.orderNumber} confirmed!`);
            window.location.hash = store.user ? "#/dashboard" : "#/";
          }
        } catch (err) {
          showToast(err.message, "error");
        } finally {
          btn.disabled = false;
          btn.textContent = "Place Order";
        }
      });
    } else {
      itemsPanel.innerHTML = currentItems
        .map(
          (i) => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:0.85rem 0;border-bottom:1px solid var(--border-soft);">
          <div style="display:flex;gap:0.85rem;align-items:center;">
            <img src="${i.product.image}" alt="${i.product.name}" style="width:64px;height:64px;object-fit:cover;border-radius:6px;" onerror="this.src='images/cafe.jpg'" />
            <div>
              <strong>${i.product.name}</strong>
              <div style="font-size:0.84rem;color:var(--stone);">₹${i.product.price} × ${i.quantity}</div>
              <div style="display:flex;gap:0.4rem;margin-top:0.3rem;">
                <button type="button" class="pill-btn js-page-qty" data-id="${i._id}" data-qty="${i.quantity - 1}">−</button>
                <button type="button" class="pill-btn js-page-qty" data-id="${i._id}" data-qty="${i.quantity + 1}">+</button>
              </div>
            </div>
          </div>
          <button type="button" class="js-page-remove" data-id="${i._id}" style="color:var(--danger);font-weight:600;">Remove</button>
        </div>
      `
        )
        .join("");
    }

    async function refreshSummary() {
      try {
        const preview = await calculateServerPreview(selectedOrderType, activeCouponCode);
        const p = preview.pricing;
        summaryPanel.innerHTML = `
          <h3 style="margin-bottom:1rem;">Order Summary</h3>
          <div style="display:flex;gap:0.5rem;margin-bottom:1rem;">
            <input type="text" id="coupon-input" class="input" placeholder="Coupon code (e.g. WELCOME10)" value="${activeCouponCode}" />
            <button type="button" class="btn btn-outline btn-sm" id="apply-coupon-btn">Apply</button>
          </div>
          <div class="form-stack" style="gap:0.5rem;font-size:0.94rem;">
            <div style="display:flex;justify-content:space-between;"><span>Subtotal</span><span>₹${p.subtotal}</span></div>
            <div style="display:flex;justify-content:space-between;"><span>Tax (${p.taxRate}%)</span><span>₹${p.taxAmount}</span></div>
            <div style="display:flex;justify-content:space-between;"><span>Delivery Fee</span><span>${p.deliveryFee === 0 ? "Free" : `₹${p.deliveryFee}`}</span></div>
            ${p.discountAmount > 0 ? `<div style="display:flex;justify-content:space-between;color:var(--success);"><span>Discount</span><span>−₹${p.discountAmount}</span></div>` : ""}
            <div style="display:flex;justify-content:space-between;font-weight:700;font-size:1.12rem;border-top:1px solid var(--border-soft);padding-top:0.65rem;margin-top:0.35rem;">
              <span>Grand Total</span><span>₹${p.grandTotal}</span>
            </div>
          </div>
          ${!isCheckoutPage ? `<a href="#/checkout" class="btn btn-accent btn-full" style="margin-top:1.25rem;">Proceed to Checkout</a>` : ""}
        `;

        document.getElementById("apply-coupon-btn").onclick = async () => {
          activeCouponCode = document.getElementById("coupon-input").value.trim().toUpperCase();
          try {
            await calculateServerPreview(selectedOrderType, activeCouponCode);
            if (store.user) await api.post("/cart/apply-coupon", { code: activeCouponCode });
            showToast(activeCouponCode ? `Coupon ${activeCouponCode} applied` : "Coupon removed");
            refreshSummary();
          } catch (err) {
            activeCouponCode = "";
            showToast(err.message, "error");
          }
        };
      } catch (err) {
        summaryPanel.innerHTML = `<p style="color:var(--danger);">${err.message}</p>`;
      }
    }

    await refreshSummary();
  }

  await refreshView();
}

function renderAuthView(mode = "login", queryParams = new URLSearchParams()) {
  setDocumentMeta(
    mode === "register" ? "Create Account — Shayam Cafe" : "Sign In — Shayam Cafe",
    "Access your Shayam Cafe account."
  );

  if (mode === "forgot") {
    appRoot.innerHTML = `
      <section class="section">
        <div class="container" style="max-width:460px;">
          <form id="forgot-form" class="card-panel form-stack">
            <h2>Forgot Password</h2>
            <p style="font-size:0.9rem;color:var(--stone);">Enter your email and we will send reset instructions.</p>
            <input type="email" name="email" required placeholder="Email address" class="input" />
            <button type="submit" class="btn btn-primary">Send Reset Link</button>
            <a href="#/login" style="font-size:0.86rem;color:var(--terracotta);">Back to Sign In</a>
          </form>
        </div>
      </section>
    `;
    document.getElementById("forgot-form").onsubmit = async (e) => {
      e.preventDefault();
      try {
        const res = await api.post("/auth/forgot-password", { email: e.target.email.value });
        showToast(res.message);
      } catch (err) {
        showToast(err.message, "error");
      }
    };
    return;
  }

  if (mode === "reset") {
    const token = queryParams.get("token") || "";
    appRoot.innerHTML = `
      <section class="section">
        <div class="container" style="max-width:460px;">
          <form id="reset-form" class="card-panel form-stack">
            <h2>Reset Password</h2>
            <input type="text" name="token" value="${token}" required placeholder="Reset token" class="input" />
            <input type="password" name="password" required minlength="8" placeholder="New password (min 8 chars)" class="input" />
            <button type="submit" class="btn btn-primary">Update Password</button>
          </form>
        </div>
      </section>
    `;
    document.getElementById("reset-form").onsubmit = async (e) => {
      e.preventDefault();
      try {
        await api.post("/auth/reset-password", { token: e.target.token.value, password: e.target.password.value });
        showToast("Password reset successful!");
        window.location.hash = "#/login";
      } catch (err) {
        showToast(err.message, "error");
      }
    };
    return;
  }

  const isReg = mode === "register";
  appRoot.innerHTML = `
    <section class="section">
      <div class="container" style="max-width:460px;">
        <form id="auth-form" class="card-panel form-stack">
          <h1 style="font-size:1.75rem;">${isReg ? "Create Account" : "Welcome Back"}</h1>
          ${
            isReg
              ? `
            <div class="form-group"><label>Full Name</label><input type="text" name="name" required class="input" /></div>
            <div class="form-group"><label>Phone</label><input type="tel" name="phone" class="input" /></div>
          `
              : ""
          }
          <div class="form-group"><label>Email</label><input type="email" name="email" required class="input" /></div>
          <div class="form-group"><label>Password</label><input type="password" name="password" required minlength="8" class="input" /></div>
          <button type="submit" class="btn btn-primary">${isReg ? "Register" : "Sign In"}</button>
          <div style="display:flex;justify-content:space-between;font-size:0.86rem;">
            <a href="#/${isReg ? "login" : "register"}" style="color:var(--terracotta);">
              ${isReg ? "Already have an account? Sign In" : "New here? Create an account"}
            </a>
            ${!isReg ? `<a href="#/forgot-password" style="color:var(--stone);">Forgot password?</a>` : ""}
          </div>
        </form>
      </div>
    </section>
  `;

  document.getElementById("auth-form").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target;
    try {
      const endpoint = isReg ? "/auth/register" : "/auth/login";
      const body = isReg
        ? { name: form.name.value, email: form.email.value, phone: form.phone.value, password: form.password.value }
        : { email: form.email.value, password: form.password.value };

      const res = await api.post(endpoint, body);
      store.user = res.data.user;
      if (res.data.token) localStorage.setItem("sc_token", res.data.token);
      updateAuthNav();

      // Merge any guest cart items into server cart
      if (store.guestCart.length > 0) {
        for (const item of store.guestCart) {
          await api
            .post("/cart/items", {
              productId: item.product._id,
              quantity: item.quantity,
              customizations: item.customizations || []
            })
            .catch(() => {});
        }
        saveGuestCart([]);
      }
      await refreshServerCart();
      showToast(isReg ? "Account created!" : "Signed in successfully!");
      window.location.hash = "#/dashboard";
    } catch (err) {
      showToast(err.message, "error");
    }
  };
}

async function renderCustomerDashboard() {
  if (!store.user) {
    window.location.hash = "#/login";
    return;
  }
  setDocumentMeta("My Account — Shayam Cafe", "Manage your orders, reservations, and profile.");

  const [ordersRes, resvRes] = await Promise.all([
    api.get("/orders/my-orders").catch(() => ({ data: { orders: [] } })),
    api.get("/reservations/my-reservations").catch(() => ({ data: { reservations: [] } }))
  ]);

  const orders = ordersRes.data.orders || [];
  const reservations = resvRes.data.reservations || [];

  appRoot.innerHTML = `
    <section class="section">
      <div class="container">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1rem;margin-bottom:2rem;">
          <div>
            <h1 class="section-title" style="margin-bottom:0.2rem;">Hello, ${store.user.name}</h1>
            <p style="color:var(--stone);">${store.user.email}</p>
          </div>
          <button type="button" class="btn btn-outline btn-sm" id="logout-btn">Sign Out</button>
        </div>

        <div class="grid-2" style="align-items:start;">
          <div class="card-panel">
            <h3 style="margin-bottom:1rem;">My Orders</h3>
            ${
              orders.length
                ? `
              <div class="table-wrap">
                <table class="data-table">
                  <thead><tr><th>Order #</th><th>Total</th><th>Status</th><th></th></tr></thead>
                  <tbody>
                    ${orders
                      .map(
                        (o) => `
                      <tr>
                        <td><strong>${o.orderNumber}</strong><br><small style="color:var(--stone);">${new Date(o.createdAt).toLocaleDateString()}</small></td>
                        <td>₹${o.pricing.grandTotal}</td>
                        <td><span class="status-pill ${o.status}">${o.status}</span></td>
                        <td><button type="button" class="btn btn-outline btn-sm js-track-order" data-id="${o._id}">Track</button></td>
                      </tr>
                    `
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>
            `
                : `<p style="color:var(--stone);">No orders yet.</p>`
            }
          </div>

          <div class="form-stack">
            <div class="card-panel">
              <h3 style="margin-bottom:1rem;">My Reservations</h3>
              ${
                reservations.length
                  ? reservations
                      .map(
                        (r) => `
                  <div style="display:flex;justify-content:space-between;align-items:center;padding:0.65rem 0;border-bottom:1px solid var(--border-soft);">
                    <div>
                      <strong>${r.date} · ${r.timeSlot}</strong>
                      <div style="font-size:0.82rem;color:var(--stone);">${r.guests} Guests · ${r.reservationCode}</div>
                    </div>
                    <div style="display:flex;gap:0.5rem;align-items:center;">
                      <span class="status-pill ${r.status}">${r.status}</span>
                      ${
                        r.status === "Pending" || r.status === "Confirmed"
                          ? `<button type="button" class="pill-btn js-cancel-resv" data-id="${r._id}">Cancel</button>`
                          : ""
                      }
                    </div>
                  </div>
                `
                      )
                      .join("")
                  : `<p style="color:var(--stone);">No reservations yet.</p>`
              }
            </div>

            <form id="profile-form" class="card-panel form-stack">
              <h3>Profile &amp; Saved Address</h3>
              <input type="text" name="name" value="${store.user.name}" required class="input" placeholder="Full Name" />
              <input type="tel" name="phone" value="${store.user.phone || ""}" class="input" placeholder="Phone" />
              <input type="text" name="street" value="${store.user.addresses?.[0]?.street || ""}" class="input" placeholder="Street Address" />
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;">
                <input type="text" name="city" value="${store.user.addresses?.[0]?.city || "Jaipur"}" class="input" placeholder="City" />
                <input type="text" name="postalCode" value="${store.user.addresses?.[0]?.postalCode || "302001"}" class="input" placeholder="Postal Code" />
              </div>
              <button type="submit" class="btn btn-primary btn-sm">Save Profile</button>
            </form>

            <form id="review-form" class="card-panel form-stack">
              <h3>Leave a Cafe Review</h3>
              <select name="rating" class="select">
                <option value="5">★★★★★ (5/5)</option>
                <option value="4">★★★★☆ (4/5)</option>
                <option value="3">★★★☆☆ (3/5)</option>
              </select>
              <textarea name="comment" rows="2" required class="textarea" placeholder="Share your experience..."></textarea>
              <button type="submit" class="btn btn-accent btn-sm">Submit Review</button>
            </form>
          </div>
        </div>
      </div>
    </section>
  `;

  document.getElementById("logout-btn").onclick = async () => {
    await api.post("/auth/logout", {}).catch(() => {});
    localStorage.removeItem("sc_token");
    store.user = null;
    updateAuthNav();
    updateCartUI();
    showToast("Signed out");
    window.location.hash = "#/";
  };

  document.getElementById("profile-form").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    try {
      const addresses = f.street.value.trim()
        ? [{ label: "Home", street: f.street.value, city: f.city.value, postalCode: f.postalCode.value, isDefault: true }]
        : [];
      const res = await api.put("/auth/profile", { name: f.name.value, phone: f.phone.value, addresses });
      store.user = res.data.user;
      updateAuthNav();
      showToast("Profile saved");
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  document.getElementById("review-form").onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post("/reviews", { rating: Number(e.target.rating.value), comment: e.target.comment.value });
      showToast("Thank you for your review!");
      e.target.reset();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  appRoot.querySelectorAll(".js-cancel-resv").forEach((btn) => {
    btn.onclick = async () => {
      try {
        await api.put(`/reservations/${btn.dataset.id}/cancel`, {});
        showToast("Reservation cancelled");
        renderCustomerDashboard();
      } catch (err) {
        showToast(err.message, "error");
      }
    };
  });

  appRoot.querySelectorAll(".js-track-order").forEach((btn) => {
    btn.onclick = async () => {
      try {
        const res = await api.get(`/orders/${btn.dataset.id}/track`);
        const o = res.data.order;
        openModal(`
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;">
            <h3>Order ${o.orderNumber}</h3>
            <button type="button" class="icon-btn" id="close-modal-btn">✕</button>
          </div>
          <p style="margin-bottom:1rem;">Current Status: <span class="status-pill ${o.status}">${o.status}</span></p>
          <ul style="list-style:none;display:flex;flex-direction:column;gap:0.65rem;">
            ${(o.statusHistory || [])
              .map(
                (h) => `
              <li style="padding:0.6rem;background:var(--cream);border-radius:6px;">
                <strong>${h.status}</strong> — <small>${new Date(h.timestamp).toLocaleString()}</small>
                <div style="font-size:0.84rem;color:var(--stone);">${h.note || ""}</div>
              </li>
            `
              )
              .join("")}
          </ul>
        `);
        document.getElementById("close-modal-btn").onclick = closeModal;
      } catch (err) {
        showToast(err.message, "error");
      }
    };
  });
}

// --- Router ---
async function router() {
  Animations.killScrollTriggers();
  const rawHash = window.location.hash.replace(/^#/, "") || "/";
  const [path, queryStr] = rawHash.split("?");
  const queryParams = new URLSearchParams(queryStr || "");

  document.querySelectorAll("[data-nav]").forEach((link) => {
    link.classList.toggle("active", link.dataset.nav === path);
  });

  if (path === "/" || path === "") await renderHome();
  else if (path === "/menu") await renderMenu(queryParams);
  else if (path === "/reservations") await renderReservations();
  else if (path === "/gallery") await renderGallery();
  else if (path === "/about") renderAbout();
  else if (path === "/contact") renderContact();
  else if (path === "/cart") await renderCartAndCheckout(false);
  else if (path === "/checkout") await renderCartAndCheckout(true);
  else if (path === "/login") renderAuthView("login", queryParams);
  else if (path === "/register") renderAuthView("register", queryParams);
  else if (path === "/forgot-password") renderAuthView("forgot", queryParams);
  else if (path === "/reset-password") renderAuthView("reset", queryParams);
  else if (path === "/dashboard") await renderCustomerDashboard();
  else await renderHome();

  Animations.animateView(appRoot);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// --- Global Event Listeners ---
document.getElementById("open-cart-btn").onclick = () => Animations.openDrawer(cartDrawer, cartOverlay);
document.getElementById("close-cart-btn").onclick = () => Animations.closeDrawer(cartDrawer, cartOverlay);
cartOverlay.onclick = () => Animations.closeDrawer(cartDrawer, cartOverlay);
modalOverlay.onclick = closeModal;

document.getElementById("mobile-toggle-btn").onclick = () => {
  document.getElementById("mobile-menu").classList.toggle("hidden");
};
document.querySelectorAll("[data-mobile-close]").forEach((el) => {
  el.addEventListener("click", () => document.getElementById("mobile-menu").classList.add("hidden"));
});

window.addEventListener("scroll", () => {
  document.getElementById("navbar").classList.toggle("scrolled", window.scrollY > 40);
});

document.getElementById("newsletter-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const res = await api.post("/newsletter", { email: e.target.email.value });
    showToast(res.message);
    e.target.reset();
  } catch (err) {
    showToast(err.message, "error");
  }
});

document.addEventListener("click", async (e) => {
  const quickAdd = e.target.closest(".js-quick-add");
  if (quickAdd) {
    const prod = store.products.find((p) => p._id === quickAdd.dataset.id);
    if (prod) await addToCart(prod, 1, []);
    return;
  }

  const openProd = e.target.closest(".js-open-product");
  if (openProd) {
    await openProductDetailsModal(openProd.dataset.slug);
    return;
  }

  const drawerQty = e.target.closest(".js-cart-qty");
  if (drawerQty) {
    await updateCartItemQty(drawerQty.dataset.id, Number(drawerQty.dataset.qty));
    return;
  }

  const drawerRem = e.target.closest(".js-cart-remove");
  if (drawerRem) {
    await removeCartItem(drawerRem.dataset.id);
    return;
  }

  if (e.target.id === "drawer-clear-cart") {
    await clearCart();
    return;
  }

  if (e.target.id === "drawer-view-cart" || e.target.id === "drawer-browse-btn") {
    Animations.closeDrawer(cartDrawer, cartOverlay);
    return;
  }

  const pageQty = e.target.closest(".js-page-qty");
  if (pageQty) {
    await updateCartItemQty(pageQty.dataset.id, Number(pageQty.dataset.qty));
    await renderCartAndCheckout(false);
    return;
  }

  const pageRem = e.target.closest(".js-page-remove");
  if (pageRem) {
    await removeCartItem(pageRem.dataset.id);
    await renderCartAndCheckout(false);
  }
});

// Init
document.getElementById("footer-year").textContent = new Date().getFullYear();
subscribe(updateCartUI);
updateCartUI();
window.addEventListener("hashchange", router);

loadBootstrapData().then(router);
