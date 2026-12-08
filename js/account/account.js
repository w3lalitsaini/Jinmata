import { api } from "../core/api.js";
import { CONFIG } from "../core/config.js";
import { requireAuth, logoutUser } from "../core/auth.js";
import { addToCart } from "../core/cart.js";
import { initEdNavbar } from "../components/ed-navbar.js";
import { initEdFooter } from "../components/ed-footer.js";
import { showToast } from "../components/toast.js";
import { escapeHtml, resolveImageUrl } from "../utils/sanitize.js";

async function downloadProtectedPdf(invoiceId, filename) {
  try {
    const token = localStorage.getItem(CONFIG.TOKEN_KEY);
    const res = await fetch(`${CONFIG.API_BASE}/invoices/${encodeURIComponent(invoiceId)}/download`, {
      credentials: "include",
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: "Unable to download PDF" }));
      throw new Error(err.message);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename || "invoice"}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch (err) {
    showToast(err.message, "error");
  }
}

function renderFlipkartTimeline(order) {
  const history = Array.isArray(order.statusHistory) ? order.statusHistory : [];
  if (order.status === "Cancelled") {
    const cancelEntry = [...history].reverse().find((h) => h.status === "Cancelled");
    const ts = cancelEntry?.timestamp ? new Date(cancelEntry.timestamp).toLocaleString() : "";
    return `
      <div class="fk-cancel-banner">
        Order Cancelled${ts ? ` on ${escapeHtml(ts)}` : ""}${cancelEntry?.note ? ` — ${escapeHtml(cancelEntry.note)}` : ""}
      </div>
    `;
  }

  const steps = [
    { label: "Order Placed", matches: ["Pending", "Confirmed"], fallbackTime: order.createdAt },
    { label: "Confirmed", matches: ["Confirmed"] },
    { label: "Processing", matches: ["Processing"] },
    { label: "Preparing", matches: ["Preparing"] },
    {
      label: order.orderType === "delivery" ? "Out for Delivery" : "Ready for Pickup",
      matches: ["Ready", "Ready for Pickup", "Out for delivery", "Out for Delivery"]
    },
    { label: "Delivered", matches: ["Delivered"] }
  ];

  const statusRank = {
    Pending: 0,
    Confirmed: 1,
    Processing: 2,
    Preparing: 3,
    Ready: 4,
    "Ready for Pickup": 4,
    "Out for delivery": 4,
    "Out for Delivery": 4,
    Delivered: 5
  };
  const currentIdx = statusRank[order.status] ?? 0;

  return `
    <div class="fk-tracker" aria-label="Order Tracking Timeline">
      ${steps
        .map((st, idx) => {
          const isDone = idx < currentIdx || (idx === 5 && currentIdx === 5);
          const isActive = idx === currentIdx && currentIdx < 5;
          const entry = history.find((h) => st.matches.includes(h.status));
          const ts = entry?.timestamp || (idx === 0 ? st.fallbackTime : null);
          const timeText = ts && (isDone || isActive) ? new Date(ts).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
          const cls = isDone ? "done" : isActive ? "active" : "";
          return `
            <div class="fk-step ${cls}">
              <div class="fk-step-head">
                <span class="fk-dot">${isDone ? "✓" : idx + 1}</span>
                <span>${escapeHtml(st.label)}</span>
              </div>
              ${timeText ? `<div class="fk-step-time">${escapeHtml(timeText)}</div>` : ""}
            </div>
          `;
        })
        .join("")}
    </div>
  `;
}

