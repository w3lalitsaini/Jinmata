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
let vegOnly = false;
let loadController = null;

async function initMenuPage() {
  const tableCode = captureTableFromUrl();
  if (tableCode) {
    const banner = document.getElementById("table-qr-banner");
    if (banner) {
      banner.textContent = `Table ${tableCode}`;
      banner.classList.remove("hidden");
    }
  }

  const statusPill = document.getElementById("open-status-pill");
  if (statusPill) {
    const openNow = isCafeOpenNow();
    statusPill.textContent = openNow ? "● Open Now" : "● Closed · Opens 8 AM";
  }

  await Promise.all([
    initNavbar("/menu"),
    loadInitialMenu()
  ]);
  initFooter();

  subscribeCart(onCartUpdated);
  await updateBottomCartBar();

  document.getElementById("menu-search")?.addEventListener("input", debounce(() => renderFilteredProducts(false), 180));
  document.getElementById("menu-sort")?.addEventListener("change", () => renderFilteredProducts(false));

  document.getElementById("veg-toggle-btn")?.addEventListener("click", (e) => {
    const btn = e.currentTarget;
    vegOnly = !vegOnly;
    btn.classList.toggle("active", vegOnly);
    btn.setAttribute("aria-pressed", String(vegOnly));
    renderFilteredProducts(false);
  });
}

async function loadInitialMenu() {
  const menuGrid = document.getElementById("menu-grid");
  if (loadController) loadController.abort();
  loadController = new AbortController();

  try {
    const [catRes, prodRes] = await Promise.all([
      api.get("/categories", { signal: loadController.signal }),
      api.get("/products?limit=all&availableOnly=false", { signal: loadController.signal })
    ]);
    allCategories = catRes.data.categories || [];
    allProducts = prodRes.data.products || [];

    renderCategoryPills();
    await renderFilteredProducts(true);
  } catch (err) {
    if (err.name === "AbortError") return;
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
  const countByCat = {};
  for (const p of allProducts) {
    const slug = p.category?.slug;
    if (slug) countByCat[slug] = (countByCat[slug] || 0) + 1;
  }

  nav.innerHTML = `
    <button type="button" class="pill-btn ${activeCategory === "all" ? "active" : ""}" data-cat="all">
      All (${allProducts.length})
    </button>
    ${allCategories
      .map(
        (c) => `
      <button type="button" class="pill-btn ${activeCategory === c.slug ? "active" : ""}" data-cat="${escapeHtml(c.slug)}">
        ${escapeHtml(c.name)} (${countByCat[c.slug] || 0})
      </button>
    `
      )
      .join("")}
  `;

  nav.onclick = (e) => {
    const btn = e.target.closest(".pill-btn");
    if (!btn) return;
    activeCategory = btn.dataset.cat;
    nav.querySelectorAll(".pill-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    renderFilteredProducts(false);
  };
}

async function renderFilteredProducts(shouldAnimate = false) {
  const search = document.getElementById("menu-search").value.trim().toLowerCase();
  const sort = document.getElementById("menu-sort").value;

  let list = allProducts.filter((p) => {
    if (activeCategory !== "all" && p.category?.slug !== activeCategory) return false;
    if (vegOnly && p.dietaryType !== "veg" && p.dietaryType !== "vegan") return false;
    if (search) {
      const haystack = `${p.name} ${p.description || ""} ${p.category?.name || ""}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });

  if (sort === "price_asc") list.sort((a, b) => a.price - b.price);
  else if (sort === "price_desc") list.sort((a, b) => b.price - a.price);
  else list.sort((a, b) => (b.popularityScore || 0) - (a.popularityScore || 0));

  const catObj = allCategories.find((c) => c.slug === activeCategory);
  document.getElementById("active-category-heading").textContent =
    activeCategory === "all" ? "Complete Menu" : catObj?.name || "Menu";
  document.getElementById("menu-item-count").textContent = `${list.length} item${list.length === 1 ? "" : "s"}`;

  const grid = document.getElementById("menu-grid");
  if (!list.length) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1;">
        <p style="margin-bottom:0.75rem;">No menu items matched your filters.</p>
        <button type="button" class="btn btn-outline btn-sm" id="reset-menu-filters">Reset Filters</button>
      </div>
    `;
    document.getElementById("reset-menu-filters")?.addEventListener("click", () => {
      document.getElementById("menu-search").value = "";
      vegOnly = false;
      document.getElementById("veg-toggle-btn").classList.remove("active");
      document.getElementById("veg-toggle-btn").setAttribute("aria-pressed", "false");
      activeCategory = "all";
      renderCategoryPills();
      renderFilteredProducts(false);
    });
    return;
  }

  const cartItems = await getCartItems();
  const cartMap = new Map(cartItems.map((i) => [i.product?._id, i]));
  grid.innerHTML = list.map((p) => renderProductCard(p, cartMap.get(p._id) || null)).join("");

  if (shouldAnimate) {
    Animations.animateCards("#menu-grid .product-card");
  }
}

async function onCartUpdated() {
  await Promise.all([renderFilteredProducts(false), updateBottomCartBar()]);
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

document.addEventListener("click", async (e) => {
  const addBtn = e.target.closest(".js-add-item");
  if (addBtn) {
    const product = allProducts.find((p) => p._id === addBtn.dataset.id);
    if (!product || addBtn.disabled) return;
    addBtn.disabled = true;
    try {
      await addToCart(product, 1, []);
      showToast(`${product.name} added to cart`);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      addBtn.disabled = false;
    }
    return;
  }

  const qtyBtn = e.target.closest(".js-card-qty");
  if (qtyBtn) {
    if (qtyBtn.disabled) return;
    qtyBtn.disabled = true;
    try {
      await updateCartQuantity(qtyBtn.dataset.id, Number(qtyBtn.dataset.qty));
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      qtyBtn.disabled = false;
    }
  }
});

initMenuPage();
