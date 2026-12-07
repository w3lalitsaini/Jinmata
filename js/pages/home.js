import { api } from "../core/api.js";
import { initNavbar } from "../components/navbar.js";
import { initFooter } from "../components/footer.js";
import { renderProductCard } from "../components/product-card.js";
import { addToCart, updateCartQuantity, getCartItems, subscribeCart } from "../core/cart.js";
import { showToast } from "../components/toast.js";
import { escapeHtml, resolveImageUrl } from "../utils/sanitize.js";
import { Animations } from "../core/animations.js";

let featuredProducts = [];
let reviewList = [];
let reviewIdx = 0;

async function initHome() {
  await initNavbar("/");
  initFooter();
  Animations.animateHero();

  try {
    const [settingsRes, prodRes, offersRes, revRes, galRes] = await Promise.all([
      api.get("/settings").catch(() => null),
      api.get("/products?featured=true&limit=8"),
      api.get("/offers").catch(() => null),
      api.get("/reviews").catch(() => null),
      api.get("/gallery").catch(() => null)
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
    if (s?.contact) {
      if (s.contact.openingHours) {
        document.getElementById("hero-hours-note").textContent = `Open: ${s.contact.openingHours}`;
        document.getElementById("home-loc-hours").textContent = s.contact.openingHours;
      }
      if (s.contact.address) document.getElementById("home-loc-address").textContent = s.contact.address;
      if (s.contact.businessPhone) document.getElementById("home-loc-phone").textContent = s.contact.businessPhone;
      if (s.contact.googleMapsEmbedUrl) document.getElementById("home-loc-map").src = s.contact.googleMapsEmbedUrl;
    }

    featuredProducts = prodRes.data.products || [];
    await renderFeatured();
    subscribeCart(renderFeatured);

    // Active DB offers
    const offers = offersRes?.data?.offers || [];
    if (offers.length) {
      document.getElementById("home-offers-section").classList.remove("hidden");
      document.getElementById("home-offers-grid").innerHTML = offers
        .map(
          (o) => `
        <div class="card-panel">
          <span class="badge badge-special">${escapeHtml(o.code)}</span>
          <h3 style="margin:0.65rem 0 0.35rem;">${o.discountType === "percentage" ? `${o.discountValue}% Off` : `₹${o.discountValue} Off`}</h3>
          <p style="font-size:0.9rem;color:var(--stone);">${escapeHtml(o.description || `Minimum order ₹${o.minOrderValue}`)}</p>
        </div>
      `
        )
        .join("");
    }

    // Verified reviews carousel
    reviewList = revRes?.data?.reviews || [];
    if (reviewList.length) {
      document.getElementById("home-reviews-section").classList.remove("hidden");
      renderReviewSlide();
      document.getElementById("prev-review-btn").onclick = () => {
        reviewIdx = (reviewIdx - 1 + reviewList.length) % reviewList.length;
        renderReviewSlide();
      };
      document.getElementById("next-review-btn").onclick = () => {
        reviewIdx = (reviewIdx + 1) % reviewList.length;
        renderReviewSlide();
      };
    }

    // Gallery preview
    const galleryItems = (galRes?.data?.items || []).slice(0, 6);
    document.getElementById("home-gallery-grid").innerHTML = galleryItems
      .map(
        (g) => `
      <a href="/gallery" class="gallery-item">
        <img src="${escapeHtml(resolveImageUrl(g.imageUrl, 600))}" alt="${escapeHtml(g.title)}" width="400" height="300" loading="lazy" />
        <div class="gallery-caption"><strong>${escapeHtml(g.title)}</strong></div>
      </a>
    `
      )
      .join("");
  } catch (err) {
    document.getElementById("home-featured-grid").innerHTML = `
      <div class="error-state" style="grid-column:1/-1;">Unable to load menu: ${escapeHtml(err.message)}</div>
    `;
  }
}

function renderReviewSlide() {
  const r = reviewList[reviewIdx];
  if (!r) return;
  document.getElementById("testimonial-slide").innerHTML = `
    <div style="color:var(--peach);font-size:1.1rem;margin-bottom:0.5rem;">${"★".repeat(r.rating)}</div>
    <p style="font-style:italic;font-size:1.05rem;margin-bottom:0.75rem;">“${escapeHtml(r.comment)}”</p>
    <strong>${escapeHtml(r.customerName)}</strong>
  `;
}

async function renderFeatured() {
  const grid = document.getElementById("home-featured-grid");
  if (!featuredProducts.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Explore our <a href="/menu" style="color:var(--terracotta);font-weight:600;">digital menu</a>.</div>`;
    return;
  }
  const cartItems = await getCartItems();
  const cartMap = new Map(cartItems.map((i) => [i.product?._id, i]));
  grid.innerHTML = featuredProducts.slice(0, 4).map((p) => renderProductCard(p, cartMap.get(p._id) || null)).join("");
}

document.addEventListener("click", async (e) => {
  const addBtn = e.target.closest(".js-add-item");
  if (addBtn) {
    const product = featuredProducts.find((p) => p._id === addBtn.dataset.id);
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
