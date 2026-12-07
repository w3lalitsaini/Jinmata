import { api } from "../core/api.js";
import { requireAuth, logoutUser } from "../core/auth.js";
import { initEdNavbar } from "../components/ed-navbar.js";
import { initEdFooter } from "../components/ed-footer.js";
import { showToast } from "../components/toast.js";
import { escapeHtml } from "../utils/sanitize.js";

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
    { key: "reservations", href: "/account/reservations", label: "Reservations" },
    { key: "settings", href: "/account/settings", label: "Account Settings" }
  ];

  sidebar.innerHTML = `
    <div style="margin-bottom:0.75rem;">
      <strong>${escapeHtml(user.name)}</strong>
      <div style="font-size:0.8rem;color:var(--stone);">${escapeHtml(user.email)}</div>
    </div>
    ${navItems
      .map((n) => `<a href="${n.href}" class="${page === n.key || (page === "order-details" && n.key === "orders") ? "active" : ""}">${n.label}</a>`)
      .join("")}
    <button type="button" id="acc-logout-btn" class="btn btn-outline btn-sm" style="margin-top:0.75rem;">Sign Out</button>
  `;
  document.getElementById("acc-logout-btn").onclick = () => logoutUser("/login");

  if (page === "overview") {
    main.innerHTML = `
      <h1 style="margin-bottom:1rem;">Welcome, ${escapeHtml(user.name)}</h1>
      <p style="color:var(--stone);margin-bottom:1.5rem;">Manage your orders, table reservations, and saved delivery addresses.</p>
      <div class="grid-3">
        <a href="/account/orders" class="card-panel"><h3>My Orders</h3><p style="font-size:0.88rem;color:var(--stone);">Track live order status &amp; history.</p></a>
        <a href="/account/reservations" class="card-panel"><h3>Reservations</h3><p style="font-size:0.88rem;color:var(--stone);">View or cancel table bookings.</p></a>
        <a href="/account/settings" class="card-panel"><h3>Settings</h3><p style="font-size:0.88rem;color:var(--stone);">Update profile, address &amp; password.</p></a>
      </div>
    `;
  } else if (page === "orders") {
    const res = await api.get("/orders/my-orders");
    const orders = res.data.orders || [];
    main.innerHTML = `
      <h1 style="margin-bottom:1rem;">My Orders</h1>
      ${
        orders.length
          ? `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Order #</th><th>Date</th><th>Total</th><th>Status</th><th></th></tr></thead>
            <tbody>
              ${orders
                .map(
                  (o) => `
                <tr>
                  <td><strong>${escapeHtml(o.orderNumber)}</strong></td>
                  <td>${new Date(o.createdAt).toLocaleDateString()}</td>
                  <td>₹${Number(o.pricing.grandTotal)}</td>
                  <td><span class="status-pill ${escapeHtml(o.status)}">${escapeHtml(o.status)}</span></td>
                  <td><a href="/account/orders/${escapeHtml(o._id)}" class="btn btn-outline btn-sm">Details</a></td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </div>
      `
          : `<div class="empty-state"><p>You haven't placed any orders yet.</p><a href="/menu" class="btn btn-primary btn-sm" style="margin-top:0.75rem;">Browse Menu</a></div>`
      }
    `;
  } else if (page === "order-details") {
    const orderId = window.location.pathname.split("/account/orders/")[1];
    try {
      const res = await api.get(`/orders/${encodeURIComponent(orderId)}`);
      const o = res.data.order;
      main.innerHTML = `
        <a href="/account/orders" style="font-size:0.86rem;color:var(--terracotta);">← Back to My Orders</a>
        <div style="display:flex;justify-content:space-between;align-items:center;margin:0.75rem 0 1rem;flex-wrap:wrap;gap:0.5rem;">
          <h1>Order ${escapeHtml(o.orderNumber)}</h1>
          <span class="status-pill ${escapeHtml(o.status)}">${escapeHtml(o.status)}</span>
        </div>
        <ul style="list-style:none;margin-bottom:1rem;">
          ${o.items.map((i) => `<li style="padding:0.4rem 0;border-bottom:1px solid var(--border-soft);display:flex;justify-content:space-between;"><span>${escapeHtml(i.name)} × ${i.quantity}</span><span>₹${i.lineTotal}</span></li>`).join("")}
        </ul>
        <p style="font-weight:700;margin-bottom:1.5rem;">Grand Total: ₹${o.pricing.grandTotal} (${escapeHtml(o.paymentMethod.toUpperCase())} · ${escapeHtml(o.paymentStatus)})</p>
        <h3 style="margin-bottom:0.65rem;">Order Tracking Timeline</h3>
        <div class="form-stack" style="gap:0.5rem;">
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
      `;
    } catch (err) {
      main.innerHTML = `<div class="error-state">${escapeHtml(err.message)}</div>`;
    }
  } else if (page === "reservations") {
    const res = await api.get("/reservations/my-reservations");
    const list = res.data.reservations || [];
    main.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;">
        <h1>My Reservations</h1>
        <a href="/reservation" class="btn btn-accent btn-sm">+ New Booking</a>
      </div>
      ${
        list.length
          ? list
              .map(
                (r) => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:0.85rem 0;border-bottom:1px solid var(--border-soft);">
            <div>
              <strong>${escapeHtml(r.date)} · ${escapeHtml(r.timeSlot)}</strong>
              <div style="font-size:0.84rem;color:var(--stone);">${r.guests} Guests · ${escapeHtml(r.reservationCode)}</div>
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
      <form id="acc-profile-form" class="form-stack" style="margin-bottom:2rem;">
        <div class="form-group"><label>Full Name</label><input type="text" name="name" required class="input" value="${escapeHtml(user.name)}" /></div>
        <div class="form-group"><label>Phone</label><input type="tel" name="phone" class="input" value="${escapeHtml(user.phone || "")}" /></div>
        <div class="form-group"><label>Street Address</label><input type="text" name="street" class="input" value="${escapeHtml(addr.street || "")}" /></div>
        <div class="grid-2" style="gap:0.75rem;">
          <div class="form-group"><label>City</label><input type="text" name="city" class="input" value="${escapeHtml(addr.city || "Jaipur")}" /></div>
          <div class="form-group"><label>Postal Code</label><input type="text" name="postalCode" class="input" value="${escapeHtml(addr.postalCode || "302001")}" /></div>
        </div>
        <button type="submit" class="btn btn-primary" style="width:fit-content;">Save Profile</button>
      </form>
      <form id="acc-pass-form" class="form-stack">
        <h3>Change Password</h3>
        <input type="password" name="currentPassword" required placeholder="Current Password" class="input" />
        <input type="password" name="newPassword" required minlength="8" placeholder="New Password (min 8 chars)" class="input" />
        <button type="submit" class="btn btn-outline" style="width:fit-content;">Update Password</button>
      </form>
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
  }
}

initAccount();
