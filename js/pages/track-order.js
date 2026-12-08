import { api } from "../core/api.js";
import { requireAuth } from "../core/auth.js";
import { initEdNavbar } from "../components/ed-navbar.js";
import { initEdFooter } from "../components/ed-footer.js";
import { escapeHtml } from "../utils/sanitize.js";

async function initTrackOrder() {
  await initEdNavbar("/track-order");
  initEdFooter();

  const user = await requireAuth("/track-order");
  if (!user) return;

  const params = new URLSearchParams(window.location.search);
  const prefillOrder = params.get("order");
  if (prefillOrder) document.getElementById("t-num").value = prefillOrder;

  const resultBox = document.getElementById("track-result");

  document.getElementById("track-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    resultBox.innerHTML = `<div class="skeleton" style="height:160px;"></div>`;
    try {
      const res = await api.post("/orders/lookup", {
        orderNumber: e.target.orderNumber.value,
        contact: e.target.contact.value
      });
      const o = res.data.order;
      resultBox.innerHTML = `
        <div class="ed-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;flex-wrap:wrap;gap:0.5rem;">
            <h2 style="font-size:1.35rem;">Order ${escapeHtml(o.orderNumber)}</h2>
            <span class="status-pill ${escapeHtml(o.status)}">${escapeHtml(o.status)}</span>
          </div>
          <p style="font-size:0.9rem;color:var(--stone);margin-bottom:1rem;">
            Type: ${escapeHtml(o.orderType)} ${o.tableCode ? `· Table ${escapeHtml(o.tableCode)}` : ""} · Total: ₹${o.pricing.grandTotal}
          </p>
          <div class="ed-form-stack" style="gap:0.5rem;">
            ${(o.statusHistory || [])
              .map(
                (h) => `
              <div style="padding:0.65rem;background:var(--cream);border-radius:6px;">
                <strong>${escapeHtml(h.status)}</strong> — <small>${new Date(h.timestamp).toLocaleString()}</small>
                <div style="font-size:0.84rem;color:var(--stone);">${escapeHtml(h.note || "")}</div>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
      `;
    } catch (err) {
      resultBox.innerHTML = `<div class="error-state">${escapeHtml(err.message)}</div>`;
    }
  });
}

initTrackOrder();
