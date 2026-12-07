import { api } from "../core/api.js";
import { initEdNavbar } from "../components/ed-navbar.js";
import { initEdFooter } from "../components/ed-footer.js";
import {
  getCartItems,
  updateCartQuantity,
  removeCartItem,
  subscribeCart
} from "../core/cart.js";
import { showToast } from "../components/toast.js";
import { escapeHtml, resolveImageUrl } from "../utils/sanitize.js";

let couponCode = sessionStorage.getItem("sc_coupon") || "";

async function initCartPage() {
  await initEdNavbar("/cart");
  initEdFooter();
  subscribeCart(renderCartPage);
  await renderCartPage();
}

async function renderCartPage() {
  const root = document.getElementById("cart-root");
  const items = await getCartItems();

  if (!items.length) {
    root.innerHTML = `
      <div class="empty-state">
        <h2>Your Cart is Empty</h2>
        <p style="margin:0.75rem 0 1.25rem;">Browse our digital menu to add coffee, juices, or snacks.</p>
        <a href="/menu" class="ed-btn ed-btn-ink">Explore Menu</a>
      </div>
    `;
    return;
  }

  root.innerHTML = `
    <div class="ed-split-panel">
      <div class="ed-box">
        ${items
          .map((i) => {
            const prod = i.product || {};
            return `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:0.85rem 0;border-bottom:1px solid var(--border-soft);">
              <div style="display:flex;gap:0.85rem;align-items:center;">
                <img src="${escapeHtml(resolveImageUrl(prod.image, 200))}" alt="${escapeHtml(prod.name)}" width="64" height="64" style="width:64px;height:64px;object-fit:cover;border-radius:6px;" onerror="this.src='/images/cafe.jpg'" />
                <div>
                  <strong>${escapeHtml(prod.name)}</strong>
                  <div style="font-size:0.84rem;color:var(--stone);">₹${Number(prod.price)} × ${i.quantity}</div>
                  <div style="display:flex;gap:0.4rem;margin-top:0.35rem;">
                    <button type="button" class="pill-btn js-qty" data-id="${escapeHtml(i._id)}" data-qty="${i.quantity - 1}">−</button>
                    <button type="button" class="pill-btn js-qty" data-id="${escapeHtml(i._id)}" data-qty="${i.quantity + 1}">+</button>
                  </div>
                </div>
              </div>
              <button type="button" class="js-rem" data-id="${escapeHtml(i._id)}" style="color:var(--danger);font-weight:600;">Remove</button>
            </div>
          `;
          })
          .join("")}
      </div>
      <div class="ed-box" id="cart-summary-box">Calculating totals...</div>
    </div>
  `;

  root.querySelectorAll(".js-qty").forEach((b) => {
    b.onclick = () => updateCartQuantity(b.dataset.id, Number(b.dataset.qty));
  });
  root.querySelectorAll(".js-rem").forEach((b) => {
    b.onclick = () => removeCartItem(b.dataset.id);
  });

  await refreshSummary(items);
}

async function refreshSummary(items) {
  const box = document.getElementById("cart-summary-box");
  if (!box) return;
  try {
    const res = await api.post("/cart/calculate", {
      items: items.map((i) => ({
        productId: i.product._id,
        quantity: i.quantity,
        customizations: i.customizations || []
      })),
      orderType: "delivery",
      couponCode
    });
    const p = res.data.pricing;

    box.innerHTML = `
      <h2 style="margin-bottom:1rem;font-size:1.3rem;">Order Summary</h2>
      <div style="display:flex;gap:0.5rem;margin-bottom:1rem;">
        <input id="coupon-input" type="text" class="input" placeholder="Coupon code (e.g. WELCOME10)" value="${escapeHtml(couponCode)}" />
        <button type="button" id="apply-coupon-btn" class="ed-btn ed-btn-outline ed-btn-sm">Apply</button>
      </div>
      <div class="ed-form-stack" style="gap:0.5rem;font-size:0.94rem;">
        <div style="display:flex;justify-content:space-between;"><span>Subtotal</span><span>₹${p.subtotal}</span></div>
        <div style="display:flex;justify-content:space-between;"><span>Tax (${p.taxRate}%)</span><span>₹${p.taxAmount}</span></div>
        <div style="display:flex;justify-content:space-between;"><span>Delivery Fee</span><span>${p.deliveryFee === 0 ? "Free" : `₹${p.deliveryFee}`}</span></div>
        ${p.discountAmount > 0 ? `<div style="display:flex;justify-content:space-between;color:var(--success);"><span>Discount</span><span>−₹${p.discountAmount}</span></div>` : ""}
        <div style="display:flex;justify-content:space-between;font-weight:700;font-size:1.12rem;border-top:1px solid var(--border-ink);padding-top:0.65rem;margin-top:0.35rem;">
          <span>Grand Total</span><span>₹${p.grandTotal}</span>
        </div>
      </div>
      <a href="/checkout" class="ed-btn ed-btn-accent ed-btn-full" style="margin-top:1.25rem;">Proceed to Checkout →</a>
    `;

    document.getElementById("apply-coupon-btn").onclick = async () => {
      couponCode = document.getElementById("coupon-input").value.trim().toUpperCase();
      sessionStorage.setItem("sc_coupon", couponCode);
      try {
        await api.post("/cart/calculate", {
          items: items.map((i) => ({ productId: i.product._id, quantity: i.quantity, customizations: i.customizations || [] })),
          orderType: "delivery",
          couponCode
        });
        showToast(couponCode ? `Coupon ${couponCode} applied` : "Coupon removed");
        refreshSummary(items);
      } catch (err) {
        couponCode = "";
        sessionStorage.removeItem("sc_coupon");
        showToast(err.message, "error");
      }
    };
  } catch (err) {
    box.innerHTML = `<p style="color:var(--danger);">${escapeHtml(err.message)}</p>`;
  }
}

initCartPage();
