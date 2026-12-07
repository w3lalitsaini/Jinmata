import { api } from "../core/api.js";
import { showToast } from "./toast.js";
import { escapeHtml } from "../utils/sanitize.js";

export async function initFooter() {
  const mount = document.getElementById("site-footer");
  if (!mount) return;

  mount.innerHTML = `
    <footer class="footer">
      <div class="container">
        <div class="footer-grid">
          <div>
            <h2 class="brand" style="color:var(--cream);margin-bottom:0.65rem;">Shayam <span>Cafe</span></h2>
            <p style="font-size:0.9rem;color:rgba(247,243,235,0.78);">
              A neighborhood sanctuary for specialty coffee, cold-pressed juices, and freshly prepared plates.
            </p>
            <div id="footer-social-links" style="display:flex;gap:0.85rem;margin-top:0.85rem;font-size:0.86rem;"></div>
          </div>
          <div>
            <h3>Explore</h3>
            <ul>
              <li><a href="/">Home</a></li>
              <li><a href="/menu">Digital Menu</a></li>
              <li><a href="/reservation">Book a Table</a></li>
              <li><a href="/track-order">Track Order</a></li>
              <li><a href="/about">Our Story</a></li>
              <li><a href="/gallery">Gallery</a></li>
              <li><a href="/contact">Contact</a></li>
            </ul>
          </div>
          <div>
            <h3>Visit Us</h3>
            <ul id="footer-visit-list">
              <li>123 Heritage Lane, C-Scheme, Jaipur</li>
              <li>+91 98765 43210</li>
              <li>hello@shayamcafe.com</li>
              <li>Mon - Sun: 8:00 AM - 10:30 PM</li>
            </ul>
          </div>
          <div>
            <h3>Policies &amp; Newsletter</h3>
            <ul style="margin-bottom:1rem;">
              <li><a href="/privacy-policy">Privacy Policy</a></li>
              <li><a href="/terms">Terms &amp; Conditions</a></li>
              <li><a href="/refund-policy">Refund &amp; Cancellation</a></li>
            </ul>
            <form id="footer-newsletter-form" class="form-stack" style="gap:0.5rem;">
              <label for="newsletter-email" class="sr-only">Email address</label>
              <input id="newsletter-email" type="email" name="email" placeholder="Email for seasonal updates" required class="input" />
              <button type="submit" class="btn btn-accent btn-sm">Subscribe</button>
            </form>
          </div>
        </div>
        <div class="footer-bottom">
          © ${new Date().getFullYear()} <span id="footer-brand-copy">Shayam Cafe</span>. All rights reserved.
        </div>
      </div>
    </footer>
  `;

  document.getElementById("footer-newsletter-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const res = await api.post("/newsletter", { email: e.target.email.value });
      showToast(res.message);
      e.target.reset();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  try {
    const res = await api.get("/settings");
    const s = res.data.settings;
    if (s?.contact) {
      document.getElementById("footer-visit-list").innerHTML = `
        <li>${escapeHtml(s.contact.address)}</li>
        <li>${escapeHtml(s.contact.businessPhone)}</li>
        <li>${escapeHtml(s.contact.businessEmail)}</li>
        <li>${escapeHtml(s.contact.openingHours)}</li>
      `;
    }
    if (s?.socials) {
      const soc = [];
      if (s.socials.instagram) soc.push(`<a href="${escapeHtml(s.socials.instagram)}" target="_blank" rel="noopener noreferrer">Instagram</a>`);
      if (s.socials.facebook) soc.push(`<a href="${escapeHtml(s.socials.facebook)}" target="_blank" rel="noopener noreferrer">Facebook</a>`);
      if (s.socials.twitter) soc.push(`<a href="${escapeHtml(s.socials.twitter)}" target="_blank" rel="noopener noreferrer">X / Twitter</a>`);
      document.getElementById("footer-social-links").innerHTML = soc.join(" · ");
    }
    if (s?.cafeName) {
      document.getElementById("footer-brand-copy").textContent = s.cafeName;
    }
  } catch {
    // Keep default fallback
  }
}
