import { api } from "../core/api.js";
import { showToast } from "./toast.js";
import { escapeHtml, resolveImageUrl } from "../utils/sanitize.js";

const SOCIAL_ICONS = {
  instagram: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1"/></svg>`,
  facebook: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>`,
  youtube: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z"/><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"/></svg>`,
  whatsapp: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`,
  twitter: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 4l16 16M20 4L4 20"/></svg>`,
  x: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 4l16 16M20 4L4 20"/></svg>`,
  linkedin: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/></svg>`,
  pinterest: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M8 20l4-9m-2-3a3 3 0 1 1 5 2c0 2-2 4-3 4"/></svg>`,
  link: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`
};

function renderLinkList(links = []) {
  return links
    .map((l) => {
      const attrs = l.openNewTab ? ` target="_blank" rel="noopener noreferrer"` : "";
      return `<li><a href="${escapeHtml(l.url)}"${attrs}>${escapeHtml(l.label)}</a></li>`;
    })
    .join("");
}

export async function initEdFooter() {
  const mount = document.getElementById("site-footer");
  if (!mount) return;

  mount.innerHTML = `
    <footer class="ed-footer">
      <div class="ed-container">
        <div class="ed-footer-grid">
          <div>
            <div id="footer-brand-mark" class="ed-wordmark" style="color:var(--bg-primary);font-size:1.65rem;margin-bottom:0.85rem;">
              SHAYAM <span class="ed-wordmark-dot"></span>
            </div>
            <p id="footer-brand-desc" style="font-size:0.9rem;color:rgba(245,241,232,0.74);max-width:300px;margin-bottom:0.5rem;">
              Contemporary neighborhood cafe serving single-origin coffee, cold-pressed juices, and freshly prepared plates.
            </p>
            <div id="footer-social-links" class="ed-social-row"></div>
          </div>
          <div>
            <h3>Navigate</h3>
            <ul id="footer-quick-links">
              <li><a href="/">Home</a></li>
              <li><a href="/menu">Digital Menu</a></li>
              <li><a href="/reservation">Reservations</a></li>
              <li><a href="/track-order">Track Order</a></li>
              <li><a href="/about">Our Story</a></li>
              <li><a href="/gallery">Gallery</a></li>
              <li><a href="/contact">Contact</a></li>
            </ul>
          </div>
          <div>
            <h3>Visit</h3>
            <ul id="footer-visit-list">
              <li>Near CLC, Piprali Road, Sikar, Rajasthan 332001</li>
              <li>9887374746</li>
              <li>hello@shayamcafe.com</li>
              <li>Mon - Sun: 8:00 AM - 10:30 PM</li>
            </ul>
          </div>
          <div>
            <h3>Support &amp; Legal</h3>
            <ul id="footer-support-links" style="margin-bottom:1rem;">
              <li><a href="/privacy-policy">Privacy Policy</a></li>
              <li><a href="/terms">Terms &amp; Conditions</a></li>
              <li><a href="/refund-policy">Refund Policy</a></li>
            </ul>
            <div id="footer-newsletter-wrap">
              <p id="footer-nl-heading" style="font-size:0.82rem;font-weight:700;margin-bottom:0.2rem;"></p>
              <p id="footer-nl-desc" style="font-size:0.8rem;color:rgba(245,241,232,0.68);margin-bottom:0.5rem;"></p>
              <form id="footer-newsletter-form" class="ed-footer-newsletter">
                <label for="newsletter-email" class="sr-only">Email address</label>
                <input id="newsletter-email" type="email" name="email" placeholder="Your email" required class="input" />
                <button type="submit" class="ed-btn ed-btn-accent ed-btn-sm">Join</button>
              </form>
            </div>
          </div>
        </div>
        <div id="footer-external-platforms" class="ed-platforms-bar hidden"></div>
        <div class="ed-footer-bottom">
          <span>© ${new Date().getFullYear()} <span id="footer-brand-copy">SHAYAM CAFE. All rights reserved.</span></span>
          <span id="footer-location-label">Sikar, Rajasthan</span>
        </div>
      </div>
    </footer>
  `;

  let nlSuccessMsg = "";
  let nlErrorMsg = "";

  document.getElementById("footer-newsletter-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    const orig = btn.textContent;
    btn.disabled = true;
    btn.textContent = "...";
    try {
      const res = await api.post("/newsletter", { email: e.target.email.value });
      showToast(nlSuccessMsg || res.message);
      e.target.reset();
    } catch (err) {
      showToast(nlErrorMsg || err.message, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = orig;
    }
  });

  try {
    const res = await api.get("/cms/footer");
    const { footer, brandName, darkLogoUrl, contact, socialLinks = [], externalPlatforms = [] } = res.data;

    if (darkLogoUrl) {
      document.getElementById("footer-brand-mark").innerHTML = `<img src="${escapeHtml(resolveImageUrl(darkLogoUrl, 300))}" alt="${escapeHtml(brandName || "Shayam Cafe")}" style="height:32px;width:auto;" />`;
    } else if (brandName) {
      document.getElementById("footer-brand-mark").innerHTML = `${escapeHtml(brandName.toUpperCase())} <span class="ed-wordmark-dot"></span>`;
    }

    if (footer?.brandDescription) {
      document.getElementById("footer-brand-desc").textContent = footer.brandDescription;
    }
    if (footer?.quickLinks?.length) {
      document.getElementById("footer-quick-links").innerHTML = renderLinkList(footer.quickLinks);
    }
    if (footer?.supportLinks?.length) {
      document.getElementById("footer-support-links").innerHTML = renderLinkList(footer.supportLinks);
    }
    if (contact) {
      const rows = [
        contact.address ? `<li>${escapeHtml(contact.address)}</li>` : "",
        contact.businessPhone ? `<li><a href="tel:${escapeHtml(contact.businessPhone)}">${escapeHtml(contact.businessPhone)}</a></li>` : "",
        contact.businessEmail ? `<li><a href="mailto:${escapeHtml(contact.businessEmail)}">${escapeHtml(contact.businessEmail)}</a></li>` : "",
        contact.whatsappNumber ? `<li>WhatsApp: ${escapeHtml(contact.whatsappNumber)}</li>` : "",
        contact.openingHours ? `<li>${escapeHtml(contact.openingHours)}</li>` : "",
        contact.googleMapsLink ? `<li><a href="${escapeHtml(contact.googleMapsLink)}" target="_blank" rel="noopener noreferrer">View on Google Maps ↗</a></li>` : ""
      ].filter(Boolean);
      if (rows.length) document.getElementById("footer-visit-list").innerHTML = rows.join("");
    }

    if (socialLinks.length) {
      document.getElementById("footer-social-links").innerHTML = socialLinks
        .map((s) => {
          const icon = SOCIAL_ICONS[s.iconKey?.toLowerCase()] || SOCIAL_ICONS[s.platform?.toLowerCase()] || SOCIAL_ICONS.link;
          const attrs = s.openNewTab !== false ? ` target="_blank" rel="noopener noreferrer"` : "";
          return `<a href="${escapeHtml(s.url)}" class="ed-social-btn" aria-label="${escapeHtml(s.label)}" title="${escapeHtml(s.label)}"${attrs}>${icon}</a>`;
        })
        .join("");
    }

    if (externalPlatforms.length) {
      const platBar = document.getElementById("footer-external-platforms");
      platBar.classList.remove("hidden");
      platBar.innerHTML = `
        <span style="font-size:0.78rem;text-transform:uppercase;letter-spacing:0.12em;color:var(--accent-secondary);font-weight:700;">Order From Other Platforms:</span>
        ${externalPlatforms
          .map((p) => {
            const attrs = p.openNewTab !== false ? ` target="_blank" rel="noopener noreferrer"` : "";
            return `<a href="${escapeHtml(p.url)}" class="ed-platform-pill"${attrs}>${p.iconUrl ? `<img src="${escapeHtml(resolveImageUrl(p.iconUrl, 64))}" alt="" width="16" height="16" style="border-radius:3px;" />` : ""}${escapeHtml(p.name)} ↗</a>`;
          })
          .join("")}
      `;
    }

    if (footer?.newsletter) {
      const nlWrap = document.getElementById("footer-newsletter-wrap");
      if (footer.newsletter.enabled === false) {
        nlWrap.classList.add("hidden");
      } else {
        if (footer.newsletter.heading) document.getElementById("footer-nl-heading").textContent = footer.newsletter.heading;
        if (footer.newsletter.description) document.getElementById("footer-nl-desc").textContent = footer.newsletter.description;
        nlSuccessMsg = footer.newsletter.successMessage || "";
        nlErrorMsg = footer.newsletter.errorMessage || "";
      }
    }

    if (footer?.copyrightText) {
      document.getElementById("footer-brand-copy").textContent = footer.copyrightText;
    }
    if (footer?.locationLabel) {
      document.getElementById("footer-location-label").textContent = footer.locationLabel;
    }
  } catch {
    // Keep default fallback
  }
}
