import { api } from "../core/api.js";
import { initEdNavbar } from "../components/ed-navbar.js";
import { initEdFooter } from "../components/ed-footer.js";
import { escapeHtml } from "../utils/sanitize.js";

function resolveLegalSlug() {
  const path = window.location.pathname.replace(/\/+$/, "").replace(/\.html$/, "");
  const seg = path.split("/").filter(Boolean).pop() || "privacy-policy";
  return seg;
}

async function initLegalPage() {
  const slug = resolveLegalSlug();
  await initEdNavbar(`/${slug}`);
  initEdFooter();

  const article = document.getElementById("legal-article");
  if (!article) return;

  try {
    const res = await api.get(`/cms/legal/${encodeURIComponent(slug)}`);
    const page = res.data.page;
    if (!page) return;

    document.title = page.seo?.seoTitle || `${page.title} — SHAYAM CAFE`;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && (page.seo?.metaDescription || page.shortDescription)) {
      metaDesc.setAttribute("content", page.seo?.metaDescription || page.shortDescription);
    }

    const updated = page.lastUpdatedAt ? new Date(page.lastUpdatedAt).toLocaleDateString("en-IN", { dateStyle: "medium" }) : "";
    const effective = page.effectiveDate ? new Date(page.effectiveDate).toLocaleDateString("en-IN", { dateStyle: "medium" }) : "";

    article.innerHTML = `
      <span class="ed-eyebrow">LEGAL · v${Number(page.version || 1)}</span>
      <h1 style="font-size:2.2rem;">${escapeHtml(page.title)}</h1>
      ${page.shortDescription ? `<p style="color:var(--text-muted);font-size:1.02rem;">${escapeHtml(page.shortDescription)}</p>` : ""}
      <div style="display:flex;gap:1.25rem;flex-wrap:wrap;font-size:0.82rem;color:var(--text-muted);padding-bottom:0.75rem;border-bottom:1px solid var(--border-ink);">
        ${effective ? `<span><strong>Effective:</strong> ${escapeHtml(effective)}</span>` : ""}
        ${updated ? `<span><strong>Last Updated:</strong> ${escapeHtml(updated)}</span>` : ""}
      </div>
      <div class="ed-legal-body" style="display:flex;flex-direction:column;gap:0.85rem;line-height:1.7;">
        ${page.contentHtml || ""}
      </div>
    `;
  } catch {
    if (!article.innerHTML.trim()) {
      article.innerHTML = `
        <span class="ed-eyebrow">LEGAL</span>
        <h1 style="font-size:2rem;">Policy Not Available</h1>
        <p style="color:var(--text-muted);">This policy page is currently unavailable or in draft mode.</p>
        <a href="/" class="ed-btn ed-btn-outline ed-btn-sm" style="width:fit-content;">Return Home</a>
      `;
    }
  }
}

initLegalPage();
