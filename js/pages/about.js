import { api } from "../core/api.js";
import { initEdNavbar } from "../components/ed-navbar.js";
import { initEdFooter } from "../components/ed-footer.js";
import { escapeHtml, resolveImageUrl } from "../utils/sanitize.js";

async function initAbout() {
  await initEdNavbar("/about");
  initEdFooter();
  try {
    const res = await api.get("/cms/about");
    const about = res.data.about;
    if (!about) return;

    if (about.hero?.eyebrow) document.getElementById("about-eyebrow").textContent = about.hero.eyebrow;
    if (about.hero?.heading) document.getElementById("about-title").textContent = about.hero.heading;
    if (about.hero?.description) document.getElementById("about-hero-desc").textContent = about.hero.description;
    if (about.introTitle) document.getElementById("about-intro-title").textContent = about.introTitle;
    if (about.storyText) document.getElementById("about-story").textContent = about.storyText;
    if (about.philosophyText) document.getElementById("about-philosophy").textContent = about.philosophyText;

    const storyImg = document.getElementById("about-story-img");
    if (storyImg && about.storyImage) {
      storyImg.src = resolveImageUrl(about.storyImage, 900);
      if (about.storyImageAlt) storyImg.alt = about.storyImageAlt;
    }

    const blocks = [];

    if (about.mission || about.vision || about.values?.length) {
      blocks.push(`
        <section class="ed-page-band" style="background:var(--bg-secondary);border-top:1px solid var(--border-ink);">
          <div class="ed-container" style="display:grid;gap:1.25rem;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));">
            ${about.mission ? `<div class="ed-box"><h3>Mission</h3><p style="color:var(--text-muted);margin-top:0.5rem;">${escapeHtml(about.mission)}</p></div>` : ""}
            ${about.vision ? `<div class="ed-box"><h3>Vision</h3><p style="color:var(--text-muted);margin-top:0.5rem;">${escapeHtml(about.vision)}</p></div>` : ""}
            ${(about.values || [])
              .map(
                (v) => `<div class="ed-box"><h3>${escapeHtml(v.title)}</h3><p style="color:var(--text-muted);margin-top:0.5rem;">${escapeHtml(v.description || "")}</p></div>`
              )
              .join("")}
          </div>
        </section>
      `);
    }

    if (about.foodPhilosophy || about.cafeExperience || about.highlights?.length) {
      blocks.push(`
        <section class="ed-page-band" style="border-top:1px solid var(--border-ink);">
          <div class="ed-container" style="display:grid;gap:1.5rem;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));">
            ${about.foodPhilosophy ? `<div class="ed-box"><h3>Food Philosophy</h3><p style="color:var(--text-muted);margin-top:0.5rem;">${escapeHtml(about.foodPhilosophy)}</p></div>` : ""}
            ${about.cafeExperience ? `<div class="ed-box"><h3>Cafe Experience</h3><p style="color:var(--text-muted);margin-top:0.5rem;">${escapeHtml(about.cafeExperience)}</p></div>` : ""}
            ${
              about.highlights?.length
                ? `<div class="ed-box"><h3>Highlights</h3><ul style="margin-top:0.5rem;padding-left:1.1rem;color:var(--text-muted);">${about.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join("")}</ul></div>`
                : ""
            }
          </div>
        </section>
      `);
    }

    if (about.stats?.length) {
      blocks.push(`
        <section class="ed-page-band" style="background:var(--ink);color:var(--bg-primary);">
          <div class="ed-container" style="display:grid;gap:1.25rem;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));text-align:center;">
            ${about.stats
              .map(
                (s) => `<div><div style="font-family:'Space Grotesk',sans-serif;font-size:2.1rem;font-weight:700;color:var(--accent-secondary);">${escapeHtml(s.value)}</div><div style="font-size:0.86rem;opacity:0.85;">${escapeHtml(s.label)}</div></div>`
              )
              .join("")}
          </div>
        </section>
      `);
    }

    if (about.timeline?.length) {
      blocks.push(`
        <section class="ed-page-band" style="border-top:1px solid var(--border-ink);">
          <div class="ed-container">
            <h2 style="font-size:1.85rem;margin-bottom:1.25rem;">Our Journey</h2>
            <div style="display:grid;gap:1rem;">
              ${about.timeline
                .map(
                  (t) => `<div class="ed-box" style="display:flex;gap:1.25rem;flex-wrap:wrap;align-items:center;">
                    <span class="ed-tag">${escapeHtml(t.year)}</span>
                    <div style="flex:1;min-width:220px;">
                      <h3 style="font-size:1.1rem;">${escapeHtml(t.title)}</h3>
                      <p style="color:var(--text-muted);margin-top:0.25rem;">${escapeHtml(t.description || "")}</p>
                    </div>
                  </div>`
                )
                .join("")}
            </div>
          </div>
        </section>
      `);
    }

    if (about.team?.length) {
      blocks.push(`
        <section class="ed-page-band" style="background:var(--bg-secondary);border-top:1px solid var(--border-ink);">
          <div class="ed-container">
            <h2 style="font-size:1.85rem;margin-bottom:1.25rem;">Meet the Team</h2>
            <div style="display:grid;gap:1.25rem;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));">
              ${about.team
                .map(
                  (m) => `<div class="ed-box">
                    ${m.image ? `<img src="${escapeHtml(resolveImageUrl(m.image, 500))}" alt="${escapeHtml(m.imageAlt || m.name)}" loading="lazy" style="width:100%;aspect-ratio:4/3;object-fit:cover;margin-bottom:0.75rem;border:1px solid var(--border-ink);" />` : ""}
                    <h3 style="font-size:1.1rem;">${escapeHtml(m.name)}</h3>
                    <div style="font-size:0.82rem;color:var(--accent-primary);font-weight:600;margin-bottom:0.4rem;">${escapeHtml(m.role)}</div>
                    <p style="font-size:0.88rem;color:var(--text-muted);">${escapeHtml(m.bio || "")}</p>
                  </div>`
                )
                .join("")}
            </div>
          </div>
        </section>
      `);
    }

    if (about.cta?.heading) {
      blocks.push(`
        <section class="ed-page-band" style="background:var(--accent-primary);color:var(--white);text-align:center;">
          <div class="ed-container">
            <h2 style="font-size:2rem;margin-bottom:0.65rem;">${escapeHtml(about.cta.heading)}</h2>
            ${about.cta.description ? `<p style="max-width:600px;margin:0 auto 1.25rem;opacity:0.92;">${escapeHtml(about.cta.description)}</p>` : ""}
            <div style="display:flex;gap:0.75rem;justify-content:center;flex-wrap:wrap;">
              ${about.cta.primaryText ? `<a href="${escapeHtml(about.cta.primaryUrl || "/menu")}" class="ed-btn ed-btn-ink">${escapeHtml(about.cta.primaryText)}</a>` : ""}
              ${about.cta.secondaryText ? `<a href="${escapeHtml(about.cta.secondaryUrl || "/reservation")}" class="ed-btn ed-btn-outline" style="border-color:var(--white);color:var(--white);">${escapeHtml(about.cta.secondaryText)}</a>` : ""}
            </div>
          </div>
        </section>
      `);
    }

    document.getElementById("about-dynamic-sections").innerHTML = blocks.join("");
  } catch {
    // Keep default copy
  }
}

initAbout();
