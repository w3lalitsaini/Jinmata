import { api } from "../core/api.js";
import { fetchHomepageCms } from "../core/cms.js";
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

let HERO_SLIDES = [
  { src: "/images/cafe.jpg", label: "House Roast & Dining", href: "/menu?category=coffee" },
  { src: "/items/Burger.jpg", label: "Scratch Kitchen Plates", href: "/menu?category=fast-food" },
  { src: "/items/mango.jpg", label: "Cold-Pressed Juices", href: "/menu?category=juices" }
];

function applyHomepageCms(sections = []) {
  const mainEl = document.getElementById("home-main");
  if (!mainEl || !sections.length) return;

  const sectionMap = new Map(sections.map((s) => [s.sectionKey, s]));
  document.querySelectorAll("#home-main > section[data-section-key]").forEach((el) => {
    const key = el.dataset.sectionKey;
    const sec = sectionMap.get(key);
    if (!sec) {
      el.classList.add("hidden");
      return;
    }
    el.classList.remove("hidden");
    el.style.order = String(sec.displayOrder ?? 0);
  });

  const hero = sectionMap.get("hero");
  if (hero) {
    if (hero.eyebrow) document.getElementById("hero-eyebrow").textContent = hero.eyebrow;
    if (hero.heading) document.getElementById("hero-heading").textContent = hero.heading;
    if (hero.subtitle) document.getElementById("hero-subtitle").textContent = hero.subtitle;
    if (hero.customLabel) document.getElementById("hero-loc-short").textContent = hero.customLabel;
    if (hero.primaryCtaText) document.getElementById("hero-primary-cta").textContent = hero.primaryCtaText;
    if (hero.primaryCtaUrl) document.getElementById("hero-primary-cta").href = hero.primaryCtaUrl;
    if (hero.secondaryCtaText) document.getElementById("hero-secondary-cta").textContent = hero.secondaryCtaText;
    if (hero.secondaryCtaUrl) document.getElementById("hero-secondary-cta").href = hero.secondaryCtaUrl;
    if (Array.isArray(hero.images) && hero.images.length) {
      HERO_SLIDES = hero.images.map((img) => ({
        src: resolveImageUrl(img.url, 900),
        label: img.label || img.alt || "Shayam Cafe",
        href: img.linkUrl || "/menu"
      }));
      const first = HERO_SLIDES[0];
      const imgEl = document.getElementById("hero-spotlight-img");
      const labelEl = document.getElementById("hero-spotlight-label");
      const linkEl = document.getElementById("hero-spotlight-link");
      if (imgEl && first) imgEl.src = first.src;
      if (labelEl && first) labelEl.textContent = first.label;
      if (linkEl && first) linkEl.href = first.href;
    }
  }

  const brandIntro = sectionMap.get("brand_intro");
  if (brandIntro?.heading) {
    document.getElementById("brand-intro-text").textContent = brandIntro.heading;
  }

  const feat = sectionMap.get("featured_menu");
  if (feat) {
    if (feat.eyebrow) document.getElementById("featured-eyebrow").textContent = feat.eyebrow;
    if (feat.heading) document.getElementById("featured-heading").textContent = feat.heading;
    if (feat.primaryCtaText) document.getElementById("featured-cta").textContent = feat.primaryCtaText;
    if (feat.primaryCtaUrl) document.getElementById("featured-cta").href = feat.primaryCtaUrl;
  }

  const cats = sectionMap.get("categories");
  if (cats) {
    if (cats.eyebrow) document.getElementById("categories-eyebrow").textContent = cats.eyebrow;
    if (cats.heading) document.getElementById("categories-heading").textContent = cats.heading;
  }

  const about = sectionMap.get("about_preview");
  if (about) {
    if (about.eyebrow) document.getElementById("home-story-eyebrow").textContent = about.eyebrow;
    if (about.heading) document.getElementById("home-story-title").textContent = about.heading;
    if (about.description) document.getElementById("home-story-text").textContent = about.description;
    if (about.primaryCtaText) document.getElementById("home-story-cta").textContent = about.primaryCtaText;
    if (about.primaryCtaUrl) document.getElementById("home-story-cta").href = about.primaryCtaUrl;
    if (about.images?.[0]?.url) {
      document.getElementById("home-story-img").src = resolveImageUrl(about.images[0].url, 800);
      if (about.images[0].alt) document.getElementById("home-story-img").alt = about.images[0].alt;
    }
  }

  const gal = sectionMap.get("gallery_preview");
  if (gal) {
    if (gal.eyebrow) document.getElementById("home-gallery-eyebrow").textContent = gal.eyebrow;
    if (gal.heading) document.getElementById("home-gallery-heading").textContent = gal.heading;
    if (gal.primaryCtaText) document.getElementById("home-gallery-cta").textContent = gal.primaryCtaText;
    if (gal.primaryCtaUrl) document.getElementById("home-gallery-cta").href = gal.primaryCtaUrl;
  }

  const loc = sectionMap.get("location");
  if (loc) {
    if (loc.eyebrow) document.getElementById("home-loc-eyebrow").textContent = loc.eyebrow;
    if (loc.heading) document.getElementById("home-loc-heading").textContent = loc.heading;
  }

  const finalCta = sectionMap.get("final_cta");
  if (finalCta) {
    if (finalCta.heading) document.getElementById("final-cta-heading").textContent = finalCta.heading;
    if (finalCta.primaryCtaText) document.getElementById("final-cta-primary").textContent = finalCta.primaryCtaText;
    if (finalCta.primaryCtaUrl) document.getElementById("final-cta-primary").href = finalCta.primaryCtaUrl;
    if (finalCta.secondaryCtaText) document.getElementById("final-cta-secondary").textContent = finalCta.secondaryCtaText;
    if (finalCta.secondaryCtaUrl) document.getElementById("final-cta-secondary").href = finalCta.secondaryCtaUrl;
  }

  // Render optional dynamic CMS sections when enabled
  document.querySelectorAll(".js-dynamic-cms-section").forEach((n) => n.remove());
  const optionalKeys = ["special_offers", "promo_banner", "why_choose_us", "reservation_cta", "newsletter"];
  for (const key of optionalKeys) {
    const sec = sectionMap.get(key);
    if (!sec) continue;
    const altClass = sec.backgroundStyle === "sand" ? "ed-section-alt" : sec.backgroundStyle === "dark" ? "ed-manifesto" : sec.backgroundStyle === "accent" ? "ed-final-cta" : "";
    const el = document.createElement("section");
    el.className = `ed-section ${altClass} js-dynamic-cms-section`.trim();
    el.dataset.sectionKey = key;
    el.style.order = String(sec.displayOrder ?? 10);

    const cardsHtml = Array.isArray(sec.items) && sec.items.length
      ? `<div style="display:grid;gap:1rem;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));margin-top:1.5rem;">
          ${sec.items
            .map(
              (item) => `<div style="border:1px solid var(--border-ink);padding:1.25rem;background:var(--white);color:var(--ink);">
                <h3 style="font-size:1.05rem;margin-bottom:0.4rem;">${escapeHtml(item.title || "")}</h3>
                <p style="font-size:0.9rem;color:var(--text-muted);">${escapeHtml(item.description || "")}</p>
              </div>`
            )
            .join("")}
        </div>`
      : "";

    el.innerHTML = `
      <div class="ed-container">
        ${sec.eyebrow ? `<span class="ed-eyebrow">${escapeHtml(sec.eyebrow)}</span>` : ""}
        ${sec.heading ? `<h2 class="ed-section-title" style="margin-bottom:0.75rem;">${escapeHtml(sec.heading)}</h2>` : ""}
        ${sec.subtitle || sec.description ? `<p style="max-width:680px;margin-bottom:1.25rem;opacity:0.9;">${escapeHtml(sec.subtitle || sec.description)}</p>` : ""}
        ${cardsHtml}
        ${sec.primaryCtaText ? `<div style="margin-top:1.25rem;"><a href="${escapeHtml(sec.primaryCtaUrl || "/menu")}" class="ed-btn ed-btn-ink">${escapeHtml(sec.primaryCtaText)}</a></div>` : ""}
      </div>
    `;
    mainEl.appendChild(el);
  }
}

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
    const [cmsData, catRes, prodRes, revRes, galRes] = await Promise.all([
      fetchHomepageCms().catch(() => null),
      api.get("/categories"),
      api.get("/products?featured=true&limit=8"),
      api.get("/reviews").catch(() => null),
      api.get("/gallery").catch(() => null)
    ]);

    if (cmsData?.sections?.length) {
      applyHomepageCms(cmsData.sections);
    }

    const s = cmsData?.settings;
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