async function initAccount() {
  await initEdNavbar(window.location.pathname);
  initEdFooter();

  const user = await requireAuth();
  if (!user) return;

  const main = document.getElementById("account-main");
  const page = main.dataset.page;
  const sidebar = document.getElementById("account-sidebar");

  const navItems = [
    { key: "overview", href: "/account", label: "Overview" },
    { key: "orders", href: "/account/orders", label: "My Orders" },
    { key: "invoices", href: "/account/invoices", label: "My Invoices" },
    { key: "favorites", href: "/account/favorites", label: "Favorites" },
    { key: "reservations", href: "/account/reservations", label: "Reservations" },
    { key: "settings", href: "/account/settings", label: "Account Settings" }
  ];

  sidebar.innerHTML = `
    <div style="margin-bottom:0.75rem;">
      <strong>${escapeHtml(user.name)}</strong>
      <div style="font-size:0.8rem;color:var(--text-muted);">${escapeHtml(user.email)}</div>
      <div style="margin-top:0.35rem;"><span class="ed-tag">${user.loyaltyPoints || 0} Loyalty Pts</span></div>
    </div>
    ${navItems
      .map((n) => `<a href="${n.href}" class="${page === n.key || (page === "order-details" && n.key === "orders") ? "active" : ""}">${n.label}</a>`)
      .join("")}
    <button type="button" id="acc-logout-btn" class="ed-btn ed-btn-outline ed-btn-sm" style="margin-top:0.75rem;">Sign Out</button>
  `;
  document.getElementById("acc-logout-btn").onclick = () => logoutUser("/login");

  if (page === "overview") {
    const loyRes = await api.get("/auth/loyalty").catch(() => ({ data: { loyaltyPoints: user.loyaltyPoints || 0, transactions: [] } }));
    const txs = loyRes.data.transactions || [];
    main.innerHTML = `
      <h1 style="margin-bottom:0.5rem;">Welcome, ${escapeHtml(user.name)}</h1>
      <p style="color:var(--text-muted);margin-bottom:1.5rem;">Manage your orders, PDF invoices, loyalty rewards, and table reservations.</p>
      <div class="grid-3" style="margin-bottom:2rem;">
        <a href="/account/orders" class="ed-box"><h3>My Orders</h3><p style="font-size:0.88rem;color:var(--text-muted);">Track live order status &amp; reorder.</p></a>
        <a href="/account/invoices" class="ed-box"><h3>My Invoices</h3><p style="font-size:0.88rem;color:var(--text-muted);">Download PDF tax invoices.</p></a>
        <div class="ed-box"><h3>${loyRes.data.loyaltyPoints} Points</h3><p style="font-size:0.88rem;color:var(--text-muted);">Earned on paid &amp; completed orders.</p></div>
      </div>
      ${
        txs.length
          ? `<h3 style="margin-bottom:0.75rem;">Loyalty Activity</h3><ul style="list-style:none;">${txs
              .slice(0, 5)
              .map((t) => `<li style="padding:0.5rem 0;border-bottom:1px solid var(--border-ink);display:flex;justify-content:space-between;"><span>${escapeHtml(t.description)}</span><strong>+${t.points} pts</strong></li>`)
              .join("")}</ul>`
          : ""
      }
    `;
  } else if (page === "orders") {
    const res = await api.get("/orders/my-orders?limit=20");
    const orders = res.data.orders || [];
    main.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;flex-wrap:wrap;gap:0.5rem;">
        <h1>My Orders</h1>
        <button type="button" id="refresh-orders-btn" class="ed-btn ed-btn-outline ed-btn-sm">Refresh Status</button>
      </div>
      ${
        orders.length
          ? orders
              .map(
                (o) => `
              <article class="fk-order-card">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:0.65rem;">
                  <div>
                    <strong style="font-size:1.05rem;">${escapeHtml(o.orderNumber)}</strong>
                    <span class="status-pill ${escapeHtml(o.status)}" style="margin-left:0.4rem;">${escapeHtml(o.status)}</span>
                    <span class="status-pill ${escapeHtml(o.paymentStatus)}" style="margin-left:0.35rem;">${escapeHtml(o.paymentMethod.toUpperCase())} · ${escapeHtml(o.paymentStatus.toUpperCase())}</span>
                    <div style="font-size:0.82rem;color:var(--text-muted);margin-top:0.25rem;">
                      Placed on ${new Date(o.createdAt).toLocaleString()} · ${escapeHtml((o.orderType || "delivery").toUpperCase())}${o.tableCode ? ` · Table ${escapeHtml(o.tableCode)}` : ""}
                    </div>
                    ${o.estimatedTime && o.status !== "Delivered" && o.status !== "Cancelled" ? `<div style="font-size:0.82rem;color:var(--accent-primary);font-weight:600;">Est. Time: ${escapeHtml(o.estimatedTime)}</div>` : ""}
                  </div>
                  <div style="text-align:right;">
                    <div style="font-family:'Space Grotesk',sans-serif;font-size:1.18rem;font-weight:700;">₹${Number(o.pricing.grandTotal)}</div>
                    <a href="/account/orders/${escapeHtml(o._id)}" class="ed-btn ed-btn-ink ed-btn-sm" style="margin-top:0.35rem;">Order Details →</a>
                  </div>
                </div>
                <div style="font-size:0.88rem;color:var(--text-muted);">
                  ${o.items.map((i) => `${escapeHtml(i.name)} × ${i.quantity}`).join(", ")}
                </div>
                ${renderFlipkartTimeline(o)}
              </article>
            `
              )
              .join("")
          : `<div class="empty-state"><p>You haven't placed any orders yet.</p><a href="/menu" class="ed-btn ed-btn-ink ed-btn-sm" style="margin-top:0.75rem;">Browse Menu</a></div>`
      }
    `;
    document.getElementById("refresh-orders-btn")?.addEventListener("click", () => window.location.reload());
  } else if (page === "order-details") {
    const orderId = window.location.pathname.split("/account/orders/")[1];
    try {
      const res = await api.get(`/orders/${encodeURIComponent(orderId)}`);
      const { order: o, invoice } = res.data;
      main.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;">
          <a href="/account/orders" style="font-size:0.86rem;color:var(--accent-primary);font-weight:600;">← Back to My Orders</a>
          <button type="button" id="refresh-detail-btn" class="ed-btn ed-btn-outline ed-btn-sm">Refresh Status</button>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin:0.75rem 0 0.5rem;flex-wrap:wrap;gap:0.5rem;">
          <h1>Order ${escapeHtml(o.orderNumber)}</h1>
          <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
            <span class="status-pill ${escapeHtml(o.status)}">${escapeHtml(o.status)}</span>
            <span class="status-pill ${escapeHtml(o.paymentStatus)}">${escapeHtml(o.paymentMethod.toUpperCase())} · ${escapeHtml(o.paymentStatus.toUpperCase())}</span>
          </div>
        </div>
        <p style="font-size:0.86rem;color:var(--text-muted);margin-bottom:1rem;">
          Placed on ${new Date(o.createdAt).toLocaleString()} · ${escapeHtml((o.orderType || "delivery").toUpperCase())}
          ${o.estimatedTime && o.status !== "Delivered" && o.status !== "Cancelled" ? ` · <strong>Est: ${escapeHtml(o.estimatedTime)}</strong>` : ""}
        </p>

        <div style="margin-bottom:1.25rem;">
          ${renderFlipkartTimeline(o)}
        </div>

        <ul style="list-style:none;margin-bottom:1rem;">
          ${o.items.map((i) => `<li style="padding:0.45rem 0;border-bottom:1px solid var(--border-ink);display:flex;justify-content:space-between;"><span>${escapeHtml(i.name)} × ${i.quantity}</span><span>₹${i.lineTotal}</span></li>`).join("")}
        </ul>
        <p style="font-weight:700;margin-bottom:1rem;">Grand Total: ₹${o.pricing.grandTotal}</p>
        <div style="display:flex;gap:0.75rem;flex-wrap:wrap;margin-bottom:1.5rem;">
          ${
            invoice && invoice.status !== "void"
              ? `<button type="button" id="dl-inv-btn" class="ed-btn ed-btn-ink ed-btn-sm">Download PDF Invoice</button>`
              : ""
          }
          <button type="button" id="reorder-btn" class="ed-btn ed-btn-accent ed-btn-sm">Reorder Items</button>
        </div>
        <h3 style="margin-bottom:0.65rem;">Status History</h3>
        <div class="ed-form-stack" style="gap:0.5rem;">
          ${(o.statusHistory || [])
            .slice()
            .reverse()
            .map(
              (h) => `
            <div style="padding:0.65rem;background:var(--bg-primary);border:1px solid var(--border-ink);">
              <strong>${escapeHtml(h.status)}</strong> — <small>${new Date(h.timestamp).toLocaleString()}</small>
              <div style="font-size:0.84rem;color:var(--text-muted);">${escapeHtml(h.note || "")}</div>
            </div>
          `
            )
            .join("")}
        </div>
      `;

      document.getElementById("refresh-detail-btn")?.addEventListener("click", () => window.location.reload());

      document.getElementById("dl-inv-btn")?.addEventListener("click", () => {
        downloadProtectedPdf(invoice._id, invoice.invoiceNumber);
      });

      document.getElementById("reorder-btn").onclick = async () => {
        for (const item of o.items) {
          await addToCart(
            { _id: item.product, name: item.name, price: item.unitPrice, image: item.image },
            item.quantity,
            item.customizations || []
          ).catch(() => {});
        }
        showToast("Items added to your cart!");
        window.location.href = "/cart";
      };
    } catch (err) {
      main.innerHTML = `<div class="error-state">${escapeHtml(err.message)}</div>`;
    }
  } else if (page === "invoices") {
    const res = await api.get("/invoices/my-invoices");
    const invoices = res.data.invoices || [];
    main.innerHTML = `
      <h1 style="margin-bottom:1rem;">My Invoices</h1>
      ${
        invoices.length
          ? `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Invoice #</th><th>Order #</th><th>Total</th><th>Payment</th><th>PDF</th></tr></thead>
            <tbody>
              ${invoices
                .map(
                  (inv) => `
                <tr>
                  <td><strong>${escapeHtml(inv.invoiceNumber)}</strong></td>
                  <td>${escapeHtml(inv.snapshot?.orderNumber || "-")}</td>
                  <td>₹${inv.snapshot?.pricing?.grandTotal || 0}</td>
                  <td><span class="status-pill ${escapeHtml(inv.paymentStatus)}">${escapeHtml(inv.paymentStatus)}</span></td>
                  <td>${
                    inv.status === "void"
                      ? "Voided"
                      : `<button type="button" class="ed-btn ed-btn-ink ed-btn-sm js-dl-pdf" data-id="${inv._id}" data-num="${escapeHtml(inv.invoiceNumber)}">Download PDF</button>`
                  }</td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </div>
      `
          : `<div class="empty-state">No invoices available yet.</div>`
      }
    `;
    main.querySelectorAll(".js-dl-pdf").forEach((b) => {
      b.onclick = () => downloadProtectedPdf(b.dataset.id, b.dataset.num);
    });
  } else if (page === "favorites") {
    const res = await api.get("/auth/wishlist");
    const list = res.data.wishlist || [];
    main.innerHTML = `
      <h1 style="margin-bottom:1rem;">Saved Favorites</h1>
      ${
        list.length
          ? `<div class="grid-3">${list
              .map(
                (p) => `
              <div class="ed-box" style="padding:1rem;">
                <img src="${escapeHtml(resolveImageUrl(p.image, 400))}" alt="${escapeHtml(p.name)}" style="width:100%;aspect-ratio:4/3;object-fit:cover;margin-bottom:0.65rem;" />
                <strong>${escapeHtml(p.name)}</strong>
                <div style="color:var(--accent-primary);font-weight:700;margin:0.25rem 0 0.75rem;">₹${p.price}</div>
                <div style="display:flex;gap:0.5rem;">
                  <button type="button" class="ed-btn ed-btn-ink ed-btn-sm js-fav-add" data-id="${p._id}">Add</button>
                  <button type="button" class="ed-btn ed-btn-outline ed-btn-sm js-fav-rem" data-id="${p._id}">Remove</button>
                </div>
              </div>
            `
              )
              .join("")}</div>`
          : `<div class="empty-state">No favorite items yet.</div>`
      }
    `;
    main.querySelectorAll(".js-fav-add").forEach((b) => {
      b.onclick = async () => {
        const prod = list.find((x) => x._id === b.dataset.id);
        if (prod) {
          await addToCart(prod, 1, []);
          showToast(`${prod.name} added to bag`);
        }
      };
    });
    main.querySelectorAll(".js-fav-rem").forEach((b) => {
      b.onclick = async () => {
        await api.post(`/auth/wishlist/${b.dataset.id}`, {});
        showToast("Removed from favorites");
        window.location.reload();
      };
    });
  } else if (page === "reservations") {
    const res = await api.get("/reservations/my-reservations");
    const list = res.data.reservations || [];
    main.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;">
        <h1>My Reservations</h1>
        <a href="/reservation" class="ed-btn ed-btn-accent ed-btn-sm">+ New Booking</a>
      </div>
      ${
        list.length
          ? list
              .map(
                (r) => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:0.85rem 0;border-bottom:1px solid var(--border-ink);">
            <div>
              <strong>${escapeHtml(r.date)} · ${escapeHtml(r.timeSlot)}</strong>
              <div style="font-size:0.84rem;color:var(--text-muted);">${r.guests} Guests · ${escapeHtml(r.reservationCode)}</div>
            </div>
            <div style="display:flex;gap:0.5rem;align-items:center;">
              <span class="status-pill ${escapeHtml(r.status)}">${escapeHtml(r.status)}</span>
              ${
                r.status === "Pending" || r.status === "Confirmed"
                  ? `<button type="button" class="pill-btn js-cancel-resv" data-id="${escapeHtml(r._id)}">Cancel</button>`
                  : ""
              }
            </div>
          </div>
        `
              )
              .join("")
          : `<div class="empty-state">No reservations yet.</div>`
      }
    `;
    main.querySelectorAll(".js-cancel-resv").forEach((b) => {
      b.onclick = async () => {
        await api.put(`/reservations/${b.dataset.id}/cancel`, {});
        showToast("Reservation cancelled");
        window.location.reload();
      };
    });
  } else if (page === "settings") {
    const addr = user.addresses?.[0] || {};
    main.innerHTML = `
      <h1 style="margin-bottom:1rem;">Account Settings</h1>
      <form id="acc-profile-form" class="ed-form-stack" style="margin-bottom:2rem;">
        <div class="ed-form-group"><label>Full Name</label><input type="text" name="name" required class="input" value="${escapeHtml(user.name)}" /></div>
        <div class="ed-form-group"><label>Phone</label><input type="tel" name="phone" class="input" value="${escapeHtml(user.phone || "")}" /></div>
        <div class="ed-form-group"><label>Street Address</label><input type="text" name="street" class="input" value="${escapeHtml(addr.street || "")}" /></div>
        <div class="grid-2">
          <div class="ed-form-group"><label>City</label><input type="text" name="city" class="input" value="${escapeHtml(addr.city || "Jaipur")}" /></div>
          <div class="ed-form-group"><label>Postal Code</label><input type="text" name="postalCode" class="input" value="${escapeHtml(addr.postalCode || "302001")}" /></div>
        </div>
        <button type="submit" class="ed-btn ed-btn-ink ed-btn-sm" style="width:fit-content;">Save Profile</button>
      </form>
      <form id="acc-pass-form" class="ed-form-stack" style="margin-bottom:2rem;">
        <h3>Change Password</h3>
        <input type="password" name="currentPassword" required placeholder="Current Password" class="input" />
        <input type="password" name="newPassword" required minlength="8" placeholder="New Password (min 8 chars)" class="input" />
        <button type="submit" class="ed-btn ed-btn-outline ed-btn-sm" style="width:fit-content;">Update Password</button>
      </form>
      <div style="border-top:1px solid var(--border-ink);padding-top:1.25rem;">
        <h3 style="margin-bottom:0.4rem;">Account Deletion</h3>
        <p style="font-size:0.86rem;color:var(--text-muted);margin-bottom:0.75rem;">Request permanent deletion of your customer account.</p>
        <button type="button" id="req-del-btn" class="ed-btn ed-btn-outline ed-btn-sm" style="border-color:var(--danger);color:var(--danger);">Request Account Deletion</button>
      </div>
    `;

    document.getElementById("acc-profile-form").onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target;
      const addresses = f.street.value.trim()
        ? [{ label: "Home", street: f.street.value, city: f.city.value, postalCode: f.postalCode.value, isDefault: true }]
        : [];
      await api.put("/auth/profile", { name: f.name.value, phone: f.phone.value, addresses });
      showToast("Profile updated");
    };

    document.getElementById("acc-pass-form").onsubmit = async (e) => {
      e.preventDefault();
      try {
        await api.put("/auth/change-password", {
          currentPassword: e.target.currentPassword.value,
          newPassword: e.target.newPassword.value
        });
        showToast("Password changed!");
        e.target.reset();
      } catch (err) {
        showToast(err.message, "error");
      }
    };

    document.getElementById("req-del-btn").onclick = async () => {
      if (!confirm("Submit an account deletion request?")) return;
      const res = await api.post("/auth/request-deletion", {});
      showToast(res.message);
    };
  }
}

initAccount();
