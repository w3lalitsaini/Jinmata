import { api } from "../core/api.js";
import { initEdNavbar } from "../components/ed-navbar.js";
import { initEdFooter } from "../components/ed-footer.js";
import { openModal, closeModal } from "../components/modal.js";
import { escapeHtml, resolveImageUrl } from "../utils/sanitize.js";

async function initGallery() {
  await initEdNavbar("/gallery");
  initEdFooter();

  const grid = document.getElementById("gallery-grid");
  const filtersEl = document.getElementById("gallery-filters");
  let currentItems = [];
  let activeLightboxIndex = -1;

  function renderFilterPills(categories = [], selected = "All") {
    const names = ["All", ...categories.map((c) => c.name)];
    filtersEl.innerHTML = names
      .map(
        (name) =>
          `<button type="button" class="pill-btn ${name === selected ? "active" : ""}" data-cat="${escapeHtml(name)}">${escapeHtml(name)}</button>`
      )
      .join("");
  }

  function showLightboxAt(index) {
    if (!currentItems.length) return;
    activeLightboxIndex = (index + currentItems.length) % currentItems.length;
    const item = currentItems[activeLightboxIndex];
    const url = resolveImageUrl(item.imageUrl, 1200);
    const alt = item.altText || item.title;
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem;gap:0.75rem;">
        <div>
          <h3>${escapeHtml(item.title)}</h3>
          <span style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(item.category)}</span>
        </div>
        <div style="display:flex;gap:0.4rem;">
          <button type="button" class="ed-btn ed-btn-outline ed-btn-sm" id="lb-prev" aria-label="Previous image">←</button>
          <button type="button" class="ed-btn ed-btn-outline ed-btn-sm" id="lb-next" aria-label="Next image">→</button>
          <button type="button" class="ed-btn ed-btn-ink ed-btn-sm" id="close-lb" aria-label="Close lightbox">✕</button>
        </div>
      </div>
      <img src="${escapeHtml(url)}" alt="${escapeHtml(alt)}" style="width:100%;max-height:70vh;object-fit:contain;border-radius:8px;" />
      ${item.caption ? `<p style="margin-top:0.75rem;font-weight:500;">${escapeHtml(item.caption)}</p>` : ""}
      ${item.description ? `<p style="margin-top:0.35rem;color:var(--text-muted);font-size:0.9rem;">${escapeHtml(item.description)}</p>` : ""}
    `);
    document.getElementById("close-lb").onclick = closeModal;
    document.getElementById("lb-prev").onclick = () => showLightboxAt(activeLightboxIndex - 1);
    document.getElementById("lb-next").onclick = () => showLightboxAt(activeLightboxIndex + 1);
  }

  async function load(cat = "All", renderCats = false) {
    try {
      const res = await api.get(`/cms/gallery?category=${encodeURIComponent(cat)}`).catch(() =>
        api.get(`/gallery?category=${encodeURIComponent(cat)}`)
      );
      currentItems = res.data.items || [];
      if (renderCats && Array.isArray(res.data.categories) && res.data.categories.length) {
        renderFilterPills(res.data.categories, cat);
      }
      if (!currentItems.length) {
        grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">No gallery images in this category.</div>`;
        return;
      }
      grid.innerHTML = currentItems
        .map(
          (g, idx) => `
        <div class="ed-gallery-card js-lightbox" data-idx="${idx}" tabindex="0" role="button" aria-label="Open ${escapeHtml(g.title)}">
          <img src="${escapeHtml(resolveImageUrl(g.imageUrl, 600))}" alt="${escapeHtml(g.altText || g.title)}" width="400" height="300" loading="lazy" />
          <div class="ed-gallery-cap">${g.isFeatured ? "★ " : ""}${escapeHtml(g.title)}</div>
        </div>
      `
        )
        .join("");
    } catch (err) {
      grid.innerHTML = `<div class="error-state" style="grid-column:1/-1;">${escapeHtml(err.message)}</div>`;
    }
  }

  filtersEl.addEventListener("click", (e) => {
    const btn = e.target.closest(".pill-btn");
    if (!btn) return;
    filtersEl.querySelectorAll(".pill-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    load(btn.dataset.cat, false);
  });

  grid.addEventListener("click", (e) => {
    const card = e.target.closest(".js-lightbox");
    if (!card) return;
    showLightboxAt(Number(card.dataset.idx));
  });

  grid.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const card = e.target.closest(".js-lightbox");
    if (!card) return;
    e.preventDefault();
    showLightboxAt(Number(card.dataset.idx));
  });

  await load("All", true);
}

initGallery();
