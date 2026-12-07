import { api } from "../core/api.js";
import { initEdNavbar } from "../components/ed-navbar.js";
import { initEdFooter } from "../components/ed-footer.js";
import { renderEdProductCard } from "../components/ed-product-card.js";
import { openModal, closeModal } from "../components/modal.js";
import { addToCart, updateCartQuantity, getCartItems, subscribeCart } from "../core/cart.js";
import { showToast } from "../components/toast.js";
import { escapeHtml, resolveImageUrl, isCafeOpenNow } from "../utils/sanitize.js";
import { Animations } from "../core/animations.js";

let featuredProducts = [];
let reviewList = [];
let reviewIdx = 0;

const HERO_SLIDES = [
  { src: "/images/cafe.jpg", label: "House Roast & Dining", href: "/menu?category=coffee" },
  { src: "/items/Burger.jpg", label: "Scratch Kitchen Plates", href: "/menu?category=fast-food" },
  { src: "/items/mango.jpg", label: "Cold-Pressed Juices", href: "/menu?category=juices" }
];

function setupInteractiveHero() {
  const statusEl = document.getElementById("hero-live-status");
  if (statusEl) {
    statusEl.textContent = isCafeOpenNow() ? "● Open Now" : "● Opens 8:00 AM";
  }

  const imgEl = document.getElementById("hero-spotlight-img");
  const labelEl = document.getElementById("hero-spotlight-label");
  const linkEl = document.getElementById("hero-spotlight-link");
  const tabs = Array.from(document.querySelectorAll(".ed-hero-tab"));
  const frame = document.getElementById("hero-spotlight-frame");
  if (!imgEl || !tabs.length) return;

  let currentSlide = 0;
  let timer = null;

  function showSlide(index) {
    currentSlide = index;
    const s = HERO_SLIDES[index];
    tabs.forEach((t, i) => {
      const active = i === index;
      t.classList.toggle("active", active);
      t.setAttribute("aria-selected", String(active));
    });
    imgEl.style.opacity = "0.25";
    setTimeout(() => {
      imgEl.src = s.src;
      labelEl.textContent = s.label;
      linkEl.href = s.href;
      imgEl.style.opacity = "1";
    }, 140);
  }

  tabs.forEach((t) => {
    t.addEventListener("click", () => showSlide(Number(t.dataset.slide)));
  });

  const startAuto = () => {
    clearInterval(timer);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    timer = setInterval(() => showSlide((currentSlide + 1) % HERO_SLIDES.length), 5000);
  };

  frame?.addEventListener("mouseenter", () => clearInterval(timer));
  frame?.addEventListener("mouseleave", startAuto);
  startAuto();
}

