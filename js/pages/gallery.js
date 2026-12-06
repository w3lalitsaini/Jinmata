import { api } from "../core/api.js";
import { initNavbar } from "../components/navbar.js";
import { initFooter } from "../components/footer.js";
import { openModal, closeModal } from "../components/modal.js";
import { escapeHtml, resolveImageUrl } from "../utils/sanitize.js";

async function initGallery() {
  await initNavbar("/gallery");
  initFooter();

  const grid = document.getElementById("gallery-grid");

  async function load(cat = "All") {
    try {
      const res = await api.get(`/gallery?category=${encodeURIComponent(cat)}`);
      const items = res.data.items || [];
      if (!items.length) {
        grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">No gallery images in this category.</div>`;
        return;
      }
      grid.innerHTML = items
        .map(
          (g) => `
        <div class="gallery-item js-lightbox" data-url="${escapeHtml(resolveImageUrl(g.imageUrl, 1000))}" data-title="${escapeHtml(g.title)}" data-caption="${escapeHtml(g.caption || "")}">
          <img src="${escapeHtml(resolveImageUrl(g.imageUrl, 600))}" alt="${escapeHtml(g.title)}" width="400" height="300" loading="lazy" />
          <div class="gallery-caption"><strong>${escapeHtml(g.title)}</strong></div>
        </div>
      `
        )
        .join("");
    } catch (err) {
      grid.innerHTML = `<div class="error-state" style="grid-column:1/-1;">${escapeHtml(err.message)}</div>`;
    }
  }

  document.getElementById("gallery-filters").addEventListener("click", (e) => {
    const btn = e.target.closest(".pill-btn");
    if (!btn) return;
    document.querySelectorAll("#gallery-filters .pill-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    load(btn.dataset.cat);
  });

  grid.addEventListener("click", (e) => {
    const card = e.target.closest(".js-lightbox");
    if (!card) return;
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem;">
        <h3>${escapeHtml(card.dataset.title)}</h3>
        <button type="button" class="icon-btn" id="close-lb">✕</button>
      </div>
      <img src="${escapeHtml(card.dataset.url)}" alt="${escapeHtml(card.dataset.title)}" style="width:100%;max-height:70vh;object-fit:contain;border-radius:8px;" />
      <p style="margin-top:0.75rem;color:var(--stone);">${escapeHtml(card.dataset.caption)}</p>
    `);
    document.getElementById("close-lb").onclick = closeModal;
  });

  await load("All");
}

initGallery();
