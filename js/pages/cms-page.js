import { api } from "../core/api.js";
import { initEdNavbar } from "../components/ed-navbar.js";
import { initEdFooter } from "../components/ed-footer.js";
import { escapeHtml, resolveImageUrl } from "../utils/sanitize.js";

function getPageSlug() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("slug")) return params.get("slug");
  const segs = window.location.pathname.split("/").filter(Boolean);
  return segs[0] === "p" && segs[1] ? segs[1] : segs[segs.length - 1];
}

function renderSectionBlock(sec) {
  const bg =
    sec.backgroundStyle === "sand"
      ? "background:var(--bg-secondary);"
      : sec.backgroundStyle === "dark"
      ? "background:var(--ink);color:var(--bg-primary);"
      : sec.backgroundStyle === "accent"
      ? "background:var(--accent-primary);color:var(--white);"
      : "";

  const cta = sec.primaryCtaText
    ? `<div style="margin-top:1.15rem;"><a href="${escapeHtml(sec.primaryCtaUrl || "/menu")}" class="ed-btn ed-btn-ink">${escapeHtml(sec.primaryCtaText)}</a></div>`
    : "";

  if (sec.type === "full_image" && sec.imageUrl) {
    return `
      <section class="ed-page-band" style="${bg}">
        <div class="ed-container">
          <img src="${escapeHtml(resolveImageUrl(sec.imageUrl, 1200))}" alt="${escapeHtml(sec.imageAlt || sec.heading || "")}" loading="lazy" style="width:100%;max-height:480px;object-fit:cover;border:1px solid var(--ink);" />
        </div>
      </section>
    `;
  }

  if (sec.type === "image_text") {
    return `
      <section class="ed-page-band" style="${bg}">
        <div class="ed-container ed-split-panel" style="align-items:center;">
          ${sec.imageUrl ? `<img src="${escapeHtml(resolveImageUrl(sec.imageUrl, 800))}" alt="${escapeHtml(sec.imageAlt || sec.heading || "")}" loading="lazy" style="width:100%;aspect-ratio:4/3;object-fit:cover;border:1px solid var(--ink);" />` : ""}
          <div class="ed-box" style="color:var(--ink);">
            ${sec.eyebrow ? `<span class="ed-eyebrow">${escapeHtml(sec.eyebrow)}</span>` : ""}
            ${sec.heading ? `<h2 style="font-size:1.75rem;margin-bottom:0.75rem;">${escapeHtml(sec.heading)}</h2>` : ""}
            ${sec.subtitle ? `<p style="color:var(--text-muted);margin-bottom:0.75rem;">${escapeHtml(sec.subtitle)}</p>` : ""}
            ${sec.bodyHtml ? `<div>${sec.bodyHtml}</div>` : ""}
            ${cta}
          </div>
        </div>
      </section>
    `;
  }

  const items = Array.isArray(sec.items) ? sec.items : [];
  const itemsHtml = items.length
    ? `<div style="display:grid;gap:1rem;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));margin-top:1.25rem;">
        ${items
          .map(
            (it) => `<div class="ed-box" style="color:var(--ink);">
              ${it.title || it.label || it.question ? `<h3 style="font-size:1.05rem;margin-bottom:0.35rem;">${escapeHtml(it.title || it.label || it.question)}</h3>` : ""}
              ${it.description || it.value || it.answer ? `<p style="color:var(--text-muted);font-size:0.92rem;">${escapeHtml(it.description || it.value || it.answer)}</p>` : ""}
            </div>`
          )
          .join("")}
      </div>`
    : "";

  return `
    <section class="ed-page-band" style="${bg}">
      <div class="ed-container">
        ${sec.eyebrow ? `<span class="ed-eyebrow">${escapeHtml(sec.eyebrow)}</span>` : ""}
        ${sec.heading ? `<h2 style="font-size:clamp(1.6rem,3vw,2.4rem);margin-bottom:0.65rem;">${escapeHtml(sec.heading)}</h2>` : ""}
        ${sec.subtitle ? `<p style="max-width:680px;opacity:0.88;margin-bottom:0.9rem;">${escapeHtml(sec.subtitle)}</p>` : ""}
        ${sec.bodyHtml ? `<div style="max-width:780px;line-height:1.7;">${sec.bodyHtml}</div>` : ""}
        ${itemsHtml}
        ${cta}
      </div>
    </section>
  `;
}

async function initCmsPage() {
  const slug = getPageSlug();
  await initEdNavbar(window.location.pathname);
  initEdFooter();
  const root = document.getElementById("cms-page-root");

  try {
    const res = await api.get(`/cms/pages/${encodeURIComponent(slug)}`);
    const page = res.data.page;
    document.title = `${page.title} — SHAYAM CAFE`;
    root.innerHTML = `
      <section class="ed-page-header">
        <div class="ed-container">
          <h1 class="ed-page-title">${escapeHtml(page.title)}</h1>
          ${page.description ? `<p style="color:var(--text-muted);max-width:680px;margin-top:0.6rem;">${escapeHtml(page.description)}</p>` : ""}
        </div>
      </section>
      ${(page.sections || []).map(renderSectionBlock).join("")}
    `;
  } catch {
    root.innerHTML = `
      <section class="ed-page-band">
        <div class="ed-container" style="max-width:640px;">
          <div class="ed-box">
            <h1>Page Not Found</h1>
            <p style="color:var(--text-muted);margin:0.75rem 0 1.25rem;">This page does not exist or is not published yet.</p>
            <a href="/" class="ed-btn ed-btn-ink ed-btn-sm">Return Home</a>
          </div>
        </div>
      </section>
    `;
  }
}

initCmsPage();
