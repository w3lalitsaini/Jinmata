import { api } from "../core/api.js";
import { initNavbar } from "../components/navbar.js";
import { initFooter } from "../components/footer.js";
import { renderProductCard } from "../components/product-card.js";
import { addToCart, updateCartQuantity, getCartItems, subscribeCart } from "../core/cart.js";
import { showToast } from "../components/toast.js";
import { escapeHtml } from "../utils/sanitize.js";
import { Animations } from "../core/animations.js";

let homeProducts = [];

async function initHome() {
  await initNavbar("/");
  initFooter();
  Animations.animateHero();

  try {
    const [settingsRes, catRes, prodRes, revRes] = await Promise.all([
      api.get("/settings").catch(() => null),
      api.get("/categories"),
      api.get("/products?special=true&limit=8"),
      api.get("/reviews").catch(() => null)
    ]);

    const s = settingsRes?.data?.settings;
    if (s?.hero) {
      if (s.hero.badge) document.getElementById("hero-badge").textContent = s.hero.badge;
      if (s.hero.title) document.getElementById("hero-title").textContent = s.hero.title;
      if (s.hero.subtitle) document.getElementById("hero-subtitle").textContent = s.hero.subtitle;
    }
    if (s?.about) {
      if (s.about.storyTitle) document.getElementById("home-story-title").textContent = s.about.storyTitle;
      if (s.about.storyText) document.getElementById("home-story-text").textContent = s.about.storyText;
    }

    const categories = catRes.data.categories || [];
    document.getElementById("home-categories-grid").innerHTML = categories
      .map(
        (c) => `
      <a href="/menu?category=${encodeURIComponent(c.slug)}" class="card-panel" style="text-align:center;">
        <h3 style="color:var(--espresso);margin-bottom:0.3rem;">${escapeHtml(c.name)}</h3>
        <p style="font-size:0.86rem;color:var(--stone);">${escapeHtml(c.description || "Explore selection")}</p>
      </a>
    `
      )
      .join("");

    homeProducts = prodRes.data.products || [];
    await renderSpecials();
    subscribeCart(renderSpecials);

    const reviews = revRes?.data?.reviews || [];
    const revSection = document.getElementById("home-reviews-section");
    if (reviews.length) {
      revSection.classList.remove("hidden");
      document.getElementById("home-reviews-grid").innerHTML = reviews
        .slice(0, 3)
        .map(
          (r) => `
        <article class="card-panel">
          <div style="color:var(--peach);margin-bottom:0.4rem;">${"★".repeat(r.rating)}</div>
          <p style="font-style:italic;margin-bottom:0.65rem;">“${escapeHtml(r.comment)}”</p>
          <strong>${escapeHtml(r.customerName)}</strong>
        </article>
      `
        )
        .join("");
    } else {
      revSection.classList.add("hidden");
    }
  } catch (err) {
    document.getElementById("home-specials-grid").innerHTML = `
      <div class="error-state" style="grid-column:1/-1;">Unable to load specials: ${escapeHtml(err.message)}</div>
    `;
  }
}

async function renderSpecials() {
  const grid = document.getElementById("home-specials-grid");
  if (!homeProducts.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Explore our full <a href="/menu" style="color:var(--terracotta);font-weight:600;">digital menu</a>.</div>`;
    return;
  }
  const cartItems = await getCartItems();
  const cartMap = new Map(cartItems.map((i) => [i.product?._id, i]));
  grid.innerHTML = homeProducts.slice(0, 4).map((p) => renderProductCard(p, cartMap.get(p._id) || null)).join("");
}

document.addEventListener("click", async (e) => {
  const addBtn = e.target.closest(".js-add-item");
  if (addBtn) {
    const product = homeProducts.find((p) => p._id === addBtn.dataset.id);
    if (!product) return;
    await addToCart(product, 1, []);
    showToast(`${product.name} added to cart`);
    return;
  }
  const qtyBtn = e.target.closest(".js-card-qty");
  if (qtyBtn) {
    await updateCartQuantity(qtyBtn.dataset.id, Number(qtyBtn.dataset.qty));
  }
});

initHome();