async function initHome() {
  setupInteractiveHero();
  await initEdNavbar("/");
  initEdFooter();
  Animations.animateHero();

  try {
    const [settingsRes, catRes, prodRes, revRes, galRes] = await Promise.all([
      api.get("/settings").catch(() => null),
      api.get("/categories"),
      api.get("/products?featured=true&limit=8"),
      api.get("/reviews").catch(() => null),
      api.get("/gallery").catch(() => null)
    ]);

    const s = settingsRes?.data?.settings;
    if (s?.hero?.subtitle) {
      document.getElementById("hero-subtitle").textContent = s.hero.subtitle;
    }
    if (s?.about) {
      if (s.about.storyTitle) document.getElementById("home-story-title").textContent = s.about.storyTitle;
      if (s.about.storyText) document.getElementById("home-story-text").textContent = s.about.storyText;
    }
    if (s?.contact) {
      if (s.contact.openingHours) {
        document.getElementById("hero-hours-text").textContent = s.contact.openingHours;
        document.getElementById("home-loc-hours").textContent = s.contact.openingHours;
      }
      if (s.contact.address) document.getElementById("home-loc-address").textContent = s.contact.address;
      if (s.contact.businessPhone) document.getElementById("home-loc-phone").textContent = s.contact.businessPhone;
      if (s.contact.businessEmail) document.getElementById("home-loc-email").textContent = s.contact.businessEmail;
      if (s.contact.googleMapsEmbedUrl) document.getElementById("home-loc-map").src = s.contact.googleMapsEmbedUrl;
    }

    // Categories index
    const categories = catRes.data.categories || [];
    document.getElementById("home-categories-list").innerHTML = categories
      .map(
        (c, idx) => `
      <a href="/menu?category=${encodeURIComponent(c.slug)}" class="ed-cat-row">
        <div>
          <span class="ed-eyebrow" style="margin-right:0.75rem;"><span class="ed-eyebrow-num">${String(idx + 1).padStart(2, "0")}</span></span>
          <span class="ed-cat-name">${escapeHtml(c.name)}</span>
        </div>
        <span class="ed-cat-meta">${escapeHtml(c.description || "Explore →")}</span>
      </a>
    `
      )
      .join("");

    // Featured products
    featuredProducts = prodRes.data.products || [];
    await renderFeatured();
    subscribeCart(renderFeatured);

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

    // Gallery collage + Lightbox
    const galleryItems = (galRes?.data?.items || []).slice(0, 6);
    const galGrid = document.getElementById("home-gallery-grid");
    galGrid.innerHTML = galleryItems
      .map(
        (g) => `
      <div class="ed-gallery-tile js-home-lightbox" data-url="${escapeHtml(resolveImageUrl(g.imageUrl, 1000))}" data-title="${escapeHtml(g.title)}" data-caption="${escapeHtml(g.caption || "")}">
        <img src="${escapeHtml(resolveImageUrl(g.imageUrl, 600))}" alt="${escapeHtml(g.title)}" width="400" height="300" loading="lazy" />
      </div>
    `
      )
      .join("");

    galGrid.addEventListener("click", (e) => {
      const tile = e.target.closest(".js-home-lightbox");
      if (!tile) return;
      openModal(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem;">
          <h3>${escapeHtml(tile.dataset.title)}</h3>
          <button type="button" class="ed-btn ed-btn-outline ed-btn-sm" id="close-home-lb">Close</button>
        </div>
        <img src="${escapeHtml(tile.dataset.url)}" alt="${escapeHtml(tile.dataset.title)}" style="width:100%;max-height:70vh;object-fit:contain;" />
        <p style="margin-top:0.75rem;color:var(--text-muted);">${escapeHtml(tile.dataset.caption)}</p>
      `);
      document.getElementById("close-home-lb").onclick = closeModal;
    });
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
    <span class="ed-tag">${"★".repeat(r.rating)}</span>
    <p class="ed-quote-text">“${escapeHtml(r.comment)}”</p>
    <strong>${escapeHtml(r.customerName)}</strong>
  `;
}

async function renderFeatured() {
  const grid = document.getElementById("home-featured-grid");
  if (!featuredProducts.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Explore our <a href="/menu" style="color:var(--accent-primary);font-weight:700;">digital menu</a>.</div>`;
    return;
  }
  const cartItems = await getCartItems();
  const cartMap = new Map(cartItems.map((i) => [i.product?._id, i]));
  grid.innerHTML = featuredProducts.slice(0, 4).map((p) => renderEdProductCard(p, cartMap.get(p._id) || null)).join("");
}

document.addEventListener("click", async (e) => {
  const addBtn = e.target.closest(".js-add-item");
  if (addBtn) {
    const product = featuredProducts.find((p) => p._id === addBtn.dataset.id);
    if (!product) return;
    await addToCart(product, 1, []);
    showToast(`${product.name} added to bag`);
    return;
  }
  const qtyBtn = e.target.closest(".js-card-qty");
  if (qtyBtn) {
    await updateCartQuantity(qtyBtn.dataset.id, Number(qtyBtn.dataset.qty));
  }
});

initHome();
