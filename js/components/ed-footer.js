import { api } from "../core/api.js";
import { showToast } from "./toast.js";
import { escapeHtml } from "../utils/sanitize.js";

export async function initEdFooter() {
  const mount = document.getElementById("site-footer");
  if (!mount) return;

  mount.innerHTML = `
    <footer class="ed-footer">
      <div class="ed-container">
        <div class="ed-footer-grid">
          <div>
            <div class="ed-wordmark" style="color:var(--bg-primary);font-size:1.65rem;margin-bottom:0.85rem;">
              SHAYAM <span class="ed-wordmark-dot"></span>
            </div>
            <p style="font-size:0.9rem;color:rgba(245,241,232,0.74);max-width:300px;margin-bottom:1rem;">
              Contemporary neighborhood cafe serving single-origin coffee, cold-pressed juices, and freshly prepared plates.
            </p>
            <div id="footer-social-links" style="font-size:0.85rem;"></div>
          </div>
          <div>
            <h3>Navigate</h3>
            <ul>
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
              <li>123 Heritage Lane, C-Scheme, Jaipur</li>
              <li>+91 98765 43210</li>
              <li>hello@shayamcafe.com</li>
              <li>Mon - Sun: 8:00 AM - 10:30 PM</li>
            </ul>
          </div>
          <div>
            <h3>Journal &amp; Legal</h3>
            <ul style="margin-bottom:1rem;">
              <li><a href="/privacy-policy">Privacy Policy</a></li>
              <li><a href="/terms">Terms &amp; Conditions</a></li>
              <li><a href="/refund-policy">Refund Policy</a></li>
            </ul>
            <form id="footer-newsletter-form" class="ed-footer-newsletter">
              <label for="newsletter-email" class="sr-only">Email address</label>
              <input id="newsletter-email" type="email" name="email" placeholder="Your email" required class="input" />
              <button type="submit" class="ed-btn ed-btn-accent ed-btn-sm">Join</button>
            </form>
          </div>
        </div>
        <div class="ed-footer-bottom">
          <span>© ${new Date().getFullYear()} <span id="footer-brand-copy">SHAYAM CAFE</span>. All rights reserved.</span>
          <span>Jaipur, Rajasthan</span>
        </div>
      </div>
    </footer>
  `;

  document.getElementById("footer-newsletter-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    const orig = btn.textContent;
    btn.disabled = true;
    btn.textContent = "...";
    try {
      const res = await api.post("/newsletter", { email: e.target.email.value });
      showToast(res.message);
      e.target.reset();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = orig;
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
      if (s.socials.twitter) soc.push(`<a href="${escapeHtml(s.socials.twitter)}" target="_blank" rel="noopener noreferrer">X</a>`);
      document.getElementById("footer-social-links").innerHTML = soc.join(" · ");
    }
    if (s?.cafeName) {
      document.getElementById("footer-brand-copy").textContent = s.cafeName.toUpperCase();
    }
  } catch {
    // Fallback
  }
}
