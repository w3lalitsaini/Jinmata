import { initEdNavbar } from "../components/ed-navbar.js";
import { initEdFooter } from "../components/ed-footer.js";
import { escapeHtml } from "../utils/sanitize.js";

async function initOrderSuccess() {
  await initEdNavbar("/order-success");
  initEdFooter();

  const params = new URLSearchParams(window.location.search);
  const orderNumber = params.get("order") || "";
  const total = params.get("total") || "";
  const orderType = params.get("type") || "";
  const payment = params.get("payment") || "";

  const details = document.getElementById("order-success-details");
  if (orderNumber) {
    details.innerHTML = `
      <p><strong>Order Number:</strong> ${escapeHtml(orderNumber)}</p>
      ${orderType ? `<p><strong>Order Type:</strong> ${escapeHtml(orderType)}</p>` : ""}
      ${payment ? `<p><strong>Payment Method:</strong> ${escapeHtml(payment.toUpperCase())}</p>` : ""}
      ${total ? `<p><strong>Amount:</strong> ₹${escapeHtml(total)}</p>` : ""}
    `;
    document.getElementById("track-order-cta").href = `/track-order?order=${encodeURIComponent(orderNumber)}`;
  } else {
    details.innerHTML = `<p>Your order has been placed. Check your email or account for details.</p>`;
  }
}

initOrderSuccess();
