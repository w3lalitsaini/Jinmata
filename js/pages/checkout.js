import { api } from "../core/api.js";
import { initEdNavbar } from "../components/ed-navbar.js";
import { initEdFooter } from "../components/ed-footer.js";
import { getCurrentUser } from "../core/auth.js";
import { getCartItems, clearCart, getTableCode } from "../core/cart.js";
import { showToast } from "../components/toast.js";
import { escapeHtml } from "../utils/sanitize.js";

async function initCheckout() {
  await initEdNavbar("/checkout");
  initEdFooter();

  const root = document.getElementById("checkout-root");
  const items = await getCartItems();

  if (!items.length) {
    root.innerHTML = `
      <div class="empty-state">
        <h2>Your cart is empty</h2>
        <a href="/menu" class="ed-btn ed-btn-ink" style="margin-top:1rem;">Browse Menu</a>
      </div>
    `;
    return;
  }

  const [user, settingsRes] = await Promise.all([
    getCurrentUser(),
    api.get("/settings").catch(() => null)
  ]);

  const orderCfg = settingsRes?.data?.settings?.orderSettings || {
    enablePickup: true,
    enableDelivery: true,
    enableDineIn: true,
    enableCOD: true,
    enableRazorpay: false
  };

  const tableCode = getTableCode();
  const couponCode = sessionStorage.getItem("sc_coupon") || "";
  const defaultOrderType = tableCode && orderCfg.enableDineIn ? "dine-in" : orderCfg.enableDelivery ? "delivery" : "pickup";

  const savedAddr = user?.addresses?.[0]
    ? `${user.addresses[0].street}, ${user.addresses[0].city} ${user.addresses[0].postalCode}`
    : "";

  const orderTypeOptions = [
    orderCfg.enableDelivery && `<option value="delivery" ${defaultOrderType === "delivery" ? "selected" : ""}>Delivery</option>`,
    orderCfg.enablePickup && `<option value="pickup" ${defaultOrderType === "pickup" ? "selected" : ""}>Pickup</option>`,
    orderCfg.enableDineIn && `<option value="dine-in" ${defaultOrderType === "dine-in" ? "selected" : ""}>Dine-in${tableCode ? ` (Table ${escapeHtml(tableCode)})` : ""}</option>`
  ].filter(Boolean);

  const paymentOptions = [
    orderCfg.enableCOD && `<option value="cod">Cash on Delivery / Counter</option>`,
    orderCfg.enableRazorpay && user && `<option value="razorpay">Online Payment (Razorpay)</option>`
  ].filter(Boolean);

  root.innerHTML = `
    <div class="ed-split-panel">
      <form id="checkout-form" class="ed-box ed-form-stack">
        <h2>Customer &amp; Order Details</h2>
        <div class="ed-form-group"><label for="co-name">Full Name</label><input id="co-name" type="text" name="name" required class="input" value="${escapeHtml(user?.name || "")}" /></div>
        <div class="ed-form-group"><label for="co-email">Email</label><input id="co-email" type="email" name="email" required class="input" value="${escapeHtml(user?.email || "")}" /></div>
        <div class="ed-form-group"><label for="co-phone">Phone</label><input id="co-phone" type="tel" name="phone" required class="input" value="${escapeHtml(user?.phone || "")}" /></div>
        <div class="ed-form-group">
          <label for="co-type">Order Type</label>
          <select id="co-type" name="orderType" class="select">${orderTypeOptions.join("")}</select>
        </div>
        <div class="ed-form-group" id="co-addr-group">
          <label for="co-address">Delivery Address</label>
          <textarea id="co-address" name="address" rows="2" class="textarea">${escapeHtml(savedAddr)}</textarea>
        </div>
        <div class="ed-form-group">
          <label for="co-notes">Order Notes</label>
          <input id="co-notes" type="text" name="orderNotes" class="input" value="${tableCode ? `Table ${escapeHtml(tableCode)}` : ""}" placeholder="Less sugar, extra napkins..." />
        </div>
        <div class="ed-form-group">
          <label for="co-pay">Payment Method</label>
          <select id="co-pay" name="paymentMethod" class="select">${paymentOptions.join("")}</select>
          ${orderCfg.enableRazorpay && !user ? `<small style="color:var(--text-muted);">Sign in to pay online with Razorpay.</small>` : ""}
        </div>
        <button type="submit" id="place-order-btn" class="ed-btn ed-btn-accent ed-btn-full">Place Order</button>
      </form>
      <div class="ed-box" id="co-summary">Calculating final totals...</div>
    </div>
  `;

  const typeSelect = document.getElementById("co-type");
  async function updateSummary() {
    const box = document.getElementById("co-summary");
    try {
      const res = await api.post("/cart/calculate", {
        items: items.map((i) => ({ productId: i.product._id, quantity: i.quantity, customizations: i.customizations || [] })),
        orderType: typeSelect.value,
        couponCode
      });
      const p = res.data.pricing;
      box.innerHTML = `
        <h2 style="margin-bottom:1rem;font-size:1.25rem;">Server-Verified Summary</h2>
        <ul style="list-style:none;display:flex;flex-direction:column;gap:0.45rem;margin-bottom:1rem;font-size:0.9rem;">
          ${res.data.items.map((i) => `<li style="display:flex;justify-content:space-between;"><span>${escapeHtml(i.name)} × ${i.quantity}</span><span>₹${i.lineTotal}</span></li>`).join("")}
        </ul>
        <div class="ed-form-stack" style="gap:0.4rem;font-size:0.92rem;border-top:1px solid var(--border-ink);padding-top:0.75rem;">
          <div style="display:flex;justify-content:space-between;"><span>Subtotal</span><span>₹${p.subtotal}</span></div>
          <div style="display:flex;justify-content:space-between;"><span>Tax (${p.taxRate}%)</span><span>₹${p.taxAmount}</span></div>
          <div style="display:flex;justify-content:space-between;"><span>Delivery Fee</span><span>${p.deliveryFee === 0 ? "Free" : `₹${p.deliveryFee}`}</span></div>
          ${p.discountAmount > 0 ? `<div style="display:flex;justify-content:space-between;color:var(--success);"><span>Discount</span><span>−₹${p.discountAmount}</span></div>` : ""}
          <div style="display:flex;justify-content:space-between;font-weight:700;font-size:1.12rem;padding-top:0.5rem;"><span>Grand Total</span><span>₹${p.grandTotal}</span></div>
        </div>
      `;
    } catch (err) {
      box.innerHTML = `<p style="color:var(--danger);">${escapeHtml(err.message)}</p>`;
    }
  }

  typeSelect.addEventListener("change", updateSummary);
  await updateSummary();

  document.getElementById("checkout-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    const btn = document.getElementById("place-order-btn");
    btn.disabled = true;
    btn.textContent = "Processing...";

    try {
      const orderRes = await api.post("/orders", {
        customerDetails: {
          name: f.name.value,
          email: f.email.value,
          phone: f.phone.value,
          address: f.address.value
        },
        orderType: f.orderType.value,
        tableCode: f.orderType.value === "dine-in" ? tableCode : "",
        orderNotes: f.orderNotes.value,
        paymentMethod: f.paymentMethod.value,
        couponCode,
        items: items.map((i) => ({ productId: i.product._id, quantity: i.quantity, customizations: i.customizations || [] }))
      });

      const order = orderRes.data.order;

      if (f.paymentMethod.value === "razorpay") {
        const rpRes = await api.post("/payments/create-order", { orderId: order._id });
        const rpData = rpRes.data;
        if (typeof window.Razorpay === "undefined") {
          showToast("Razorpay SDK unavailable.", "error");
          return;
        }
        const rzp = new window.Razorpay({
          key: rpData.keyId,
          amount: rpData.amount,
          currency: rpData.currency,
          name: "Shayam Cafe",
          description: `Order ${rpData.orderNumber}`,
          order_id: rpData.razorpayOrderId,
          handler: async (resp) => {
            try {
              await api.post("/payments/verify", {
                orderId: order._id,
                razorpayOrderId: resp.razorpay_order_id,
                razorpayPaymentId: resp.razorpay_payment_id,
                razorpaySignature: resp.razorpay_signature
              });
              await clearCart();
              sessionStorage.removeItem("sc_coupon");
              showToast(`Order ${order.orderNumber} confirmed!`);
              window.location.href = `/order-success?order=${encodeURIComponent(order.orderNumber)}&type=${encodeURIComponent(order.orderType)}&total=${encodeURIComponent(order.pricing.grandTotal)}&payment=razorpay`;
            } catch (verErr) {
              showToast(verErr.message, "error");
            }
          }
        });
        rzp.open();
      } else {
        await clearCart();
        sessionStorage.removeItem("sc_coupon");
        showToast(`Order ${order.orderNumber} confirmed!`);
        window.location.href = `/order-success?order=${encodeURIComponent(order.orderNumber)}&type=${encodeURIComponent(order.orderType)}&total=${encodeURIComponent(order.pricing.grandTotal)}&payment=cod`;
      }
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Place Order";
    }
  });
}

initCheckout();
