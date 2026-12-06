import { api } from "../core/api.js";
import { initNavbar } from "../components/navbar.js";
import { initFooter } from "../components/footer.js";
import { renderProductCard } from "../components/product-card.js";
import { showToast } from "../components/toast.js";
import {
  addToCart,
  updateCartQuantity,
  getCartItems,
  getCartSummary,
  subscribeCart,
  captureTableFromUrl
} from "../core/cart.js";
import { debounce, escapeHtml, isCafeOpenNow } from "../utils/sanitize.js";
import { Animations } from "../core/animations.js";

let allProducts = [];
let allCategories = [];
let activeCategory = new URLSearchParams(window.location.search).get("category") || "all";
let searchController = null;

async function initMenuPage() {
  await initNavbar("/menu");
  initFooter();

  // Table QR code banner
  const tableCode = captureTableFromUrl();
  if (tableCode) {
    const banner = document.getElementById("table-qr-banner");
    banner.textContent = `Table ${tableCode} · Dine-in QR Menu`;
    banner.classList.remove("hidden");
  }

  // Opening status
  const statusPill = document.getElementById("open-status-pill");
  const openNow = isCafeOpenNow();
  statusPill.textContent = openNow ? "● Open Now · 8:00 AM – 10:30 PM" : "● Closed · Opens 8:00 AM";

  await loadInitialMenu();
  subscribeCart(refreshProductGridAndBar);
  await updateBottomCartBar();
}

async function loadInitialMenu() {
  const menuGrid = document.getElementById("menu-grid");
  try {
    const [catRes, prodRes] = await Promise.all([
      api.get("/categories"),
      api.get("/products?limit=all&availableOnly=false")
    ]);
    allCategories = catRes.data.categories || [];
    allProducts = prodRes.data.products || [];

    renderCategoryPills();
    renderPopularSection();
    await renderFilteredProducts();
  } catch (err) {
    menuGrid.innerHTML = `
      <div class="error-state" style="grid-column:1/-1;">
        <p style="margin-bottom:0.75rem;">Unable to load menu: ${escapeHtml(err.message)}</p>
        <button type="button" class="btn btn-primary btn-sm" id="retry-menu-btn">Retry</button>
      </div>
    `;
    document.getElementById("retry-menu-btn")?.addEventListener("click", loadInitialMenu);
  }
}

function renderCategoryPills() {
  const nav = document.getElementById("category-nav");
  nav.innerHTML = `
    <button type="button" class="pill-btn ${activeCategory === "all" ? "active" : ""}" data-cat="all">All Items</button>
    ${allCategories
      .map(
        (c) => `
      <button type="button" class="pill-btn ${activeCategory === c.slug ? "active" : ""}" data-cat="${escapeHtml(c.slug)}">
        ${escapeHtml(c.name)}
      </button>
    `
      )
      .join("")}
  `;

  nav.addEventListener("click", (e) => {
    const btn = e.target.closest(".pill-btn");
    if (!btn) return;
    activeCategory = btn.dataset.cat;
    nav.querySelectorAll(".pill-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    renderFilteredProducts();
  });
}

async function renderPopularSection() {
  const popular = allProducts.filter((p) => (p.isBestseller || p.isFeatured) && p.isAvailable !== false).slice(0, 4);
  const section = document.getElementById("popular-section");
  const grid = document.getElementById("popular-grid");
  if (!popular.length) {
    section.classList.add("hidden");
    return;
  }
  const cartItems = await getCartItems();
  const cartMap = new Map(cartItems.map((i) => [i.product?._id, i]));
  grid.innerHTML = popular.map((p) => renderProductCard(p, cartMap.get(p._id) || null)).join("");
  section.classList.remove("hidden");
}

async function renderFilteredProducts() {
  const search = document.getElementById("menu-search").value.trim().toLowerCase();
  const diet = document.getElementById("menu-diet").value;
  const sort = document.getElementById("menu-sort").value;

  // Use AbortController when querying backend search or filter locally if already loaded
  let list = [...allProducts];

  if (search) {
    try {
      if (searchController) searchController.abort();
      searchController = new AbortController();
      const params = new URLSearchParams({ limit: "all", search, sort });
      if (activeCategory !== "all") params.set("category", activeCategory);
      if (diet) params.set("dietaryType", diet);
      const res = await api.get(`/products?${params.toString()}`, { signal: searchController.signal });
      list = res.data.products || [];
    } catch (err) {
      if (err.name === "AbortError") return;
      list = allProducts.filter(
        (p) => p.name.toLowerCase().includes(search) || (p.description || "").toLowerCase().includes(search)
      );
    }
  } else {
    if (activeCategory !== "all") {
      list = list.filter((p) => p.category?.slug === activeCategory);
    }
    if (diet) {
      list = list.filter((p) => p.dietaryType === diet);
    }
    if (sort === "price_asc") list.sort((a, b) => a.price - b.price);
    else if (sort === "price_desc") list.sort((a, b) => b.price - a.price);
    else list.sort((a, b) => (b.popularityScore || 0) - (a.popularityScore || 0));
  }

  const catObj = allCategories.find((c) => c.slug === activeCategory);
  document.getElementById("active-category-heading").textContent =
    activeCategory === "all" ? "Complete Menu" : catObj?.name || "Menu";
  document.getElementById("menu-item-count").textContent = `${list.length} item${list.length === 1 ? "" : "s"}`;

  const grid = document.getElementById("menu-grid");
  if (!list.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">No items matched your search or filters.</div>`;
    return;
  }

  const cartItems = await getCartItems();
  const cartMap = new Map(cartItems.map((i) => [i.product?._id, i]));
  grid.innerHTML = list.map((p) => renderProductCard(p, cartMap.get(p._id) || null)).join("");
  Animations.animateCards("#menu-grid .product-card");
}

async function refreshProductGridAndBar() {
  await Promise.all([renderPopularSection(), renderFilteredProducts(), updateBottomCartBar()]);
}

async function updateBottomCartBar() {
  const { count, subtotal } = await getCartSummary();
  const bar = document.getElementById("mobile-bottom-cart");
  if (count > 0) {
    document.getElementById("sticky-cart-count").textContent = `${count} item${count === 1 ? "" : "s"}`;
    document.getElementById("sticky-cart-total").textContent = `₹${subtotal}`;
    bar.classList.remove("hidden");
  } else {
    bar.classList.add("hidden");
  }
}

document.getElementById("menu-search").addEventListener("input", debounce(renderFilteredProducts, 260));
document.getElementById("menu-diet").addEventListener("change", renderFilteredProducts);
document.getElementById("menu-sort").addEventListener("change", renderFilteredProducts);

document.addEventListener("click", async (e) => {
  const addBtn = e.target.closest(".js-add-item");
  if (addBtn) {
    const product = allProducts.find((p) => p._id === addBtn.dataset.id);
    if (!product) return;
    try {
      await addToCart(product, 1, []);
      showToast(`${product.name} added to cart`);
    } catch (err) {
      showToast(err.message, "error");
    }
    return;
  }

  const qtyBtn = e.target.closest(".js-card-qty");
  if (qtyBtn) {
    try {
      await updateCartQuantity(qtyBtn.dataset.id, Number(qtyBtn.dataset.qty));
    } catch (err) {
      showToast(err.message, "error");
    }
  }
});

initMenuPage();
