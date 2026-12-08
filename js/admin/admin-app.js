import { api } from "../core/api.js";
import { CONFIG } from "../core/config.js";
import { getCurrentUser, setCurrentUser, logoutUser } from "../core/auth.js";
import { showToast } from "../components/toast.js";
import { escapeHtml, resolveImageUrl } from "../utils/sanitize.js";
import {
  initAdminRealtime,
  disconnectAdminRealtime,
  playOrderAlertSound,
  setNotificationPrefs,
  showDesktopOrderNotification
} from "./admin-notifications.js";

const root = document.getElementById("admin-root");
const page = root.dataset.page;
let hasUnsavedChanges = false;

window.addEventListener("beforeunload", (e) => {
  if (!hasUnsavedChanges) return;
  e.preventDefault();
  e.returnValue = "";
});

document.addEventListener("input", (e) => {
  if (e.target.closest("#admin-content form, #admin-modal form")) {
    hasUnsavedChanges = true;
  }
});

document.addEventListener("submit", () => {
  hasUnsavedChanges = false;
});

window.addEventListener("unhandledrejection", (e) => {
  if (e.reason?.message) {
    showToast(e.reason.message, "error");
  }
});

const NAV_LINKS = [
  { key: "overview", href: "/admin", label: "Overview" },
  { key: "orders", href: "/admin/orders", label: "Orders" },
  { key: "invoices", href: "/admin/invoices", label: "Invoices" },
  { key: "email-logs", href: "/admin/email-logs", label: "Email Logs" },
  { key: "products", href: "/admin/products", label: "Products" },
  { key: "categories", href: "/admin/categories", label: "Categories" },
  { key: "reservations", href: "/admin/reservations", label: "Reservations" },
  { key: "customers", href: "/admin/customers", label: "Customers" },
  { key: "coupons", href: "/admin/coupons", label: "Coupons" },
  { key: "gallery", href: "/admin/gallery", label: "Gallery" },
  { key: "reviews", href: "/admin/reviews", label: "Reviews" },
  { key: "messages", href: "/admin/messages", label: "Messages" },
  { key: "staff", href: "/admin/staff", label: "Staff & Logs" },
  { key: "homepage", href: "/admin/homepage", label: "Homepage Builder" },
  { key: "about", href: "/admin/about", label: "About Page" },
  { key: "footer", href: "/admin/footer", label: "Footer & Platforms" },
  { key: "legal", href: "/admin/legal", label: "Legal Pages" },
  { key: "seo", href: "/admin/seo", label: "SEO & Favicons" },
  { key: "media", href: "/admin/media", label: "Media Library" },
  { key: "pages", href: "/admin/pages", label: "Page Builder" },
  { key: "notifications", href: "/admin/notifications", label: "Notifications" },
  { key: "settings", href: "/admin/settings", label: "CMS Settings" }
];

function openAdminModal(html) {
  let overlay = document.getElementById("admin-modal-overlay");
  let box = document.getElementById("admin-modal");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "admin-modal-overlay";
    overlay.className = "overlay";
    document.body.appendChild(overlay);
  }
  if (!box) {
    box = document.createElement("div");
    box.id = "admin-modal";
    box.className = "modal";
    document.body.appendChild(box);
  }
  box.innerHTML = html;
  overlay.classList.remove("hidden");
  box.classList.remove("hidden");
  overlay.onclick = closeAdminModal;
}

function closeAdminModal() {
  document.getElementById("admin-modal-overlay")?.classList.add("hidden");
  const box = document.getElementById("admin-modal");
  if (box) {
    box.classList.add("hidden");
    box.innerHTML = "";
  }
}

function renderLoginGate() {
  root.innerHTML = `
    <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:1rem;background:var(--espresso);">
      <form id="admin-login-form" style="background:#fff;padding:2rem;border-radius:12px;width:100%;max-width:400px;display:flex;flex-direction:column;gap:0.9rem;">
        <h1 style="font-family:'Playfair Display',serif;color:var(--espresso);">Shayam <span style="color:var(--terracotta);">Admin</span></h1>
        <p style="font-size:0.88rem;color:var(--stone);">Sign in with staff or administrator credentials.</p>
        <input type="email" name="email" required placeholder="Staff Email" class="input" />
        <input type="password" name="password" required placeholder="Password" class="input" />
        <button type="submit" class="btn btn-primary btn-full">Sign In</button>
        <a href="/" style="font-size:0.84rem;color:var(--stone);text-align:center;">← Back to Storefront</a>
      </form>
    </div>
  `;
  document.getElementById("admin-login-form").onsubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post("/auth/login", {
        email: e.target.email.value,
        password: e.target.password.value
      });
      setCurrentUser(res.data.user, res.data.token);
      async function loadNotificationSettings(el) {
  const [setRes, notifRes] = await Promise.all([
    api.get("/admin/notification-settings"),
    api.get("/admin/notifications")
  ]);
  const cfg = setRes.data.notificationSettings || {};
  const list = notifRes.data.notifications || [];
  const browserPerm = "Notification" in window ? Notification.permission : "unsupported";

  el.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:1.25rem;">
      <form id="notif-settings-form" class="panel" style="display:flex;flex-direction:column;gap:0.85rem;max-width:760px;">
        <h3>Real-Time &amp; Email Notification Settings</h3>
        <label>Admin Notification Email
          <input type="email" name="adminEmail" required value="${escapeHtml(cfg.adminEmail || "sainilalit2751@gmail.com")}" class="input" />
        </label>
        <label style="display:flex;align-items:center;gap:0.5rem;">
          <input type="checkbox" name="emailEnabled" ${cfg.emailEnabled !== false ? "checked" : ""} />
          <span>Send New-Order Alert Email (1 email per new order; status updates never send emails)</span>
        </label>
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.5rem;">
          <label style="display:flex;align-items:center;gap:0.5rem;">
            <input type="checkbox" name="browserEnabled" ${cfg.browserEnabled !== false ? "checked" : ""} />
            <span>Browser / Desktop Notifications (Permission: <strong>${escapeHtml(browserPerm)}</strong>)</span>
          </label>
          <div style="display:flex;gap:0.4rem;">
            <button type="button" id="req-browser-perm" class="btn btn-outline btn-sm" style="color:var(--espresso);border-color:var(--border);">Request Permission</button>
            <button type="button" id="test-browser-notif" class="btn btn-outline btn-sm" style="color:var(--espresso);border-color:var(--border);">Test Desktop</button>
          </div>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
          <label style="display:flex;align-items:center;gap:0.5rem;">
            <input type="checkbox" name="soundEnabled" ${cfg.soundEnabled !== false ? "checked" : ""} />
            <span>Play Sound Alert on New Order</span>
          </label>
          <div style="display:flex;align-items:center;gap:0.5rem;">
            <label style="font-size:0.82rem;">Volume <input type="range" id="sound-vol" name="soundVolume" min="0" max="1" step="0.1" value="${cfg.soundVolume ?? 0.7}" /></label>
            <button type="button" id="test-sound-btn" class="btn btn-outline btn-sm" style="color:var(--espresso);border-color:var(--border);">Test Sound</button>
          </div>
        </div>

        <hr style="border:none;border-top:1px solid var(--border);" />
        <h4>Telegram Notifications (Optional Future Integration)</h4>
        <label style="display:flex;align-items:center;gap:0.5rem;">
          <input type="checkbox" name="telegramEnabled" ${cfg.telegramEnabled ? "checked" : ""} />
          <span>Enable Telegram Bot Alerts</span>
        </label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;">
          <label>Bot Token <input type="password" name="telegramBotToken" placeholder="${cfg.hasTelegramToken ? "Saved (leave blank to keep)" : "Optional bot token"}" class="input" /></label>
          <label>Chat ID <input type="text" name="telegramChatId" value="${escapeHtml(cfg.telegramChatId || "")}" class="input" /></label>
        </div>

        <button type="submit" class="btn btn-primary" style="width:fit-content;">Save Notification Settings</button>
      </form>

      <div class="panel table-wrap">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem;flex-wrap:wrap;gap:0.5rem;">
          <h3>Notification History (${list.length})</h3>
          <div style="display:flex;gap:0.4rem;">
            <button type="button" id="pg-mark-read" class="btn btn-outline btn-sm" style="color:var(--espresso);border-color:var(--border);">Mark All Read</button>
            <button type="button" id="pg-clear-hist" class="btn btn-danger btn-sm">Clear History</button>
          </div>
        </div>
        <table>
          <thead><tr><th>Status</th><th>Title</th><th>Message</th><th>Time</th><th>Action</th></tr></thead>
          <tbody>
            ${
              list.length
                ? list
                    .map(
                      (n) => `<tr>
                        <td><span class="badge">${n.isRead ? "Read" : "Unread"}</span></td>
                        <td><strong>${escapeHtml(n.title)}</strong></td>
                        <td>${escapeHtml(n.message)}</td>
                        <td>${new Date(n.createdAt).toLocaleString()}</td>
                        <td><a href="${escapeHtml(n.actionUrl || "/admin/orders")}" class="btn btn-primary btn-sm">Open</a></td>
                      </tr>`
                    )
                    .join("")
                : "<tr><td colspan='5'>No notifications in history.</td></tr>"
            }
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById("req-browser-perm").onclick = async () => {
    if (!("Notification" in window)) {
      return showToast("Browser desktop notifications are not supported on this device.", "warning");
    }
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      showToast("Desktop notifications enabled!");
    } else if (perm === "denied") {
      showToast("Notification permission denied in browser settings.", "warning");
    }
    loadNotificationSettings(el);
  };

  document.getElementById("test-browser-notif").onclick = async () => {
    const ok = await showDesktopOrderNotification({
      _id: "test",
      orderNumber: "SC-TEST-001",
      customerDetails: { name: "Test Guest" },
      pricing: { grandTotal: 299 }
    });
    if (!ok) showToast("Enable browser notification permission first.", "warning");
  };

  document.getElementById("test-sound-btn").onclick = () => {
    const vol = Number(document.getElementById("sound-vol").value);
    playOrderAlertSound(vol);
  };

  document.getElementById("notif-settings-form").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    const payload = {
      adminEmail: f.adminEmail.value,
      emailEnabled: f.emailEnabled.checked,
      browserEnabled: f.browserEnabled.checked,
      soundEnabled: f.soundEnabled.checked,
      soundVolume: Number(f.soundVolume.value),
      telegramEnabled: f.telegramEnabled.checked,
      telegramChatId: f.telegramChatId.value
    };
    if (f.telegramBotToken.value.trim()) {
      payload.telegramBotToken = f.telegramBotToken.value.trim();
    }
    try {
      const saved = await api.put("/admin/notification-settings", payload);
      setNotificationPrefs(saved.data.notificationSettings);
      showToast("Notification settings saved");
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  document.getElementById("pg-mark-read").onclick = async () => {
    await api.patch("/admin/notifications/all/read");
    showToast("All notifications marked as read");
    loadNotificationSettings(el);
  };

  document.getElementById("pg-clear-hist").onclick = async () => {
    if (!confirm("Clear all admin notification history?")) return;
    await api.delete("/admin/notifications");
    showToast("Notification history cleared");
    loadNotificationSettings(el);
  };
}

initAdmin();
    } catch (err) {
      showToast(err.message, "error");
    }
  };
}

function renderShell(user, title) {
  root.innerHTML = `
    <div class="admin-shell">
      <aside class="sidebar">
        <div class="sidebar-brand">Shayam <span>Admin</span></div>
        <nav class="sidebar-nav" aria-label="Admin Navigation">
          ${NAV_LINKS.map(
            (n) => `<a href="${n.href}" class="nav-item ${page === n.key ? "active" : ""}">${n.label}</a>`
          ).join("")}
        </nav>
        <div class="sidebar-footer">
          <div class="user-badge">${escapeHtml(user.name)} (${escapeHtml(user.role)})</div>
          <a href="/" class="btn btn-outline btn-sm btn-full">Storefront</a>
          <button type="button" id="admin-logout" class="btn btn-danger btn-sm btn-full">Sign Out</button>
        </div>
      </aside>
      <main class="admin-main">
        <header class="topbar" style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;flex-wrap:wrap;">
          <div>
            <div style="font-size:0.75rem;color:var(--stone);">Admin / ${escapeHtml(title)}</div>
            <h2>${escapeHtml(title)}</h2>
          </div>
          <div style="display:flex;align-items:center;gap:0.6rem;flex-wrap:wrap;position:relative;">
            <input type="search" id="admin-global-search" placeholder="Search orders, items, pages..." class="input" style="width:220px;padding:0.4rem 0.7rem;" />
            <div id="admin-search-results" class="panel hidden" style="position:absolute;top:105%;left:0;width:300px;z-index:80;padding:0.5rem;max-height:280px;overflow-y:auto;"></div>
            <select id="admin-quick-action" class="select" style="width:auto;padding:0.4rem 0.65rem;" aria-label="Quick Actions">
              <option value="">Quick Actions...</option>
              <option value="/admin/products">Add / Edit Product</option>
              <option value="/admin/media">Upload Media</option>
              <option value="/admin/homepage">Edit Homepage</option>
              <option value="/admin/footer">Edit Footer &amp; Links</option>
              <option value="/admin/seo">Edit SEO &amp; Favicons</option>
              <option value="/admin/orders">View Pending Orders</option>
            </select>
            <button type="button" id="admin-notif-btn" class="btn btn-outline btn-sm">Alerts <span id="admin-notif-badge" class="badge">0</span></button>
          </div>
        </header>
        <section id="admin-content" class="admin-content">Loading...</section>
      </main>
    </div>
  `;
  document.getElementById("admin-logout").onclick = () => {
    disconnectAdminRealtime();
    logoutUser("/admin");
  };

  document.getElementById("admin-quick-action").onchange = (e) => {
    if (e.target.value) window.location.href = e.target.value;
  };

  let searchTimer = null;
  const searchInput = document.getElementById("admin-global-search");
  const searchBox = document.getElementById("admin-search-results");
  searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    const q = searchInput.value.trim();
    if (!q) {
      searchBox.classList.add("hidden");
      return;
    }
    searchTimer = setTimeout(async () => {
      try {
        const res = await api.get(`/admin/search?q=${encodeURIComponent(q)}`);
        const items = res.data.results || [];
        searchBox.innerHTML = items.length
          ? items.map((r) => `<a href="${r.href}" style="display:block;padding:0.4rem;border-bottom:1px solid #eee;font-size:0.84rem;"><strong>[${escapeHtml(r.type)}]</strong> ${escapeHtml(r.label)}</a>`).join("")
          : `<div style="padding:0.4rem;font-size:0.84rem;color:var(--stone);">No matches</div>`;
        searchBox.classList.remove("hidden");
      } catch {
        searchBox.classList.add("hidden");
      }
    }, 250);
  });

  const badge = document.getElementById("admin-notif-badge");
  const updateBadgeCount = (count) => {
    if (badge) badge.textContent = String(count);
  };

  initAdminRealtime({
    onUpdateBadge: (count) => updateBadgeCount(count),
    onNewOrder: () => {
      if (badge) badge.textContent = String((Number(badge.textContent) || 0) + 1);
    }
  });

  document.getElementById("admin-notif-btn").onclick = async () => {
    const res = await api.get("/admin/notifications").catch(() => ({ data: { notifications: [], unreadCount: 0 } }));
    const list = res.data.notifications || [];
    const count = res.data.unreadCount || 0;
    updateBadgeCount(count);
    openAdminModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem;flex-wrap:wrap;gap:0.5rem;">
        <h3>Notification Center (${count} unread)</h3>
        <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
          <button type="button" id="notif-read-all" class="btn btn-outline btn-sm" style="color:var(--espresso);border-color:var(--border);">Mark All Read</button>
          <button type="button" id="notif-clear-all" class="btn btn-danger btn-sm">Clear History</button>
          <a href="/admin/notifications" class="btn btn-primary btn-sm">Settings</a>
        </div>
      </div>
      <div style="max-height:360px;overflow-y:auto;">
        ${
          list.length
            ? list
                .map(
                  (n) => `
              <div class="js-notif-item" data-id="${n._id}" data-url="${escapeHtml(n.actionUrl || "/admin/orders")}" style="padding:0.65rem;border-bottom:1px solid #eee;cursor:pointer;background:${n.isRead ? "#fff" : "#fff8f6"};">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <strong>${!n.isRead ? "● " : ""}${escapeHtml(n.title)}</strong>
                  <small style="color:var(--stone);">${new Date(n.createdAt).toLocaleString()}</small>
                </div>
                <p style="font-size:0.84rem;color:var(--stone);margin-top:0.2rem;">${escapeHtml(n.message)}</p>
              </div>`
                )
                .join("")
            : "<p style='color:var(--stone);'>No notifications yet.</p>"
        }
      </div>
    `);
    document.querySelectorAll(".js-notif-item").forEach((item) => {
      item.onclick = async () => {
        await api.patch(`/admin/notifications/${item.dataset.id}/read`).catch(() => {});
        window.location.href = item.dataset.url;
      };
    });
    document.getElementById("notif-read-all").onclick = async () => {
      await api.patch("/admin/notifications/all/read");
      updateBadgeCount(0);
      closeAdminModal();
      showToast("All notifications marked as read");
    };
    document.getElementById("notif-clear-all").onclick = async () => {
      if (!confirm("Clear all admin notification history?")) return;
      await api.delete("/admin/notifications");
      updateBadgeCount(0);
      closeAdminModal();
      showToast("Notification history cleared");
    };
  };

  return document.getElementById("admin-content");
}

async function initAdmin() {
  const user = await getCurrentUser(true);
  if (!user || !["staff", "manager", "admin", "super_admin", "content_manager", "order_manager", "marketing_manager", "viewer"].includes(user.role)) {
    renderLoginGate();
    return;
  }

  const currentNav = NAV_LINKS.find((n) => n.key === page);
  const content = renderShell(user, currentNav?.label || "Admin");

  try {
    if (page === "overview") await loadOverview(content);
    else if (page === "orders") await loadOrders(content);
    else if (page === "invoices") await loadInvoices(content);
    else if (page === "email-logs") await loadEmailLogs(content);
    else if (page === "products") await loadProducts(content);
    else if (page === "categories") await loadCategories(content);
    else if (page === "reservations") await loadReservations(content);
    else if (page === "customers") await loadCustomers(content);
    else if (page === "coupons") await loadCoupons(content);
    else if (page === "gallery") await loadGallery(content);
    else if (page === "reviews") await loadReviews(content);
    else if (page === "messages") await loadMessages(content);
    else if (page === "staff") await loadStaff(content);
    else if (page === "homepage") await loadHomepageBuilder(content);
    else if (page === "about") await loadAboutCms(content);
    else if (page === "footer") await loadFooterCms(content);
    else if (page === "legal") await loadLegalCms(content);
    else if (page === "seo") await loadSeoManager(content);
    else if (page === "media") await loadMediaLibrary(content);
    else if (page === "pages") await loadPageBuilder(content);
    else if (page === "notifications") await loadNotificationSettings(content);
    else if (page === "settings") await loadSettings(content);
  } catch (err) {
    content.innerHTML = `<div class="panel" style="color:#c62828;">${escapeHtml(err.message)}</div>`;
  }
}

async function loadOverview(el) {
  let activePreset = "30d";
  let fromDate = "";
  let toDate = "";
  const chartInstances = [];

  async function renderDashboard() {
    while (chartInstances.length) {
      chartInstances.pop()?.destroy?.();
    }
    const res = await api.get(
      `/admin/analytics?preset=${encodeURIComponent(activePreset)}&from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}`
    );
    const { kpis, charts, activity } = res.data;

    el.innerHTML = `
      <div class="panel" style="display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;margin-bottom:1rem;">
        <strong>Period:</strong>
        ${[
          ["today", "Today"],
          ["yesterday", "Yesterday"],
          ["7d", "Last 7 Days"],
          ["30d", "Last 30 Days"],
          ["this_month", "This Month"],
          ["prev_month", "Previous Month"]
        ]
          .map(
            ([k, label]) =>
              `<button type="button" class="btn btn-sm ${activePreset === k ? "btn-primary" : "btn-outline"} js-an-preset" data-preset="${k}">${label}</button>`
          )
          .join("")}
        <input type="date" id="an-from" value="${escapeHtml(fromDate)}" class="input" style="max-width:145px;" />
        <input type="date" id="an-to" value="${escapeHtml(toDate)}" class="input" style="max-width:145px;" />
        <button type="button" id="an-custom-btn" class="btn btn-accent btn-sm">Apply Custom</button>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-label">Total Revenue</div><div class="kpi-value">₹${kpis.totalRevenue}</div></div>
        <div class="kpi-card"><div class="kpi-label">Today's Revenue</div><div class="kpi-value">₹${kpis.todayRevenue}</div></div>
        <div class="kpi-card"><div class="kpi-label">Total Orders</div><div class="kpi-value">${kpis.totalOrders}</div></div>
        <div class="kpi-card"><div class="kpi-label">Today's Orders</div><div class="kpi-value">${kpis.todayOrders}</div></div>
        <div class="kpi-card"><div class="kpi-label">Pending Orders</div><div class="kpi-value">${kpis.pendingOrders}</div></div>
        <div class="kpi-card"><div class="kpi-label">Completed Orders</div><div class="kpi-value">${kpis.completedOrders}</div></div>
        <div class="kpi-card"><div class="kpi-label">Total Customers</div><div class="kpi-value">${kpis.totalCustomers}</div></div>
        <div class="kpi-card"><div class="kpi-label">New Customers</div><div class="kpi-value">${kpis.newCustomers}</div></div>
        <div class="kpi-card"><div class="kpi-label">Avg Order Value</div><div class="kpi-value">₹${kpis.averageOrderValue}</div></div>
        <div class="kpi-card"><div class="kpi-label">Active Products</div><div class="kpi-value">${kpis.activeProducts}</div></div>
        <div class="kpi-card"><div class="kpi-label">Reservations</div><div class="kpi-value">${kpis.reservations}</div></div>
        <div class="kpi-card"><div class="kpi-label">Pending Payments</div><div class="kpi-value">${kpis.pendingPayments}</div></div>
      </div>

      <div class="grid-2" style="margin-bottom:1rem;">
        <div class="panel"><h3>Revenue &amp; Orders Over Time</h3><canvas id="chart-rev" height="140"></canvas></div>
        <div class="panel"><h3>Best-Selling Products</h3><canvas id="chart-prod" height="140"></canvas></div>
        <div class="panel"><h3>Order Status Distribution</h3><canvas id="chart-status" height="140"></canvas></div>
        <div class="panel"><h3>Payment Method Distribution</h3><canvas id="chart-pay" height="140"></canvas></div>
        <div class="panel"><h3>Category Revenue</h3><canvas id="chart-cat" height="140"></canvas></div>
        <div class="panel"><h3>New Customers &amp; Reservations</h3><canvas id="chart-growth" height="140"></canvas></div>
      </div>

      <div class="grid-2" style="margin-bottom:1rem;">
        <div class="panel table-wrap">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.5rem;">
            <h3>Latest Orders</h3>
            <a href="/admin/orders" class="btn btn-outline btn-sm">All Orders →</a>
          </div>
          <table><thead><tr><th>Order #</th><th>Customer</th><th>Total</th><th>Status</th></tr></thead>
          <tbody>${(activity.recentOrders || []).map((o) => `<tr><td><strong>${escapeHtml(o.orderNumber)}</strong></td><td>${escapeHtml(o.customerDetails?.name || "-")}</td><td>₹${o.pricing?.grandTotal ?? 0}</td><td>${escapeHtml(o.status || "-")}</td></tr>`).join("") || "<tr><td colspan='4'>No orders yet.</td></tr>"}</tbody></table>
        </div>
        <div class="panel table-wrap">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.5rem;">
            <h3>Recent Admin &amp; Email Alerts</h3>
            <a href="/admin/email-logs" class="btn btn-outline btn-sm">Email Logs →</a>
          </div>
          <table><thead><tr><th>Event</th><th>Details</th></tr></thead>
          <tbody>
            ${(activity.failedEmails || []).map((e) => `<tr><td><span class="badge" style="background:#ffebee;color:#b71c1c;">Email Failed</span></td><td>${escapeHtml(e.recipient)}: ${escapeHtml(e.errorMessage || "Error")}</td></tr>`).join("")}
            ${(activity.recentActivities || []).map((a) => `<tr><td>${escapeHtml(a.action)}</td><td>${escapeHtml(a.staffUser?.name || "Admin")}: ${escapeHtml(a.details || a.resourceType)}</td></tr>`).join("")}
          </tbody></table>
        </div>
      </div>

      <div class="panel">
        <h3 style="margin-bottom:0.45rem;">Custom Branded QR Menu Generator</h3>
        <p style="font-size:0.86rem;color:var(--stone);margin-bottom:1rem;">Generate printable table-tent QR cards with your logo, brand name, and high-error-correction scannable QR code.</p>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:0.65rem;margin-bottom:0.85rem;">
          <label>Table / Target
            <select id="qr-table-select" class="select">
              <option value="">General Menu (/menu)</option>
              ${Array.from({ length: 20 }, (_, i) => {
                const code = `T${String(i + 1).padStart(2, "0")}`;
                return `<option value="${code}">Table ${code} (/menu?table=${code})</option>`;
              }).join("")}
            </select>
          </label>
          <label>Brand Name
            <input type="text" id="qr-brand-input" value="SHAYAM CAFE" class="input" />
          </label>
          <label>Caption / Callout
            <input type="text" id="qr-caption-input" value="SCAN FOR DIGITAL MENU" class="input" />
          </label>
          <label>Center Logo URL (Optional)
            <input type="text" id="qr-logo-input" placeholder="Leave blank for SHAYAM emblem" class="input" />
          </label>
        </div>
        <div style="display:flex;gap:0.65rem;flex-wrap:wrap;align-items:center;">
          <button type="button" id="qr-gen-btn" class="btn btn-accent btn-sm">Generate Branded QR</button>
          <button type="button" id="qr-dl-btn" class="btn btn-primary btn-sm">Download Branded PNG</button>
        </div>
        <div style="margin-top:1.15rem;display:flex;align-items:flex-start;gap:1.5rem;flex-wrap:wrap;">
          <canvas id="qr-branded-canvas" width="520" height="660" style="width:260px;height:330px;border:1px solid var(--border);background:#F5F1E8;"></canvas>
          <div style="display:flex;flex-direction:column;gap:0.4rem;">
            <strong>Target URL:</strong>
            <code id="qr-url-label" style="font-size:0.86rem;word-break:break-all;">https://shayam-cafe.vercel.app/menu</code>
            <small style="color:var(--stone);">Uses ECC-H (30% error correction) so the center logo badge scans cleanly on all phone cameras.</small>
          </div>
        </div>
      </div>
    `;

    el.querySelectorAll(".js-an-preset").forEach((b) => {
      b.onclick = () => {
        activePreset = b.dataset.preset;
        renderDashboard();
      };
    });
    document.getElementById("an-custom-btn").onclick = () => {
      fromDate = document.getElementById("an-from").value;
      toDate = document.getElementById("an-to").value;
      if (!fromDate || !toDate) return showToast("Select both start and end dates", "error");
      activePreset = "custom";
      renderDashboard();
    };

    if (window.Chart) {
      const mk = (id, cfg) => {
        const ctx = document.getElementById(id);
        if (ctx) chartInstances.push(new window.Chart(ctx, cfg));
      };
      mk("chart-rev", {
        type: "line",
        data: {
          labels: (charts.revenueOverTime || []).map((d) => d._id),
          datasets: [{ label: "Revenue (₹)", data: (charts.revenueOverTime || []).map((d) => d.revenue), borderColor: "#e65336", tension: 0.25 }]
        }
      });
      mk("chart-prod", {
        type: "bar",
        data: {
          labels: (charts.bestSellingProducts || []).map((p) => p._id),
          datasets: [{ label: "Units Sold", data: (charts.bestSellingProducts || []).map((p) => p.quantity), backgroundColor: "#171714" }]
        }
      });
      mk("chart-status", {
        type: "doughnut",
        data: {
          labels: (charts.orderStatusDistribution || []).map((s) => s._id),
          datasets: [{ data: (charts.orderStatusDistribution || []).map((s) => s.count), backgroundColor: ["#e65336", "#eacb72", "#171714", "#74716a", "#2e7d32", "#1565c0"] }]
        }
      });
      mk("chart-pay", {
        type: "pie",
        data: {
          labels: (charts.paymentMethodDistribution || []).map((p) => p._id || "other"),
          datasets: [{ data: (charts.paymentMethodDistribution || []).map((p) => p.count), backgroundColor: ["#171714", "#e65336", "#eacb72"] }]
        }
      });
      mk("chart-cat", {
        type: "bar",
        data: {
          labels: (charts.bestPerformingCategories || []).map((c) => c._id),
          datasets: [{ label: "Revenue (₹)", data: (charts.bestPerformingCategories || []).map((c) => c.revenue), backgroundColor: "#eacb72" }]
        }
      });
      mk("chart-growth", {
        type: "bar",
        data: {
          labels: (charts.customersOverTime || []).map((c) => c._id),
          datasets: [{ label: "New Customers", data: (charts.customersOverTime || []).map((c) => c.count), backgroundColor: "#2e7d32" }]
        }
      });
    }

    const qrSelect = document.getElementById("qr-table-select");
    const qrBrandInput = document.getElementById("qr-brand-input");
    const qrCapInput = document.getElementById("qr-caption-input");
    const qrLogoInput = document.getElementById("qr-logo-input");
    const qrGen = document.getElementById("qr-gen-btn");
    const qrDlBtn = document.getElementById("qr-dl-btn");
    const qrCanvas = document.getElementById("qr-branded-canvas");
    const qrLabel = document.getElementById("qr-url-label");

    function drawFallbackEmblem(ctx, cx, cy, size) {
      ctx.fillStyle = "#171714";
      ctx.fillRect(cx - size / 2, cy - size / 2, size, size);
      ctx.fillStyle = "#F5F1E8";
      ctx.font = `700 ${Math.round(size * 0.58)}px "Space Grotesk", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("S", cx - size * 0.1, cy + 2);
      ctx.fillStyle = "#E65336";
      ctx.beginPath();
      ctx.arc(cx + size * 0.22, cy + size * 0.16, size * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    async function renderBrandedQr() {
      if (!qrCanvas) return;
      const ctx = qrCanvas.getContext("2d");
      const table = qrSelect.value;
      const brand = (qrBrandInput.value || "SHAYAM CAFE").trim().toUpperCase();
      const caption = (qrCapInput.value || "SCAN FOR DIGITAL MENU").trim().toUpperCase();
      const logoUrl = (qrLogoInput.value || "").trim();
      const targetUrl = table
        ? `https://shayam-cafe.vercel.app/menu?table=${encodeURIComponent(table)}`
        : "https://shayam-cafe.vercel.app/menu";
      qrLabel.textContent = targetUrl;

      // Background & editorial frame
      ctx.fillStyle = "#F5F1E8";
      ctx.fillRect(0, 0, 520, 660);
      ctx.strokeStyle = "#171714";
      ctx.lineWidth = 6;
      ctx.strokeRect(16, 16, 488, 628);

      // Header brand text
      ctx.fillStyle = "#171714";
      ctx.font = '700 32px "Space Grotesk", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(brand, 260, 66);

      ctx.fillStyle = "#E65336";
      ctx.font = '700 13px "Space Grotesk", sans-serif';
      ctx.fillText("SPECIALTY COFFEE & KITCHEN · SIKAR", 260, 96);

      // Load high-ECC QR image
      const qrApi = `https://api.qrserver.com/v1/create-qr-code/?size=360x360&ecc=H&color=171714&bgcolor=F5F1E8&margin=1&data=${encodeURIComponent(targetUrl)}`;
      const qrImg = new Image();
      qrImg.crossOrigin = "anonymous";
      qrImg.onload = () => {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(68, 124, 384, 384);
        ctx.strokeStyle = "#171714";
        ctx.lineWidth = 2;
        ctx.strokeRect(68, 124, 384, 384);
        ctx.drawImage(qrImg, 80, 136, 360, 360);

        // Center badge frame
        const badgeSize = 84;
        ctx.fillStyle = "#F5F1E8";
        ctx.fillRect(260 - badgeSize / 2 - 5, 316 - badgeSize / 2 - 5, badgeSize + 10, badgeSize + 10);

        if (logoUrl) {
          const logoImg = new Image();
          logoImg.crossOrigin = "anonymous";
          logoImg.onload = () => {
            ctx.drawImage(logoImg, 260 - badgeSize / 2, 316 - badgeSize / 2, badgeSize, badgeSize);
          };
          logoImg.onerror = () => drawFallbackEmblem(ctx, 260, 316, badgeSize);
          logoImg.src = logoUrl;
        } else {
          drawFallbackEmblem(ctx, 260, 316, badgeSize);
        }

        // Table / Footer label
        ctx.fillStyle = "#171714";
        ctx.fillRect(68, 534, 384, 44);
        ctx.fillStyle = "#F5F1E8";
        ctx.font = '700 16px "Space Grotesk", sans-serif';
        ctx.fillText(table ? `TABLE ${table} · ${caption}` : caption, 260, 557);

        ctx.fillStyle = "#74716A";
        ctx.font = '500 13px "DM Sans", sans-serif';
        ctx.fillText("Near CLC, Piprali Road, Sikar · 9887374746", 260, 608);
      };
      qrImg.src = qrApi;
    }

    if (qrGen) {
      qrGen.onclick = renderBrandedQr;
      renderBrandedQr();
    }
    if (qrDlBtn) {
      qrDlBtn.onclick = () => {
        try {
          const url = qrCanvas.toDataURL("image/png");
          const a = document.createElement("a");
          const t = qrSelect.value;
          a.href = url;
          a.download = t ? `shayam-cafe-table-${t}-qr.png` : "shayam-cafe-menu-qr.png";
          a.click();
          showToast("Branded QR PNG downloaded");
        } catch {
          showToast("If using an external logo URL without CORS, leave Logo URL blank for the built-in emblem.", "warning");
        }
      };
    }
  }

  await renderDashboard();
  window.addEventListener("sc:new-order", () => {
    renderDashboard();
  });
}

async function loadOrders(el) {
  const urlParams = new URLSearchParams(window.location.search);
  let statusFilter = "All";
  let searchFilter = urlParams.get("order") || "";

  const STAGE_FLOW_DELIVERY = ["Pending", "Confirmed", "Processing", "Preparing", "Out for Delivery", "Delivered"];
  const STAGE_FLOW_PICKUP = ["Pending", "Confirmed", "Processing", "Preparing", "Ready for Pickup", "Delivered"];

  const ALLOWED_NEXT_ACTIONS = {
    Pending: [
      { status: "Confirmed", label: "Confirm Order", cls: "btn-accent", confirmMsg: null },
      { status: "Cancelled", label: "Cancel Order", cls: "btn-danger", confirmMsg: "cancel" }
    ],
    Confirmed: [
      { status: "Processing", label: "Processing", cls: "btn-accent", confirmMsg: null },
      { status: "Preparing", label: "Preparing", cls: "btn-outline", confirmMsg: null },
      { status: "Cancelled", label: "Cancel Order", cls: "btn-danger", confirmMsg: "cancel" }
    ],
    Processing: [
      { status: "Preparing", label: "Preparing", cls: "btn-accent", confirmMsg: null },
      { status: "Cancelled", label: "Cancel Order", cls: "btn-danger", confirmMsg: "cancel" }
    ],
    Preparing: [
      { status: "Ready for Pickup", label: "Ready for Pickup", cls: "btn-accent", confirmMsg: null },
      { status: "Out for Delivery", label: "Out for Delivery", cls: "btn-primary", confirmMsg: null },
      { status: "Cancelled", label: "Cancel Order", cls: "btn-danger", confirmMsg: "cancel" }
    ],
    Ready: [
      { status: "Out for Delivery", label: "Out for Delivery", cls: "btn-primary", confirmMsg: null },
      { status: "Delivered", label: "Delivered", cls: "btn-accent", confirmMsg: "deliver" },
      { status: "Cancelled", label: "Cancel Order", cls: "btn-danger", confirmMsg: "cancel" }
    ],
    "Ready for Pickup": [
      { status: "Out for Delivery", label: "Out for Delivery", cls: "btn-primary", confirmMsg: null },
      { status: "Delivered", label: "Delivered", cls: "btn-accent", confirmMsg: "deliver" },
      { status: "Cancelled", label: "Cancel Order", cls: "btn-danger", confirmMsg: "cancel" }
    ],
    "Out for delivery": [
      { status: "Delivered", label: "Delivered", cls: "btn-accent", confirmMsg: "deliver" },
      { status: "Cancelled", label: "Cancel Order", cls: "btn-danger", confirmMsg: "cancel" }
    ],
    "Out for Delivery": [
      { status: "Delivered", label: "Delivered", cls: "btn-accent", confirmMsg: "deliver" },
      { status: "Cancelled", label: "Cancel Order", cls: "btn-danger", confirmMsg: "cancel" }
    ],
    Delivered: [],
    Cancelled: []
  };

  function normalizeStepIdx(flow, status) {
    if (status === "Ready" && flow.includes("Ready for Pickup")) return flow.indexOf("Ready for Pickup");
    if (status === "Out for delivery" && flow.includes("Out for Delivery")) return flow.indexOf("Out for Delivery");
    return flow.indexOf(status);
  }

  async function renderOrders() {
    const res = await api.get(
      `/admin/orders?limit=50&status=${encodeURIComponent(statusFilter)}&search=${encodeURIComponent(searchFilter)}`
    );
    const orders = res.data.orders || [];
    const allTabs = ["All", "Pending", "Confirmed", "Processing", "Preparing", "Ready for Pickup", "Out for Delivery", "Delivered", "Cancelled"];

    el.innerHTML = `
      <div class="panel" style="display:flex;flex-direction:column;gap:0.75rem;">
        <div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
          ${allTabs
            .map(
              (t) =>
                `<button type="button" class="btn btn-sm ${statusFilter === t ? "btn-primary" : "btn-outline"} js-ord-tab" style="${statusFilter !== t ? "color:var(--espresso);border-color:var(--border);" : ""}" data-status="${t}">${t}</button>`
            )
            .join("")}
        </div>
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
          <input type="search" id="ord-search" value="${escapeHtml(searchFilter)}" placeholder="Search Order #, Customer name or email..." class="input" style="max-width:320px;" />
          <button type="button" id="ord-search-btn" class="btn btn-accent btn-sm">Search</button>
        </div>
      </div>

      ${
        orders.length
          ? orders
              .map((o) => {
                const flow = o.orderType === "delivery" ? STAGE_FLOW_DELIVERY : STAGE_FLOW_PICKUP;
                const currentIdx = normalizeStepIdx(flow, o.status);
                const actions = ALLOWED_NEXT_ACTIONS[o.status] || [];
                const isPaid = o.paymentStatus === "paid";

                return `
                  <article class="order-card">
                    <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:0.75rem;">
                      <div>
                        <strong style="font-size:1.08rem;">${escapeHtml(o.orderNumber)}</strong>
                        <span class="badge" style="margin-left:0.4rem;">${escapeHtml((o.orderType || "delivery").toUpperCase())}${o.tableCode ? ` · Table ${escapeHtml(o.tableCode)}` : ""}</span>
                        <span class="pay-badge ${isPaid ? "paid" : "pending"}" style="margin-left:0.4rem;">
                          ${isPaid ? "PAID" : `${escapeHtml((o.paymentMethod || "cod").toUpperCase())} · UNPAID`}
                        </span>
                        <div style="font-size:0.82rem;color:var(--stone);margin-top:0.2rem;">
                          ${new Date(o.createdAt).toLocaleString()} · <strong>${escapeHtml(o.customerDetails?.name || "-")}</strong> (${escapeHtml(o.customerDetails?.phone || "-")})
                        </div>
                        ${o.customerDetails?.address ? `<div style="font-size:0.82rem;color:var(--stone);">Address: ${escapeHtml(o.customerDetails.address)}</div>` : ""}
                        ${o.orderNotes ? `<div style="font-size:0.82rem;color:var(--terracotta);">Note: ${escapeHtml(o.orderNotes)}</div>` : ""}
                      </div>
                      <div style="text-align:right;">
                        <div style="font-family:'Space Grotesk',sans-serif;font-size:1.25rem;font-weight:700;">₹${o.pricing?.grandTotal ?? 0}</div>
                        <small style="color:var(--stone);">Items: ${o.items.map((i) => `${escapeHtml(i.name)}×${i.quantity}`).join(", ")}</small>
                      </div>
                    </div>

                    <div class="order-stepper" aria-label="Order Stage Progress">
                      ${
                        o.status === "Cancelled"
                          ? `<span class="order-step cancelled">Cancelled</span>`
                          : flow
                              .map((stage, idx) => {
                                const cls = idx < currentIdx ? "done" : idx === currentIdx ? "active" : "";
                                const prefix = idx < currentIdx ? "✓ " : `${idx + 1}. `;
                                return `<span class="order-step ${cls}">${prefix}${stage}</span>`;
                              })
                              .join(`<span style="color:var(--stone);font-size:0.8rem;">→</span>`)
                      }
                    </div>

                    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.6rem;padding-top:0.65rem;border-top:1px solid var(--border);">
                      <div style="display:flex;gap:0.45rem;flex-wrap:wrap;align-items:center;">
                        ${actions
                          .map(
                            (act) => `
                          <button
                            type="button"
                            class="btn ${act.cls} btn-sm js-stage-btn"
                            style="${act.cls === "btn-outline" ? "color:var(--espresso);border-color:var(--espresso);" : ""}"
                            data-id="${o._id}"
                            data-status="${act.status}"
                            data-confirm="${act.confirmMsg || ""}"
                            data-num="${escapeHtml(o.orderNumber)}"
                          >${act.label}</button>
                        `
                          )
                          .join("")}
                        ${
                          !isPaid && o.status !== "Cancelled"
                            ? `<button type="button" class="btn btn-primary btn-sm js-cod" data-id="${o._id}" data-num="${escapeHtml(o.orderNumber)}">
                                Mark Paid (₹${o.pricing?.grandTotal ?? 0})
                              </button>`
                            : ""
                        }
                      </div>

                      <div style="display:flex;gap:0.45rem;align-items:center;">
                        <button type="button" class="btn btn-outline btn-sm js-hist" style="color:var(--espresso);border-color:var(--border);" data-id="${o._id}">History (${(o.statusHistory || []).length})</button>
                        <button type="button" class="btn btn-primary btn-sm js-inv" data-id="${o._id}">Print Invoice</button>
                      </div>
                    </div>
                  </article>
                `;
              })
              .join("")
          : `<div class="panel">No orders found for this filter.</div>`
      }
    `;

    el.querySelectorAll(".js-ord-tab").forEach((b) => {
      b.onclick = () => {
        statusFilter = b.dataset.status;
        renderOrders();
      };
    });

    document.getElementById("ord-search-btn").onclick = () => {
      searchFilter = document.getElementById("ord-search").value.trim();
      renderOrders();
    };

    el.querySelectorAll(".js-stage-btn").forEach((btn) => {
      btn.onclick = async () => {
        const nextStatus = btn.dataset.status;
        const confirmKind = btn.dataset.confirm;
        let note = "";

        if (confirmKind === "cancel") {
          const reason = prompt(`Cancel order ${btn.dataset.num}? Enter cancellation reason (optional):`);
          if (reason === null) return;
          note = reason;
        } else if (confirmKind === "deliver") {
          if (!confirm(`Confirm ${btn.dataset.num} has been Delivered?`)) return;
        }

        btn.disabled = true;
        try {
          await api.patch(`/admin/orders/${btn.dataset.id}/status`, { status: nextStatus, note });
          showToast(`${btn.dataset.num} updated to ${nextStatus}`, nextStatus === "Cancelled" ? "warning" : "success");
          renderOrders();
        } catch (err) {
          showToast(err.message, "error");
          btn.disabled = false;
        }
      };
    });

    el.querySelectorAll(".js-hist").forEach((btn) => {
      btn.onclick = () => {
        const o = orders.find((x) => x._id === btn.dataset.id);
        if (!o) return;
        openAdminModal(`
          <h3 style="margin-bottom:0.75rem;">Order History: ${escapeHtml(o.orderNumber)}</h3>
          <div style="display:flex;flex-direction:column;gap:0.5rem;">
            ${(o.statusHistory || [])
              .slice()
              .reverse()
              .map(
                (h) => `
              <div style="padding:0.65rem;border:1px solid var(--border);background:var(--bg);">
                <strong>${escapeHtml(h.status)}</strong> · <small>${new Date(h.timestamp).toLocaleString()}</small>
                <div style="font-size:0.84rem;color:var(--stone);">${escapeHtml(h.note || "-")} ${h.updatedByName ? `(by ${escapeHtml(h.updatedByName)})` : ""}</div>
              </div>
            `
              )
              .join("")}
          </div>
          <div style="margin-top:0.85rem;"><button type="button" id="hist-close" class="btn btn-primary btn-sm">Close</button></div>
        `);
        document.getElementById("hist-close").onclick = closeAdminModal;
      };
    });

    el.querySelectorAll(".js-cod").forEach((btn) => {
      btn.onclick = async () => {
        if (!confirm(`Confirm payment received for ${btn.dataset.num}?`)) return;
        btn.disabled = true;
        try {
          await api.patch(`/admin/orders/${btn.dataset.id}/collect-payment`, {});
          showToast(`${btn.dataset.num} marked as PAID`);
          renderOrders();
        } catch (err) {
          showToast(err.message, "error");
          btn.disabled = false;
        }
      };
    });

    el.querySelectorAll(".js-inv").forEach((btn) => {
      btn.onclick = () => {
        const o = orders.find((x) => x._id === btn.dataset.id);
        if (!o) return;
        const w = window.open("", "_blank", "width=700,height=700");
        w.document.write(`
          <html><head><title>Invoice ${escapeHtml(o.orderNumber)}</title></head><body style="font-family:sans-serif;padding:24px;">
          <h2>Shayam Cafe — Tax Invoice</h2>
          <p><strong>Order:</strong> ${escapeHtml(o.orderNumber)} | <strong>Date:</strong> ${new Date(o.createdAt).toLocaleString()}</p>
          <p><strong>Customer:</strong> ${escapeHtml(o.customerDetails.name)} (${escapeHtml(o.customerDetails.phone)})</p>
          <p><strong>Stage:</strong> ${escapeHtml(o.status)} | <strong>Payment:</strong> ${escapeHtml(o.paymentMethod.toUpperCase())} (${escapeHtml(o.paymentStatus.toUpperCase())})</p>
          <hr/><ul>${o.items.map((i) => `<li>${escapeHtml(i.name)} × ${i.quantity} = ₹${i.lineTotal}</li>`).join("")}</ul>
          <p>Subtotal: ₹${o.pricing.subtotal} | Tax: ₹${o.pricing.taxAmount} | Delivery: ₹${o.pricing.deliveryFee} | Discount: ₹${o.pricing.discountAmount}</p>
          <h3>Grand Total: ₹${o.pricing.grandTotal}</h3>
          <script>window.print();</script></body></html>
        `);
        w.document.close();
      };
    });
  }

  await renderOrders();
  window.addEventListener("sc:new-order", () => {
    renderOrders();
  });
}

async function loadProducts(el) {
  const [prodRes, catRes] = await Promise.all([api.get("/products?limit=all"), api.get("/categories?includeHidden=true")]);
  const products = prodRes.data.products || [];
  const categories = catRes.data.categories || [];

  el.innerHTML = `
    <div style="margin-bottom:1rem;"><button type="button" class="btn btn-accent" id="add-prod-btn">+ Add Product</button></div>
    <div class="panel table-wrap">
      <table>
        <thead><tr><th>Name</th><th>Category</th><th>Price</th><th>Available</th><th>Flags</th><th>Actions</th></tr></thead>
        <tbody>
          ${products
            .map(
              (p) => `
            <tr>
              <td><strong>${escapeHtml(p.name)}</strong></td>
              <td>${escapeHtml(p.category?.name || "-")}</td>
              <td>₹${p.price}</td>
              <td>${p.isAvailable ? "Yes" : "Sold Out"}</td>
              <td>${[p.isSpecial && "Special", p.isFeatured && "Featured", p.isBestseller && "Bestseller"].filter(Boolean).join(", ") || "-"}</td>
              <td style="display:flex;gap:0.4rem;">
                <button type="button" class="btn btn-primary btn-sm js-edit" data-id="${p._id}">Edit</button>
                <button type="button" class="btn btn-danger btn-sm js-del" data-id="${p._id}">Delete</button>
              </td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;

  function openProdModal(prod = null) {
    openAdminModal(`
      <h3 style="margin-bottom:1rem;">${prod ? "Edit Product" : "Add Product"}</h3>
      <form id="prod-form" style="display:flex;flex-direction:column;gap:0.75rem;">
        <input type="text" name="name" required placeholder="Name" class="input" value="${escapeHtml(prod?.name || "")}" />
        <textarea name="description" rows="2" placeholder="Description" class="textarea">${escapeHtml(prod?.description || "")}</textarea>
        <input type="number" name="price" required min="1" placeholder="Price (INR)" class="input" value="${prod?.price || ""}" />
        <select name="category" required class="select">
          ${categories.map((c) => `<option value="${c._id}" ${prod?.category?._id === c._id ? "selected" : ""}>${escapeHtml(c.name)}</option>`).join("")}
        </select>
        <select name="dietaryType" class="select">
          ${["veg", "vegan", "non-veg"].map((d) => `<option value="${d}" ${prod?.dietaryType === d ? "selected" : ""}>${d}</option>`).join("")}
        </select>
        <input type="text" name="image" placeholder="Image URL or path (e.g. items/coffee.jpg)" class="input" value="${escapeHtml(prod?.image || "")}" />
        <input type="file" name="imageFile" accept="image/*" class="input" />
        <div style="display:flex;gap:0.9rem;flex-wrap:wrap;font-size:0.86rem;">
          <label><input type="checkbox" name="isAvailable" ${prod?.isAvailable !== false ? "checked" : ""} /> Available</label>
          <label><input type="checkbox" name="isSpecial" ${prod?.isSpecial ? "checked" : ""} /> Special</label>
          <label><input type="checkbox" name="isFeatured" ${prod?.isFeatured ? "checked" : ""} /> Featured</label>
          <label><input type="checkbox" name="isBestseller" ${prod?.isBestseller ? "checked" : ""} /> Bestseller</label>
        </div>
        <div style="display:flex;gap:0.5rem;">
          <button type="submit" class="btn btn-primary">Save</button>
          <button type="button" class="btn btn-danger" id="cancel-m">Cancel</button>
        </div>
      </form>
    `);
    document.getElementById("cancel-m").onclick = closeAdminModal;
    document.getElementById("prod-form").onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target;
      const fd = new FormData();
      fd.append("name", f.name.value);
      fd.append("description", f.description.value);
      fd.append("price", f.price.value);
      fd.append("category", f.category.value);
      fd.append("dietaryType", f.dietaryType.value);
      if (f.image.value) fd.append("image", f.image.value);
      if (f.imageFile.files[0]) fd.append("image", f.imageFile.files[0]);
      fd.append("isAvailable", String(f.isAvailable.checked));
      fd.append("isSpecial", String(f.isSpecial.checked));
      fd.append("isFeatured", String(f.isFeatured.checked));
      fd.append("isBestseller", String(f.isBestseller.checked));
      try {
        if (prod) await api.put(`/products/${prod._id}`, fd);
        else await api.post("/products", fd);
        closeAdminModal();
        showToast("Product saved");
        loadProducts(el);
      } catch (err) {
        showToast(err.message, "error");
      }
    };
  }

  document.getElementById("add-prod-btn").onclick = () => openProdModal(null);
  el.querySelectorAll(".js-edit").forEach((b) => {
    b.onclick = () => openProdModal(products.find((p) => p._id === b.dataset.id));
  });
  el.querySelectorAll(".js-del").forEach((b) => {
    b.onclick = async () => {
      if (!confirm("Delete product?")) return;
      await api.delete(`/products/${b.dataset.id}`);
      showToast("Product deleted");
      loadProducts(el);
    };
  });
}

async function loadCategories(el) {
  const res = await api.get("/categories?includeHidden=true");
  const categories = res.data.categories || [];
  el.innerHTML = `
    <form id="cat-form" class="panel" style="display:flex;gap:0.75rem;flex-wrap:wrap;">
      <input type="text" name="name" required placeholder="Category Name" class="input" style="max-width:220px;" />
      <input type="text" name="description" placeholder="Description" class="input" style="max-width:280px;" />
      <button type="submit" class="btn btn-accent">Add Category</button>
    </form>
    <div class="panel table-wrap">
      <table><thead><tr><th>Name</th><th>Slug</th><th>Visible</th><th>Action</th></tr></thead>
      <tbody>${categories.map((c) => `<tr><td>${escapeHtml(c.name)}</td><td>${escapeHtml(c.slug)}</td><td>${c.isVisible ? "Yes" : "Hidden"}</td><td><button type="button" class="btn btn-danger btn-sm js-del-cat" data-id="${c._id}">Delete</button></td></tr>`).join("")}</tbody></table>
    </div>
  `;
  document.getElementById("cat-form").onsubmit = async (e) => {
    e.preventDefault();
    await api.post("/categories", { name: e.target.name.value, description: e.target.description.value });
    showToast("Category created");
    loadCategories(el);
  };
  el.querySelectorAll(".js-del-cat").forEach((b) => {
    b.onclick = async () => {
      await api.delete(`/categories/${b.dataset.id}`);
      showToast("Category deleted");
      loadCategories(el);
    };
  });
}

async function loadReservations(el) {
  const res = await api.get("/admin/reservations");
  const list = res.data.reservations || [];
  el.innerHTML = `
    <div class="panel table-wrap">
      <table><thead><tr><th>Code</th><th>Guest</th><th>Date &amp; Slot</th><th>Guests</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>${list.map((r) => `<tr><td><strong>${escapeHtml(r.reservationCode)}</strong></td><td>${escapeHtml(r.customerName)}<br><small>${escapeHtml(r.phone)}</small></td><td>${escapeHtml(r.date)} · ${escapeHtml(r.timeSlot)}</td><td>${r.guests}</td><td>${escapeHtml(r.status)}</td><td style="display:flex;gap:0.4rem;"><button type="button" class="btn btn-primary btn-sm js-ra" data-id="${r._id}" data-s="Confirmed">Approve</button><button type="button" class="btn btn-danger btn-sm js-ra" data-id="${r._id}" data-s="Rejected">Reject</button></td></tr>`).join("")}</tbody></table>
    </div>
  `;
  el.querySelectorAll(".js-ra").forEach((b) => {
    b.onclick = async () => {
      await api.put(`/admin/reservations/${b.dataset.id}`, { status: b.dataset.s });
      showToast(`Reservation ${b.dataset.s}`);
      loadReservations(el);
    };
  });
}

async function loadCustomers(el) {
  const res = await api.get("/admin/customers");
  const customers = res.data.customers || [];
  el.innerHTML = `
    <div class="panel table-wrap">
      <table><thead><tr><th>Name</th><th>Email</th><th>Verified</th><th>Loyalty Pts</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>${customers.map((c) => `<tr><td>${escapeHtml(c.name)}</td><td>${escapeHtml(c.email)}</td><td>${c.isEmailVerified ? "Verified" : "Pending"}</td><td>${c.loyaltyPoints || 0}</td><td>${c.isActive ? "Active" : "Suspended"}</td><td><button type="button" class="btn btn-primary btn-sm js-tc" data-id="${c._id}">${c.isActive ? "Suspend" : "Activate"}</button></td></tr>`).join("")}</tbody></table>
    </div>
  `;
  el.querySelectorAll(".js-tc").forEach((b) => {
    b.onclick = async () => {
      await api.put(`/admin/customers/${b.dataset.id}/toggle`, {});
      showToast("Customer status updated");
      loadCustomers(el);
    };
  });
}

async function loadCoupons(el) {
  const res = await api.get("/admin/coupons");
  const coupons = res.data.coupons || [];
  el.innerHTML = `
    <form id="cp-form" class="panel" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:0.65rem;">
      <input type="text" name="code" required placeholder="CODE" class="input" />
      <select name="discountType" class="select"><option value="percentage">Percentage</option><option value="fixed">Fixed ₹</option></select>
      <input type="number" name="discountValue" required min="1" placeholder="Value" class="input" />
      <input type="number" name="minOrderValue" min="0" placeholder="Min Order ₹" class="input" />
      <input type="date" name="expiresAt" required class="input" />
      <button type="submit" class="btn btn-accent">Create Coupon</button>
    </form>
    <div class="panel table-wrap">
      <table><thead><tr><th>Code</th><th>Discount</th><th>Min Order</th><th>Used</th><th>Expires</th><th>Action</th></tr></thead>
      <tbody>${coupons.map((c) => `<tr><td><strong>${escapeHtml(c.code)}</strong></td><td>${c.discountType === "percentage" ? `${c.discountValue}%` : `₹${c.discountValue}`}</td><td>₹${c.minOrderValue}</td><td>${c.usedCount}</td><td>${new Date(c.expiresAt).toLocaleDateString()}</td><td><button type="button" class="btn btn-danger btn-sm js-dc" data-id="${c._id}">Delete</button></td></tr>`).join("")}</tbody></table>
    </div>
  `;
  document.getElementById("cp-form").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    await api.post("/admin/coupons", {
      code: f.code.value,
      discountType: f.discountType.value,
      discountValue: Number(f.discountValue.value),
      minOrderValue: Number(f.minOrderValue.value || 0),
      expiresAt: f.expiresAt.value
    });
    showToast("Coupon created");
    loadCoupons(el);
  };
  el.querySelectorAll(".js-dc").forEach((b) => {
    b.onclick = async () => {
      await api.delete(`/admin/coupons/${b.dataset.id}`);
      showToast("Coupon deleted");
      loadCoupons(el);
    };
  });
}

async function loadGallery(el) {
  const res = await api.get("/admin/cms/gallery");
  const items = res.data.items || [];
  const categories = res.data.categories || [];
  const catOptions = categories.map((c) => `<option value="${escapeHtml(c.name)}">${escapeHtml(c.name)}</option>`).join("");

  el.innerHTML = `
    <div class="panel" style="margin-bottom:1rem;">
      <h3>Upload Gallery Images (Single or Multiple)</h3>
      <form id="gal-form" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:0.65rem;margin-top:0.75rem;">
        <input type="text" name="title" placeholder="Title (or base title)" class="input" />
        <input type="text" name="altText" placeholder="Alt Text (SEO)" class="input" />
        <input type="text" name="caption" placeholder="Short Caption" class="input" />
        <select name="category" class="select">${catOptions || "<option>Ambiance</option>"}</select>
        <input type="text" name="imageUrl" placeholder="Or Image URL" class="input" />
        <input type="file" name="imageFiles" accept="image/*" multiple class="input" />
        <select name="status" class="select"><option value="published">Published</option><option value="draft">Draft</option></select>
        <label style="display:flex;align-items:center;gap:0.4rem;"><input type="checkbox" name="isFeatured" /> Featured</label>
        <button type="submit" class="btn btn-accent">Upload Image(s)</button>
      </form>
    </div>

    <div class="panel" style="margin-bottom:1rem;">
      <h3>Gallery Categories</h3>
      <form id="gal-cat-form" style="display:flex;gap:0.5rem;flex-wrap:wrap;margin:0.6rem 0;">
        <input type="text" name="name" required placeholder="New Category Name" class="input" style="max-width:220px;" />
        <button type="submit" class="btn btn-outline btn-sm">Add Category</button>
      </form>
      <div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
        ${categories.map((c) => `<span class="badge">${escapeHtml(c.name)}</span>`).join("")}
      </div>
    </div>

    <div class="panel table-wrap">
      <table>
        <thead><tr><th>Order</th><th>Preview</th><th>Title &amp; Alt</th><th>Category</th><th>Featured</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          ${items
            .map(
              (g) => `
            <tr>
              <td><input type="number" class="input js-gal-order" data-id="${g._id}" value="${g.displayOrder ?? 0}" style="width:65px;" /></td>
              <td><img src="${escapeHtml(resolveImageUrl(g.imageUrl, 120))}" style="width:64px;height:44px;object-fit:cover;border-radius:4px;" /></td>
              <td><strong>${escapeHtml(g.title)}</strong><br/><span style="font-size:0.78rem;color:var(--stone);">${escapeHtml(g.altText || "")}</span></td>
              <td>${escapeHtml(g.category)}</td>
              <td>${g.isFeatured ? "★ Yes" : "No"}</td>
              <td><span class="badge">${escapeHtml(g.status || (g.isVisible ? "published" : "draft"))}</span></td>
              <td style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                <button type="button" class="btn btn-outline btn-sm js-eg" data-id="${g._id}">Edit</button>
                <button type="button" class="btn btn-danger btn-sm js-dg" data-id="${g._id}">Delete</button>
              </td>
            </tr>`
            )
            .join("")}
        </tbody>
      </table>
      <div style="margin-top:0.85rem;">
        <button type="button" id="save-gal-order" class="btn btn-primary btn-sm">Save Display Order</button>
      </div>
    </div>
  `;

  document.getElementById("gal-cat-form").onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post("/admin/cms/gallery-categories", { name: e.target.name.value });
      showToast("Gallery category added");
      loadGallery(el);
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  document.getElementById("gal-form").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    const fd = new FormData();
    if (f.title.value) fd.append("title", f.title.value);
    if (f.altText.value) fd.append("altText", f.altText.value);
    if (f.caption.value) fd.append("caption", f.caption.value);
    fd.append("category", f.category.value);
    fd.append("status", f.status.value);
    fd.append("isFeatured", String(f.isFeatured.checked));
    if (f.imageUrl.value) fd.append("imageUrl", f.imageUrl.value);
    for (const file of f.imageFiles.files) {
      fd.append("images", file);
    }
    try {
      await api.post("/admin/cms/gallery", fd);
      showToast("Gallery image(s) uploaded");
      loadGallery(el);
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  document.getElementById("save-gal-order").onclick = async () => {
    const orders = Array.from(el.querySelectorAll(".js-gal-order")).map((inp) => ({
      id: inp.dataset.id,
      displayOrder: Number(inp.value) || 0
    }));
    if (!orders.length) return;
    await api.put("/admin/cms/gallery/reorder", { orders });
    showToast("Gallery order saved");
    loadGallery(el);
  };

  el.querySelectorAll(".js-eg").forEach((b) => {
    b.onclick = () => {
      const g = items.find((x) => x._id === b.dataset.id);
      if (!g) return;
      openAdminModal(`
        <h3 style="margin-bottom:0.75rem;">Edit Gallery Image</h3>
        <form id="gal-edit-form" style="display:flex;flex-direction:column;gap:0.65rem;">
          <label>Title <input type="text" name="title" required value="${escapeHtml(g.title)}" class="input" /></label>
          <label>Alt Text <input type="text" name="altText" value="${escapeHtml(g.altText || "")}" class="input" /></label>
          <label>Caption <input type="text" name="caption" value="${escapeHtml(g.caption || "")}" class="input" /></label>
          <label>Description <textarea name="description" rows="2" class="input">${escapeHtml(g.description || "")}</textarea></label>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;">
            <label>Category <select name="category" class="select">${categories.map((c) => `<option value="${escapeHtml(c.name)}" ${g.category === c.name ? "selected" : ""}>${escapeHtml(c.name)}</option>`).join("")}</select></label>
            <label>Status <select name="status" class="select"><option value="published" ${g.status !== "draft" ? "selected" : ""}>Published</option><option value="draft" ${g.status === "draft" ? "selected" : ""}>Draft</option></select></label>
          </div>
          <label style="display:flex;align-items:center;gap:0.4rem;"><input type="checkbox" name="isFeatured" ${g.isFeatured ? "checked" : ""} /> Featured Image</label>
          <label>Replace Image <input type="file" name="image" accept="image/*" class="input" /></label>
          <div style="display:flex;gap:0.5rem;margin-top:0.5rem;">
            <button type="submit" class="btn btn-primary">Save</button>
            <button type="button" id="gal-cancel" class="btn btn-outline">Cancel</button>
          </div>
        </form>
      `);
      document.getElementById("gal-cancel").onclick = closeAdminModal;
      document.getElementById("gal-edit-form").onsubmit = async (e) => {
        e.preventDefault();
        const f = e.target;
        const fd = new FormData();
        fd.append("title", f.title.value);
        fd.append("altText", f.altText.value);
        fd.append("caption", f.caption.value);
        fd.append("description", f.description.value);
        fd.append("category", f.category.value);
        fd.append("status", f.status.value);
        fd.append("isFeatured", String(f.isFeatured.checked));
        if (f.image.files[0]) fd.append("image", f.image.files[0]);
        await api.put(`/admin/cms/gallery/${g._id}`, fd);
        closeAdminModal();
        showToast("Gallery item updated");
        loadGallery(el);
      };
    };
  });

  el.querySelectorAll(".js-dg").forEach((b) => {
    b.onclick = async () => {
      await api.delete(`/admin/cms/gallery/${b.dataset.id}`);
      showToast("Image deleted");
      loadGallery(el);
    };
  });
}

async function loadMessages(el) {
  const res = await api.get("/admin/contact-messages");
  const msgs = res.data.messages || [];
  el.innerHTML = `
    <div class="panel table-wrap">
      <table><thead><tr><th>From</th><th>Subject</th><th>Message</th><th>Date</th></tr></thead>
      <tbody>${msgs.map((m) => `<tr><td>${escapeHtml(m.name)}<br><small>${escapeHtml(m.email)}</small></td><td>${escapeHtml(m.subject)}</td><td>${escapeHtml(m.message)}</td><td>${new Date(m.createdAt).toLocaleString()}</td></tr>`).join("")}</tbody></table>
    </div>
  `;
}

async function loadReviews(el) {
  const res = await api.get("/admin/reviews");
  const reviews = res.data.reviews || [];
  el.innerHTML = `
    <div class="panel table-wrap">
      <table><thead><tr><th>Guest</th><th>Rating</th><th>Comment</th><th>Visible</th><th>Actions</th></tr></thead>
      <tbody>
        ${reviews
          .map(
            (r) => `
          <tr>
            <td>${escapeHtml(r.customerName)}</td>
            <td>${"★".repeat(r.rating)}</td>
            <td>${escapeHtml(r.comment)}</td>
            <td>${r.isApproved ? "Approved" : "Hidden"}</td>
            <td style="display:flex;gap:0.4rem;">
              <button type="button" class="btn btn-primary btn-sm js-tog-rev" data-id="${r._id}">${r.isApproved ? "Hide" : "Approve"}</button>
              <button type="button" class="btn btn-danger btn-sm js-del-rev" data-id="${r._id}">Delete</button>
            </td>
          </tr>
        `
          )
          .join("")}
      </tbody></table>
    </div>
  `;
  el.querySelectorAll(".js-tog-rev").forEach((b) => {
    b.onclick = async () => {
      await api.put(`/admin/reviews/${b.dataset.id}/toggle`, {});
      showToast("Review visibility updated");
      loadReviews(el);
    };
  });
  el.querySelectorAll(".js-del-rev").forEach((b) => {
    b.onclick = async () => {
      await api.delete(`/admin/reviews/${b.dataset.id}`);
      showToast("Review deleted");
      loadReviews(el);
    };
  });
}

async function loadInvoices(el) {
  const res = await api.get("/admin/invoices");
  const invoices = res.data.invoices || [];
  el.innerHTML = `
    <div class="panel table-wrap">
      <table>
        <thead><tr><th>Invoice #</th><th>Order #</th><th>Customer</th><th>Total</th><th>Payment</th><th>Email</th><th>Actions</th></tr></thead>
        <tbody>
          ${invoices
            .map(
              (inv) => `
            <tr>
              <td><strong>${escapeHtml(inv.invoiceNumber)}</strong></td>
              <td>${escapeHtml(inv.snapshot?.orderNumber || "-")}</td>
              <td>${escapeHtml(inv.snapshot?.customerDetails?.name || "-")}<br><small>${escapeHtml(inv.snapshot?.customerDetails?.email || "")}</small></td>
              <td>₹${inv.snapshot?.pricing?.grandTotal || 0}</td>
              <td>${escapeHtml(inv.paymentStatus)}</td>
              <td>${escapeHtml(inv.emailStatus)}</td>
              <td style="display:flex;gap:0.35rem;">
                <button type="button" class="btn btn-primary btn-sm js-adm-pdf" data-id="${inv._id}" data-num="${escapeHtml(inv.invoiceNumber)}">PDF</button>
                <button type="button" class="btn btn-accent btn-sm js-adm-resend" data-id="${inv._id}">Resend</button>
              </td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;

  el.querySelectorAll(".js-adm-pdf").forEach((b) => {
    b.onclick = async () => {
      const token = localStorage.getItem(CONFIG.TOKEN_KEY);
      const r = await fetch(`${CONFIG.API_BASE}/invoices/${b.dataset.id}/download`, {
        credentials: "include",
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (!r.ok) return showToast("Unable to download PDF", "error");
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${b.dataset.num}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    };
  });

  el.querySelectorAll(".js-adm-resend").forEach((b) => {
    b.onclick = async () => {
      try {
        await api.post(`/admin/invoices/${b.dataset.id}/resend`, {});
        showToast("Invoice email resent");
        loadInvoices(el);
      } catch (err) {
        showToast(err.message, "error");
      }
    };
  });
}

async function loadEmailLogs(el) {
  const res = await api.get("/admin/email-logs");
  const logs = res.data.logs || [];
  el.innerHTML = `
    <div class="panel table-wrap">
      <table>
        <thead><tr><th>Type</th><th>Recipient</th><th>Subject</th><th>Status</th><th>Attempts</th><th>Error</th><th>Action</th></tr></thead>
        <tbody>
          ${logs
            .map(
              (l) => `
            <tr>
              <td>${escapeHtml(l.type)}</td>
              <td>${escapeHtml(l.recipient)}</td>
              <td>${escapeHtml(l.subject)}</td>
              <td>${escapeHtml(l.status)}</td>
              <td>${l.attempts}</td>
              <td style="color:#B83227;">${escapeHtml(l.errorMessage || "-")}</td>
              <td>${
                l.status === "failed" && l.type === "invoice_email"
                  ? `<button type="button" class="btn btn-accent btn-sm js-retry-email" data-id="${l._id}">Retry</button>`
                  : "-"
              }</td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;

  el.querySelectorAll(".js-retry-email").forEach((b) => {
    b.onclick = async () => {
      try {
        await api.post(`/admin/email-logs/${b.dataset.id}/retry`, {});
        showToast("Retry processed");
        loadEmailLogs(el);
      } catch (err) {
        showToast(err.message, "error");
      }
    };
  });
}

async function loadStaff(el) {
  const [repRes, staffRes] = await Promise.all([
    api.get("/admin/reports").catch(() => ({ data: { staffActivities: [] } })),
    api.get("/admin/staff").catch(() => ({ data: { staff: [] } }))
  ]);
  const staff = staffRes.data.staff || [];
  const logs = repRes.data.staffActivities || [];
  el.innerHTML = `
    <div class="grid-2">
      <div class="panel">
        <h3>Staff Accounts</h3>
        <form id="st-form" style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;margin:0.75rem 0;">
          <input type="text" name="name" required placeholder="Name" class="input" />
          <input type="email" name="email" required placeholder="Email" class="input" />
          <input type="password" name="password" required minlength="8" placeholder="Password" class="input" />
          <select name="role" class="select">
            <option value="staff">Staff</option>
            <option value="order_manager">Order Manager</option>
            <option value="content_manager">Content Manager</option>
            <option value="marketing_manager">Marketing Manager</option>
            <option value="manager">Manager</option>
            <option value="viewer">Viewer (Read-Only)</option>
            <option value="admin">Admin</option>
          </select>
          <button type="submit" class="btn btn-accent" style="grid-column:1/-1;">Create Staff</button>
        </form>
        <table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th></tr></thead>
        <tbody>${staff.map((s) => `<tr><td>${escapeHtml(s.name)}</td><td>${escapeHtml(s.email)}</td><td>${escapeHtml(s.role)}</td><td>${s.isActive ? "Active" : "Inactive"}</td></tr>`).join("")}</tbody></table>
      </div>
      <div class="panel">
        <h3>Recent Staff Activity</h3>
        <table><thead><tr><th>Staff</th><th>Action</th><th>Resource</th><th>Details</th></tr></thead>
        <tbody>${logs.map((a) => `<tr><td>${escapeHtml(a.staffUser?.name || "-")}</td><td>${escapeHtml(a.action)}</td><td>${escapeHtml(a.resourceType)}</td><td>${escapeHtml(a.details)}</td></tr>`).join("")}</tbody></table>
      </div>
    </div>
  `;
  document.getElementById("st-form").onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post("/admin/staff", {
        name: e.target.name.value,
        email: e.target.email.value,
        password: e.target.password.value,
        role: e.target.role.value
      });
      showToast("Staff member created");
      loadStaff(el);
    } catch (err) {
      showToast(err.message, "error");
    }
  };
}

async function loadMediaLibrary(el) {
  let query = "";
  let folder = "all";

  async function renderMedia() {
    const res = await api.get(`/admin/cms/media?q=${encodeURIComponent(query)}&folder=${encodeURIComponent(folder)}`);
    const assets = res.data.assets || [];

    el.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:1.1rem;">
        <form id="med-upload-form" class="panel" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:0.6rem;">
          <input type="text" name="title" placeholder="Asset Title" class="input" />
          <input type="text" name="altText" placeholder="Alt Text" class="input" />
          <select name="folder" class="select">
            <option value="general">general</option>
            <option value="products">products</option>
            <option value="gallery">gallery</option>
            <option value="seo">seo</option>
            <option value="branding">branding</option>
          </select>
          <input type="file" name="files" accept="image/*" multiple class="input" />
          <input type="text" name="url" placeholder="Or Image URL" class="input" />
          <button type="submit" class="btn btn-accent">Upload Media</button>
        </form>

        <div class="panel" style="display:flex;gap:0.6rem;flex-wrap:wrap;align-items:center;">
          <input type="search" id="med-search" value="${escapeHtml(query)}" placeholder="Search title, filename, alt..." class="input" style="max-width:260px;" />
          <select id="med-folder" class="select" style="max-width:170px;">
            ${["all", "general", "products", "gallery", "seo", "branding"].map((f) => `<option value="${f}" ${f === folder ? "selected" : ""}>Folder: ${f}</option>`).join("")}
          </select>
          <button type="button" id="med-filter-btn" class="btn btn-outline btn-sm">Filter</button>
        </div>

        <div style="display:grid;gap:1rem;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));">
          ${assets
            .map(
              (a) => `<div class="panel" style="display:flex;flex-direction:column;gap:0.5rem;padding:0.75rem;">
                <img src="${escapeHtml(resolveImageUrl(a.url, 400))}" alt="${escapeHtml(a.altText || a.title)}" style="width:100%;height:140px;object-fit:cover;border-radius:6px;" />
                <strong style="font-size:0.9rem;">${escapeHtml(a.title)}</strong>
                <span style="font-size:0.76rem;color:var(--stone);">${escapeHtml(a.folder)} · ${a.bytes ? `${Math.round(a.bytes / 1024)} KB` : "URL"}</span>
                <div style="display:flex;gap:0.35rem;flex-wrap:wrap;margin-top:auto;">
                  <button type="button" class="btn btn-outline btn-sm js-med-copy" data-url="${escapeHtml(a.url)}">Copy URL</button>
                  <button type="button" class="btn btn-outline btn-sm js-med-edit" data-id="${a._id}">Edit</button>
                  <button type="button" class="btn btn-danger btn-sm js-med-del" data-id="${a._id}">Del</button>
                </div>
              </div>`
            )
            .join("") || `<div class="panel" style="grid-column:1/-1;">No media assets found.</div>`}
        </div>
      </div>
    `;

    document.getElementById("med-upload-form").onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target;
      const fd = new FormData();
      if (f.title.value) fd.append("title", f.title.value);
      if (f.altText.value) fd.append("altText", f.altText.value);
      fd.append("folder", f.folder.value);
      if (f.url.value) fd.append("url", f.url.value);
      for (const file of f.files.files) fd.append("files", file);
      try {
        await api.post("/admin/cms/media", fd);
        showToast("Media uploaded");
        renderMedia();
      } catch (err) {
        showToast(err.message, "error");
      }
    };

    document.getElementById("med-filter-btn").onclick = () => {
      query = document.getElementById("med-search").value;
      folder = document.getElementById("med-folder").value;
      renderMedia();
    };

    el.querySelectorAll(".js-med-copy").forEach((b) => {
      b.onclick = async () => {
        await navigator.clipboard?.writeText(b.dataset.url);
        showToast("URL copied to clipboard");
      };
    });

    el.querySelectorAll(".js-med-edit").forEach((b) => {
      b.onclick = () => {
        const a = assets.find((x) => x._id === b.dataset.id);
        if (!a) return;
        openAdminModal(`
          <h3 style="margin-bottom:0.75rem;">Edit Media Asset</h3>
          <form id="med-edit-form" style="display:flex;flex-direction:column;gap:0.65rem;">
            <label>Title <input type="text" name="title" required value="${escapeHtml(a.title)}" class="input" /></label>
            <label>Alt Text <input type="text" name="altText" value="${escapeHtml(a.altText || "")}" class="input" /></label>
            <label>Caption <input type="text" name="caption" value="${escapeHtml(a.caption || "")}" class="input" /></label>
            <label>Replace File <input type="file" name="file" accept="image/*" class="input" /></label>
            <div style="display:flex;gap:0.5rem;">
              <button type="submit" class="btn btn-primary">Save</button>
              <button type="button" id="med-cancel" class="btn btn-outline">Cancel</button>
            </div>
          </form>
        `);
        document.getElementById("med-cancel").onclick = closeAdminModal;
        document.getElementById("med-edit-form").onsubmit = async (e) => {
          e.preventDefault();
          const f = e.target;
          const fd = new FormData();
          fd.append("title", f.title.value);
          fd.append("altText", f.altText.value);
          fd.append("caption", f.caption.value);
          if (f.file.files[0]) fd.append("file", f.file.files[0]);
          await api.put(`/admin/cms/media/${a._id}`, fd);
          closeAdminModal();
          showToast("Media asset updated");
          renderMedia();
        };
      };
    });

    el.querySelectorAll(".js-med-del").forEach((b) => {
      b.onclick = async () => {
        try {
          await api.delete(`/admin/cms/media/${b.dataset.id}`);
          showToast("Media asset deleted");
          renderMedia();
        } catch (err) {
          if (err.status === 409 && confirm(`${err.message}\n\nDelete anyway?`)) {
            await api.delete(`/admin/cms/media/${b.dataset.id}?force=true`);
            showToast("Media asset force-deleted");
            renderMedia();
          } else if (err.status !== 409) {
            showToast(err.message, "error");
          }
        }
      };
    });
  }

  await renderMedia();
}

async function loadPageBuilder(el) {
  const res = await api.get("/admin/cms/pages");
  const pages = res.data.pages || [];

  el.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:1.1rem;">
      <form id="pb-create-form" class="panel" style="display:flex;gap:0.6rem;flex-wrap:wrap;">
        <input type="text" name="title" required placeholder="Page Title (e.g. Catering)" class="input" style="max-width:240px;" />
        <input type="text" name="slug" required placeholder="slug (e.g. catering)" class="input" style="max-width:200px;" />
        <button type="submit" class="btn btn-accent">Create Page</button>
      </form>

      <div class="panel table-wrap">
        <table>
          <thead><tr><th>Title</th><th>Public URL</th><th>Sections</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            ${pages
              .map(
                (p) => `<tr>
                  <td><strong>${escapeHtml(p.title)}</strong></td>
                  <td><a href="/p/${escapeHtml(p.slug)}" target="_blank" rel="noopener noreferrer">/p/${escapeHtml(p.slug)} ↗</a></td>
                  <td>${(p.sections || []).length}</td>
                  <td><span class="badge">${escapeHtml(p.status)}</span></td>
                  <td style="display:flex;gap:0.35rem;">
                    <button type="button" class="btn btn-primary btn-sm js-pb-edit" data-slug="${escapeHtml(p.slug)}">Build</button>
                    <button type="button" class="btn btn-danger btn-sm js-pb-del" data-slug="${escapeHtml(p.slug)}">Delete</button>
                  </td>
                </tr>`
              )
              .join("") || `<tr><td colspan="5">No custom pages yet. Create one above.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById("pb-create-form").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    try {
      await api.post("/admin/cms/pages", {
        title: f.title.value,
        slug: f.slug.value.toLowerCase().trim(),
        status: "draft",
        sections: [
          { type: "rich_text", heading: f.title.value, bodyHtml: "<p>Write your page content here.</p>", displayOrder: 1 }
        ]
      });
      showToast("Page created");
      loadPageBuilder(el);
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  el.querySelectorAll(".js-pb-edit").forEach((b) => {
    b.onclick = () => {
      const p = pages.find((x) => x.slug === b.dataset.slug);
      if (!p) return;
      openAdminModal(`
        <h3 style="margin-bottom:0.75rem;">Page Builder: /p/${escapeHtml(p.slug)}</h3>
        <form id="pb-edit-form" style="display:flex;flex-direction:column;gap:0.65rem;">
          <label>Page Title <input type="text" name="title" required value="${escapeHtml(p.title)}" class="input" /></label>
          <label>Description <input type="text" name="description" value="${escapeHtml(p.description || "")}" class="input" /></label>
          <label>Status
            <select name="status" class="select">
              <option value="draft" ${p.status === "draft" ? "selected" : ""}>Draft</option>
              <option value="published" ${p.status === "published" ? "selected" : ""}>Published</option>
              <option value="archived" ${p.status === "archived" ? "selected" : ""}>Archived</option>
            </select>
          </label>
          <label>Sections JSON (types: hero, rich_text, image_text, full_image, gallery, card_grid, stats, timeline, testimonials, cta, faq, contact_block, link_section)
            <textarea name="sectionsJson" rows="10" class="input">${escapeHtml(JSON.stringify(p.sections || [], null, 2))}</textarea>
          </label>
          <div style="display:flex;gap:0.5rem;">
            <button type="submit" class="btn btn-primary">Save Page</button>
            <button type="button" id="pb-cancel" class="btn btn-outline">Cancel</button>
          </div>
        </form>
      `);
      document.getElementById("pb-cancel").onclick = closeAdminModal;
      document.getElementById("pb-edit-form").onsubmit = async (e) => {
        e.preventDefault();
        const f = e.target;
        try {
          const sections = JSON.parse(f.sectionsJson.value || "[]");
          await api.put(`/admin/cms/pages/${encodeURIComponent(p.slug)}`, {
            title: f.title.value,
            description: f.description.value,
            status: f.status.value,
            sections
          });
          closeAdminModal();
          showToast("Page saved");
          loadPageBuilder(el);
        } catch (err) {
          showToast(err.message, "error");
        }
      };
    };
  });

  el.querySelectorAll(".js-pb-del").forEach((b) => {
    b.onclick = async () => {
      if (!confirm(`Delete page /p/${b.dataset.slug}?`)) return;
      await api.delete(`/admin/cms/pages/${encodeURIComponent(b.dataset.slug)}`);
      showToast("Page deleted");
      loadPageBuilder(el);
    };
  });
}

async function loadSeoManager(el) {
  const res = await api.get("/admin/cms/seo");
  const { seoEntries = [], redirects = [], favicons = {}, defaultOgImage = "" } = res.data;
  let activeKey = seoEntries[0] ? `${seoEntries[0].scope}:${seoEntries[0].slug}` : "global:global";

  function renderSeoEditor() {
    const [scope, slug] = activeKey.split(":");
    const current = seoEntries.find((e) => e.scope === scope && e.slug === slug) || { scope, slug };

    el.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:1.25rem;">
        <div class="panel" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.75rem;">
          <div style="display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;">
            <label><strong>Select Target:</strong>
              <select id="seo-target-select" class="select" style="min-width:220px;">
                ${seoEntries.map((e) => `<option value="${e.scope}:${e.slug}" ${`${e.scope}:${e.slug}` === activeKey ? "selected" : ""}>${e.scope.toUpperCase()} — /${e.slug === "home" || e.slug === "global" ? "" : e.slug}</option>`).join("")}
              </select>
            </label>
          </div>
          <div style="display:flex;gap:0.5rem;">
            <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">View Sitemap.xml ↗</a>
            <a href="/robots.txt" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">View Robots.txt ↗</a>
          </div>
        </div>

        <div class="grid-2">
          <form id="seo-entry-form" class="panel" style="display:flex;flex-direction:column;gap:0.7rem;">
            <h3>SEO Configuration (${escapeHtml(scope)}:${escapeHtml(slug)})</h3>
            <label>SEO Title <span id="seo-title-count" style="font-size:0.78rem;color:var(--stone);"></span>
              <input type="text" name="seoTitle" value="${escapeHtml(current.seoTitle || "")}" class="input" />
            </label>
            <label>Meta Description <span id="seo-desc-count" style="font-size:0.78rem;color:var(--stone);"></span>
              <textarea name="metaDescription" rows="2" class="input">${escapeHtml(current.metaDescription || "")}</textarea>
            </label>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;">
              <label>Focus Keyword <input type="text" name="focusKeyword" value="${escapeHtml(current.focusKeyword || "")}" class="input" /></label>
              <label>Canonical URL <input type="text" name="canonicalUrl" value="${escapeHtml(current.canonicalUrl || "")}" class="input" /></label>
              <label>OG Title <input type="text" name="ogTitle" value="${escapeHtml(current.ogTitle || "")}" class="input" /></label>
              <label>OG Image URL (1200×630) <input type="text" name="ogImage" value="${escapeHtml(current.ogImage || "")}" class="input" /></label>
              <label>OG Image Alt <input type="text" name="ogImageAlt" value="${escapeHtml(current.ogImageAlt || "")}" class="input" /></label>
              <label>Twitter Image URL <input type="text" name="twitterImage" value="${escapeHtml(current.twitterImage || "")}" class="input" /></label>
            </div>
            ${
              scope === "global"
                ? `<label>Canonical Base URL <input type="url" name="canonicalBaseUrl" value="${escapeHtml(current.canonicalBaseUrl || "https://shayam-cafe.vercel.app")}" class="input" /></label>
                   <label>robots.txt Override <textarea name="robotsTxt" rows="3" class="input" placeholder="Leave blank for secure default">${escapeHtml(current.robotsTxt || "")}</textarea></label>`
                : `<div style="display:flex;gap:1rem;">
                    <label style="display:flex;align-items:center;gap:0.35rem;"><input type="checkbox" name="noIndex" ${current.noIndex ? "checked" : ""} /> noindex</label>
                    <label style="display:flex;align-items:center;gap:0.35rem;"><input type="checkbox" name="noFollow" ${current.noFollow ? "checked" : ""} /> nofollow</label>
                   </div>`
            }
            <button type="submit" class="btn btn-primary" style="width:fit-content;">Save SEO Settings</button>
          </form>

          <div class="panel" style="display:flex;flex-direction:column;gap:0.9rem;">
            <h3>Live Search &amp; Social Previews</h3>
            <div style="border:1px solid #ddd;padding:0.85rem;border-radius:8px;background:#fff;">
              <div style="font-size:0.75rem;color:var(--stone);margin-bottom:0.25rem;">Google Search Snippet</div>
              <div id="prev-g-title" style="color:#1a0dab;font-size:1.05rem;font-weight:500;"></div>
              <div id="prev-g-url" style="color:#006621;font-size:0.8rem;"></div>
              <div id="prev-g-desc" style="color:#4d5156;font-size:0.85rem;margin-top:0.2rem;"></div>
            </div>
            <div style="border:1px solid #ddd;padding:0.85rem;border-radius:8px;background:#f7f7f7;">
              <div style="font-size:0.75rem;color:var(--stone);margin-bottom:0.35rem;">Facebook / WhatsApp / X Card</div>
              <img id="prev-og-img" src="${escapeHtml(current.ogImage || defaultOgImage || "/images/cafe.jpg")}" alt="OG Preview" style="width:100%;max-height:150px;object-fit:cover;border-radius:4px;margin-bottom:0.45rem;" />
              <div id="prev-og-title" style="font-weight:700;font-size:0.94rem;"></div>
              <div id="prev-og-desc" style="font-size:0.82rem;color:#555;"></div>
            </div>
          </div>
        </div>

        <form id="favicon-form" class="panel" style="display:flex;flex-direction:column;gap:0.75rem;">
          <h3>Favicons &amp; Default OG Image</h3>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:0.65rem;">
            <label>Default OG Image (1200×630) <input type="text" name="defaultOgImage" value="${escapeHtml(defaultOgImage)}" class="input" /></label>
            <label>Favicon ICO <input type="text" name="icoUrl" value="${escapeHtml(favicons.icoUrl || "")}" class="input" /></label>
            <label>PNG Favicon (32×32) <input type="text" name="png32Url" value="${escapeHtml(favicons.png32Url || "")}" class="input" /></label>
            <label>SVG Favicon <input type="text" name="svgUrl" value="${escapeHtml(favicons.svgUrl || "")}" class="input" /></label>
            <label>Apple Touch Icon (180×180) <input type="text" name="appleTouchUrl" value="${escapeHtml(favicons.appleTouchUrl || "")}" class="input" /></label>
            <label>Web Manifest Icon (512×512) <input type="text" name="android512Url" value="${escapeHtml(favicons.android512Url || "")}" class="input" /></label>
          </div>
          <button type="submit" class="btn btn-primary" style="width:fit-content;">Save Favicons &amp; Default OG</button>
        </form>

        <div class="panel">
          <h3>URL Redirects (301 / 302)</h3>
          <form id="redir-form" style="display:flex;gap:0.5rem;flex-wrap:wrap;margin:0.7rem 0;">
            <input type="text" name="fromPath" required placeholder="/old-page" class="input" style="max-width:200px;" />
            <input type="text" name="toPath" required placeholder="/new-page" class="input" style="max-width:220px;" />
            <select name="statusCode" class="select" style="max-width:110px;"><option value="301">301</option><option value="302">302</option></select>
            <button type="submit" class="btn btn-accent">Add Redirect</button>
          </form>
          <table>
            <thead><tr><th>From</th><th>To</th><th>Code</th><th>Action</th></tr></thead>
            <tbody>${redirects.map((r) => `<tr><td>${escapeHtml(r.fromPath)}</td><td>${escapeHtml(r.toPath)}</td><td>${r.statusCode}</td><td><button type="button" class="btn btn-danger btn-sm js-del-redir" data-id="${r._id}">Delete</button></td></tr>`).join("")}</tbody>
          </table>
        </div>
      </div>
    `;

    const form = document.getElementById("seo-entry-form");
    const updatePreview = () => {
      const t = form.seoTitle.value || "SHAYAM CAFE";
      const d = form.metaDescription.value || "";
      document.getElementById("seo-title-count").textContent = `(${t.length}/60 chars${t.length > 60 ? " — too long" : ""})`;
      document.getElementById("seo-desc-count").textContent = `(${d.length}/160 chars${d.length > 160 ? " — too long" : ""})`;
      document.getElementById("prev-g-title").textContent = t;
      document.getElementById("prev-g-url").textContent = form.canonicalUrl.value || `https://shayam-cafe.vercel.app/${slug === "home" || slug === "global" ? "" : slug}`;
      document.getElementById("prev-g-desc").textContent = d;
      document.getElementById("prev-og-title").textContent = form.ogTitle.value || t;
      document.getElementById("prev-og-desc").textContent = d;
      if (form.ogImage.value) document.getElementById("prev-og-img").src = form.ogImage.value;
    };
    form.addEventListener("input", updatePreview);
    updatePreview();

    document.getElementById("seo-target-select").onchange = (e) => {
      activeKey = e.target.value;
      renderSeoEditor();
    };

    form.onsubmit = async (e) => {
      e.preventDefault();
      try {
        await api.put(`/admin/cms/seo/${scope}/${encodeURIComponent(slug)}`, {
          seoTitle: form.seoTitle.value,
          metaDescription: form.metaDescription.value,
          focusKeyword: form.focusKeyword.value,
          canonicalUrl: form.canonicalUrl.value,
          ogTitle: form.ogTitle.value,
          ogImage: form.ogImage.value,
          ogImageAlt: form.ogImageAlt.value,
          twitterImage: form.twitterImage.value,
          canonicalBaseUrl: form.canonicalBaseUrl ? form.canonicalBaseUrl.value : undefined,
          robotsTxt: form.robotsTxt ? form.robotsTxt.value : undefined,
          noIndex: form.noIndex ? form.noIndex.checked : false,
          noFollow: form.noFollow ? form.noFollow.checked : false
        });
        showToast("SEO settings updated");
        loadSeoManager(el);
      } catch (err) {
        showToast(err.message, "error");
      }
    };

    document.getElementById("favicon-form").onsubmit = async (e) => {
      e.preventDefault();
      const ff = e.target;
      try {
        await api.put("/admin/cms/site-settings", {
          defaultOgImage: ff.defaultOgImage.value,
          favicons: {
            icoUrl: ff.icoUrl.value,
            png32Url: ff.png32Url.value,
            svgUrl: ff.svgUrl.value,
            appleTouchUrl: ff.appleTouchUrl.value,
            android512Url: ff.android512Url.value
          }
        });
        showToast("Favicons & default OG image saved");
      } catch (err) {
        showToast(err.message, "error");
      }
    };

    document.getElementById("redir-form").onsubmit = async (e) => {
      e.preventDefault();
      const rf = e.target;
      try {
        await api.post("/admin/cms/redirects", {
          fromPath: rf.fromPath.value,
          toPath: rf.toPath.value,
          statusCode: Number(rf.statusCode.value)
        });
        showToast("Redirect added");
        loadSeoManager(el);
      } catch (err) {
        showToast(err.message, "error");
      }
    };

    el.querySelectorAll(".js-del-redir").forEach((b) => {
      b.onclick = async () => {
        await api.delete(`/admin/cms/redirects/${b.dataset.id}`);
        showToast("Redirect deleted");
        loadSeoManager(el);
      };
    });
  }

  renderSeoEditor();
}

async function loadLegalCms(el) {
  const res = await api.get("/admin/cms/legal");
  const pages = res.data.pages || [];

  el.innerHTML = `
    <div class="panel table-wrap">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.85rem;flex-wrap:wrap;gap:0.5rem;">
        <div>
          <h3>Legal &amp; Policy Pages</h3>
          <p style="font-size:0.85rem;color:var(--stone);">Edit policies safely with version history and publish confirmation.</p>
        </div>
      </div>
      <table>
        <thead><tr><th>Page</th><th>Slug</th><th>Version</th><th>Status</th><th>Last Updated</th><th>Actions</th></tr></thead>
        <tbody>
          ${pages
            .map(
              (p) => `<tr>
                <td><strong>${escapeHtml(p.title)}</strong></td>
                <td><a href="/${escapeHtml(p.slug)}" target="_blank" rel="noopener noreferrer">/${escapeHtml(p.slug)} ↗</a></td>
                <td>v${p.version || 1}</td>
                <td><span class="badge">${escapeHtml(p.status)}</span></td>
                <td>${p.lastUpdatedAt ? new Date(p.lastUpdatedAt).toLocaleDateString() : "-"}</td>
                <td style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                  <button type="button" class="btn btn-primary btn-sm js-leg-edit" data-slug="${escapeHtml(p.slug)}">Edit</button>
                  <button type="button" class="btn btn-outline btn-sm js-leg-rev" data-slug="${escapeHtml(p.slug)}">History</button>
                </td>
              </tr>`
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;

  el.querySelectorAll(".js-leg-edit").forEach((btn) => {
    btn.onclick = () => {
      const p = pages.find((x) => x.slug === btn.dataset.slug);
      if (!p) return;
      const effVal = p.effectiveDate ? new Date(p.effectiveDate).toISOString().slice(0, 10) : "";
      openAdminModal(`
        <h3 style="margin-bottom:0.75rem;">Edit ${escapeHtml(p.title)} (v${p.version || 1})</h3>
        <form id="leg-edit-form" style="display:flex;flex-direction:column;gap:0.65rem;">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;">
            <label>Title <input type="text" name="title" required value="${escapeHtml(p.title)}" class="input" /></label>
            <label>Effective Date <input type="date" name="effectiveDate" value="${effVal}" class="input" /></label>
          </div>
          <label>Short Description <input type="text" name="shortDescription" value="${escapeHtml(p.shortDescription || "")}" class="input" /></label>
          <div>
            <div style="display:flex;gap:0.35rem;flex-wrap:wrap;margin-bottom:0.4rem;">
              <button type="button" class="btn btn-outline btn-sm js-rte" data-cmd="bold"><b>B</b></button>
              <button type="button" class="btn btn-outline btn-sm js-rte" data-cmd="italic"><i>I</i></button>
              <button type="button" class="btn btn-outline btn-sm js-rte" data-cmd="formatBlock" data-val="h2">H2</button>
              <button type="button" class="btn btn-outline btn-sm js-rte" data-cmd="formatBlock" data-val="p">P</button>
              <button type="button" class="btn btn-outline btn-sm js-rte" data-cmd="insertUnorderedList">• List</button>
              <button type="button" class="btn btn-outline btn-sm js-rte-link">Link</button>
            </div>
            <div id="leg-rte" contenteditable="true" style="min-height:190px;max-height:280px;overflow-y:auto;border:1px solid #ccc;padding:0.75rem;background:#fff;border-radius:6px;">${p.contentHtml || ""}</div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;">
            <label>Status
              <select name="status" class="select">
                <option value="draft" ${p.status === "draft" ? "selected" : ""}>Draft</option>
                <option value="published" ${p.status === "published" ? "selected" : ""}>Published</option>
                <option value="archived" ${p.status === "archived" ? "selected" : ""}>Archived</option>
              </select>
            </label>
            <label>Change Note <input type="text" name="changeNote" placeholder="e.g. Updated refund window" class="input" /></label>
            <label>SEO Title <input type="text" name="seoTitle" value="${escapeHtml(p.seo?.seoTitle || "")}" class="input" /></label>
            <label>SEO Description <input type="text" name="metaDescription" value="${escapeHtml(p.seo?.metaDescription || "")}" class="input" /></label>
          </div>
          <div style="display:flex;gap:0.5rem;margin-top:0.5rem;">
            <button type="submit" class="btn btn-primary">Save Policy</button>
            <button type="button" id="leg-cancel" class="btn btn-outline">Cancel</button>
          </div>
        </form>
      `);

      const rte = document.getElementById("leg-rte");
      document.querySelectorAll(".js-rte").forEach((tbtn) => {
        tbtn.onclick = () => {
          rte.focus();
          document.execCommand(tbtn.dataset.cmd, false, tbtn.dataset.val || null);
        };
      });
      document.querySelector(".js-rte-link").onclick = () => {
        const url = prompt("Enter URL (https:// or /path):");
        if (url) {
          rte.focus();
          document.execCommand("createLink", false, url);
        }
      };
      document.getElementById("leg-cancel").onclick = closeAdminModal;
      document.getElementById("leg-edit-form").onsubmit = async (e) => {
        e.preventDefault();
        const f = e.target;
        if (f.status.value === "published" && !confirm("Publish this policy change to the live website?")) {
          return;
        }
        try {
          await api.put(`/admin/cms/legal/${encodeURIComponent(p.slug)}`, {
            title: f.title.value,
            shortDescription: f.shortDescription.value,
            effectiveDate: f.effectiveDate.value || undefined,
            contentHtml: rte.innerHTML,
            status: f.status.value,
            changeNote: f.changeNote.value,
            seo: {
              seoTitle: f.seoTitle.value,
              metaDescription: f.metaDescription.value
            }
          });
          closeAdminModal();
          showToast("Legal page saved");
          loadLegalCms(el);
        } catch (err) {
          showToast(err.message, "error");
        }
      };
    };
  });

  el.querySelectorAll(".js-leg-rev").forEach((btn) => {
    btn.onclick = async () => {
      const revRes = await api.get(`/admin/cms/legal/${encodeURIComponent(btn.dataset.slug)}/revisions`);
      const revs = revRes.data.revisions || [];
      openAdminModal(`
        <h3 style="margin-bottom:0.75rem;">Version History: /${escapeHtml(btn.dataset.slug)}</h3>
        ${
          revs.length
            ? `<table><thead><tr><th>Ver</th><th>Note</th><th>By</th><th>Date</th><th>Action</th></tr></thead>
              <tbody>${revs
                .map(
                  (r) => `<tr>
                    <td>v${r.version}</td>
                    <td>${escapeHtml(r.changeNote || "-")}</td>
                    <td>${escapeHtml(r.changedBy?.name || "-")}</td>
                    <td>${new Date(r.createdAt).toLocaleString()}</td>
                    <td><button type="button" class="btn btn-outline btn-sm js-leg-restore" data-slug="${escapeHtml(btn.dataset.slug)}" data-rev="${r._id}">Restore</button></td>
                  </tr>`
                )
                .join("")}</tbody></table>`
            : `<p style="color:var(--stone);">No previous revisions recorded yet.</p>`
        }
        <div style="margin-top:0.85rem;"><button type="button" id="rev-close" class="btn btn-primary btn-sm">Close</button></div>
      `);
      document.getElementById("rev-close").onclick = closeAdminModal;
      document.querySelectorAll(".js-leg-restore").forEach((rbtn) => {
        rbtn.onclick = async () => {
          if (!confirm("Restore this previous version?")) return;
          await api.post(`/admin/cms/legal/${encodeURIComponent(rbtn.dataset.slug)}/restore/${rbtn.dataset.rev}`);
          closeAdminModal();
          showToast("Previous version restored");
          loadLegalCms(el);
        };
      });
    };
  });
}

async function loadFooterCms(el) {
  const res = await api.get("/admin/cms/footer");
  const { footer = {}, socialLinks = [], externalPlatforms = [] } = res.data;

  el.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:1.25rem;">
      <form id="footer-cms-form" class="panel" style="display:flex;flex-direction:column;gap:0.8rem;max-width:860px;">
        <h3>Footer Content &amp; Newsletter</h3>
        <label>Brand Description <textarea name="brandDescription" rows="2" class="input">${escapeHtml(footer.brandDescription || "")}</textarea></label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;">
          <label>Tagline <input type="text" name="tagline" value="${escapeHtml(footer.tagline || "")}" class="input" /></label>
          <label>Location Label <input type="text" name="locationLabel" value="${escapeHtml(footer.locationLabel || "")}" class="input" /></label>
          <label>Copyright Text <input type="text" name="copyrightText" value="${escapeHtml(footer.copyrightText || "")}" class="input" /></label>
          <label style="display:flex;align-items:center;gap:0.45rem;margin-top:1.4rem;"><input type="checkbox" name="nlEnabled" ${footer.newsletter?.enabled !== false ? "checked" : ""} /> Enable Newsletter</label>
          <label>Newsletter Heading <input type="text" name="nlHeading" value="${escapeHtml(footer.newsletter?.heading || "")}" class="input" /></label>
          <label>Newsletter Description <input type="text" name="nlDesc" value="${escapeHtml(footer.newsletter?.description || "")}" class="input" /></label>
        </div>
        <label>Quick Links (JSON) <textarea name="quickLinksJson" rows="3" class="input">${escapeHtml(JSON.stringify(footer.quickLinks || [], null, 2))}</textarea></label>
        <label>Support / Legal Links (JSON) <textarea name="supportLinksJson" rows="3" class="input">${escapeHtml(JSON.stringify(footer.supportLinks || [], null, 2))}</textarea></label>
        <button type="submit" class="btn btn-primary" style="width:fit-content;">Save Footer Settings</button>
      </form>

      <div class="panel">
        <h3>Social Media Links</h3>
        <form id="social-add-form" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:0.5rem;margin:0.75rem 0;">
          <select name="platform" class="select">
            <option value="instagram">Instagram</option>
            <option value="facebook">Facebook</option>
            <option value="youtube">YouTube</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="twitter">X / Twitter</option>
            <option value="linkedin">LinkedIn</option>
            <option value="pinterest">Pinterest</option>
            <option value="custom">Custom</option>
          </select>
          <input type="text" name="label" required placeholder="Accessible Label" class="input" />
          <input type="url" name="url" required placeholder="https://..." class="input" />
          <input type="number" name="displayOrder" value="1" class="input" style="max-width:90px;" />
          <button type="submit" class="btn btn-accent">Add Social Link</button>
        </form>
        <table>
          <thead><tr><th>Platform</th><th>Label</th><th>URL</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            ${socialLinks
              .map(
                (s) => `<tr>
                  <td>${escapeHtml(s.platform)}</td>
                  <td>${escapeHtml(s.label)}</td>
                  <td><a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.url)}</a></td>
                  <td><button type="button" class="btn btn-sm ${s.isEnabled ? "btn-primary" : "btn-outline"} js-soc-toggle" data-id="${s._id}" data-enabled="${s.isEnabled}">${s.isEnabled ? "Enabled" : "Disabled"}</button></td>
                  <td><button type="button" class="btn btn-danger btn-sm js-soc-del" data-id="${s._id}">Delete</button></td>
                </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>

      <div class="panel">
        <h3>Order From Other Platforms (Zomato, Swiggy, Blinkit, etc.)</h3>
        <p style="font-size:0.85rem;color:var(--stone);margin-bottom:0.75rem;">Only enabled platforms with a valid URL appear in the storefront footer.</p>
        <form id="plat-add-form" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:0.5rem;margin-bottom:0.85rem;">
          <input type="text" name="name" required placeholder="Platform Name (e.g. Zomato)" class="input" />
          <input type="url" name="url" required placeholder="https://..." class="input" />
          <input type="text" name="description" placeholder="Short description" class="input" />
          <input type="number" name="displayOrder" value="10" class="input" style="max-width:90px;" />
          <button type="submit" class="btn btn-accent">Add Custom Platform</button>
        </form>
        <table>
          <thead><tr><th>Platform</th><th>Destination URL</th><th>Order</th><th>Enabled</th><th>Actions</th></tr></thead>
          <tbody>
            ${externalPlatforms
              .map(
                (p) => `<tr>
                  <td><strong>${escapeHtml(p.name)}</strong></td>
                  <td><input type="url" class="input js-plat-url" data-id="${p._id}" value="${escapeHtml(p.url || "")}" placeholder="https://..." /></td>
                  <td><input type="number" class="input js-plat-order" data-id="${p._id}" value="${p.displayOrder ?? 0}" style="width:70px;" /></td>
                  <td><input type="checkbox" class="js-plat-enabled" data-id="${p._id}" ${p.isEnabled ? "checked" : ""} /></td>
                  <td style="display:flex;gap:0.35rem;">
                    <button type="button" class="btn btn-primary btn-sm js-plat-save" data-id="${p._id}" data-name="${escapeHtml(p.name)}">Save</button>
                    <button type="button" class="btn btn-danger btn-sm js-plat-del" data-id="${p._id}">Delete</button>
                  </td>
                </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById("footer-cms-form").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    try {
      await api.put("/admin/cms/footer", {
        brandDescription: f.brandDescription.value,
        tagline: f.tagline.value,
        locationLabel: f.locationLabel.value,
        copyrightText: f.copyrightText.value,
        newsletter: {
          enabled: f.nlEnabled.checked,
          heading: f.nlHeading.value,
          description: f.nlDesc.value
        },
        quickLinks: JSON.parse(f.quickLinksJson.value || "[]"),
        supportLinks: JSON.parse(f.supportLinksJson.value || "[]")
      });
      showToast("Footer settings saved");
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  document.getElementById("social-add-form").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    try {
      await api.post("/admin/cms/social-links", {
        platform: f.platform.value,
        iconKey: f.platform.value,
        label: f.label.value,
        url: f.url.value,
        displayOrder: Number(f.displayOrder.value) || 0,
        isEnabled: true
      });
      showToast("Social link added");
      loadFooterCms(el);
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  el.querySelectorAll(".js-soc-toggle").forEach((b) => {
    b.onclick = async () => {
      await api.put(`/admin/cms/social-links/${b.dataset.id}`, { isEnabled: b.dataset.enabled !== "true" });
      showToast("Social link updated");
      loadFooterCms(el);
    };
  });

  el.querySelectorAll(".js-soc-del").forEach((b) => {
    b.onclick = async () => {
      await api.delete(`/admin/cms/social-links/${b.dataset.id}`);
      showToast("Social link deleted");
      loadFooterCms(el);
    };
  });

  document.getElementById("plat-add-form").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    try {
      await api.post("/admin/cms/external-platforms", {
        name: f.name.value,
        url: f.url.value,
        description: f.description.value,
        displayOrder: Number(f.displayOrder.value) || 0,
        isEnabled: true
      });
      showToast("External platform added");
      loadFooterCms(el);
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  el.querySelectorAll(".js-plat-save").forEach((b) => {
    b.onclick = async () => {
      const id = b.dataset.id;
      const url = el.querySelector(`.js-plat-url[data-id="${id}"]`).value;
      const displayOrder = Number(el.querySelector(`.js-plat-order[data-id="${id}"]`).value) || 0;
      const isEnabled = el.querySelector(`.js-plat-enabled[data-id="${id}"]`).checked;
      try {
        await api.put(`/admin/cms/external-platforms/${id}`, {
          name: b.dataset.name,
          url,
          displayOrder,
          isEnabled
        });
        showToast(`${b.dataset.name} updated`);
        loadFooterCms(el);
      } catch (err) {
        showToast(err.message, "error");
      }
    };
  });

  el.querySelectorAll(".js-plat-del").forEach((b) => {
    b.onclick = async () => {
      await api.delete(`/admin/cms/external-platforms/${b.dataset.id}`);
      showToast("Platform removed");
      loadFooterCms(el);
    };
  });
}

async function loadAboutCms(el) {
  const res = await api.get("/admin/cms/about");
  const a = res.data.about || {};
  el.innerHTML = `
    <form id="about-cms-form" class="panel" style="display:flex;flex-direction:column;gap:0.9rem;max-width:820px;">
      <h3>Hero &amp; Story</h3>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;">
        <label>Hero Eyebrow <input type="text" name="heroEyebrow" value="${escapeHtml(a.hero?.eyebrow || "")}" class="input" /></label>
        <label>Hero Heading <input type="text" name="heroHeading" value="${escapeHtml(a.hero?.heading || "")}" class="input" /></label>
        <label>Intro Title <input type="text" name="introTitle" value="${escapeHtml(a.introTitle || "")}" class="input" /></label>
        <label>Story Image URL <input type="text" name="storyImage" value="${escapeHtml(a.storyImage || "")}" class="input" /></label>
      </div>
      <label>Story Image Alt Text <input type="text" name="storyImageAlt" value="${escapeHtml(a.storyImageAlt || "")}" class="input" /></label>
      <label>Hero Description <textarea name="heroDescription" rows="2" class="input">${escapeHtml(a.hero?.description || "")}</textarea></label>
      <label>Our Story <textarea name="storyText" rows="3" class="input">${escapeHtml(a.storyText || "")}</textarea></label>
      <label>Philosophy <textarea name="philosophyText" rows="2" class="input">${escapeHtml(a.philosophyText || "")}</textarea></label>

      <h3>Mission, Vision &amp; Experience</h3>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;">
        <label>Mission <textarea name="mission" rows="2" class="input">${escapeHtml(a.mission || "")}</textarea></label>
        <label>Vision <textarea name="vision" rows="2" class="input">${escapeHtml(a.vision || "")}</textarea></label>
        <label>Food Philosophy <textarea name="foodPhilosophy" rows="2" class="input">${escapeHtml(a.foodPhilosophy || "")}</textarea></label>
        <label>Cafe Experience <textarea name="cafeExperience" rows="2" class="input">${escapeHtml(a.cafeExperience || "")}</textarea></label>
      </div>

      <h3>Structured Blocks (JSON Arrays)</h3>
      <label>Timeline <code>[{"year":"2023","title":"...","description":"..."}]</code>
        <textarea name="timelineJson" rows="3" class="input">${escapeHtml(JSON.stringify(a.timeline || [], null, 2))}</textarea>
      </label>
      <label>Team Members <code>[{"name":"...","role":"...","bio":"...","image":"..."}]</code>
        <textarea name="teamJson" rows="3" class="input">${escapeHtml(JSON.stringify(a.team || [], null, 2))}</textarea>
      </label>
      <label>Verified Stats <code>[{"label":"...","value":"...","verified":true,"isEnabled":true}]</code>
        <textarea name="statsJson" rows="2" class="input">${escapeHtml(JSON.stringify(a.stats || [], null, 2))}</textarea>
      </label>

      <h3>Bottom CTA &amp; Publishing</h3>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;">
        <label>CTA Heading <input type="text" name="ctaHeading" value="${escapeHtml(a.cta?.heading || "")}" class="input" /></label>
        <label>Status <select name="status" class="select"><option value="published" ${a.status !== "draft" ? "selected" : ""}>Published</option><option value="draft" ${a.status === "draft" ? "selected" : ""}>Draft</option></select></label>
        <label>Primary CTA Text <input type="text" name="ctaPrimaryText" value="${escapeHtml(a.cta?.primaryText || "")}" class="input" /></label>
        <label>Primary CTA URL <input type="text" name="ctaPrimaryUrl" value="${escapeHtml(a.cta?.primaryUrl || "")}" class="input" /></label>
      </div>
      <button type="submit" class="btn btn-primary" style="width:fit-content;">Save About Page</button>
    </form>
  `;
  document.getElementById("about-cms-form").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    try {
      const timeline = JSON.parse(f.timelineJson.value || "[]");
      const team = JSON.parse(f.teamJson.value || "[]");
      const stats = JSON.parse(f.statsJson.value || "[]");
      await api.put("/admin/cms/about", {
        hero: { eyebrow: f.heroEyebrow.value, heading: f.heroHeading.value, description: f.heroDescription.value },
        introTitle: f.introTitle.value,
        storyImage: f.storyImage.value,
        storyImageAlt: f.storyImageAlt.value,
        storyText: f.storyText.value,
        philosophyText: f.philosophyText.value,
        mission: f.mission.value,
        vision: f.vision.value,
        foodPhilosophy: f.foodPhilosophy.value,
        cafeExperience: f.cafeExperience.value,
        timeline,
        team,
        stats,
        cta: {
          heading: f.ctaHeading.value,
          primaryText: f.ctaPrimaryText.value,
          primaryUrl: f.ctaPrimaryUrl.value
        },
        status: f.status.value
      });
      showToast("About page saved");
    } catch (err) {
      showToast(err.message, "error");
    }
  };
}

async function loadHomepageBuilder(el) {
  const res = await api.get("/admin/cms/homepage");
  const sections = res.data.sections || [];
  el.innerHTML = `
    <div class="panel" style="margin-bottom:1rem;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.75rem;">
      <div>
        <h3>Homepage Sections (${sections.length})</h3>
        <p style="font-size:0.86rem;color:var(--stone);">Enable/disable, reorder, and edit homepage sections without touching code.</p>
      </div>
      <a href="/" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">Preview Storefront ↗</a>
    </div>
    <div class="panel" style="overflow-x:auto;">
      <table>
        <thead><tr><th>Order</th><th>Section</th><th>Heading</th><th>Status</th><th>Visible</th><th>Actions</th></tr></thead>
        <tbody>
          ${sections
            .map(
              (s) => `
            <tr>
              <td><input type="number" class="input js-hp-order" data-key="${escapeHtml(s.sectionKey)}" value="${s.displayOrder}" style="width:70px;" /></td>
              <td><strong>${escapeHtml(s.title || s.sectionKey)}</strong><br/><span style="font-size:0.78rem;color:var(--stone);">${escapeHtml(s.sectionKey)}</span></td>
              <td>${escapeHtml((s.heading || "").slice(0, 60))}</td>
              <td><span class="badge">${escapeHtml(s.status)}</span></td>
              <td><button type="button" class="btn btn-sm ${s.isEnabled ? "btn-primary" : "btn-outline"} js-hp-toggle" data-key="${escapeHtml(s.sectionKey)}" data-enabled="${s.isEnabled}">${s.isEnabled ? "Enabled" : "Disabled"}</button></td>
              <td><button type="button" class="btn btn-sm btn-outline js-hp-edit" data-key="${escapeHtml(s.sectionKey)}">Edit</button></td>
            </tr>`
            )
            .join("")}
        </tbody>
      </table>
      <div style="margin-top:1rem;">
        <button type="button" id="save-hp-order" class="btn btn-primary">Save Section Order</button>
      </div>
    </div>
  `;

  document.getElementById("save-hp-order").onclick = async () => {
    const orders = Array.from(el.querySelectorAll(".js-hp-order")).map((inp) => ({
      sectionKey: inp.dataset.key,
      displayOrder: Number(inp.value) || 0
    }));
    try {
      await api.put("/admin/cms/homepage/reorder", { orders });
      showToast("Homepage section order saved");
      loadHomepageBuilder(el);
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  el.querySelectorAll(".js-hp-toggle").forEach((btn) => {
    btn.onclick = async () => {
      const nextEnabled = btn.dataset.enabled !== "true";
      try {
        await api.put(`/admin/cms/homepage/${encodeURIComponent(btn.dataset.key)}`, { isEnabled: nextEnabled });
        showToast(`Section ${nextEnabled ? "enabled" : "disabled"}`);
        loadHomepageBuilder(el);
      } catch (err) {
        showToast(err.message, "error");
      }
    };
  });

  el.querySelectorAll(".js-hp-edit").forEach((btn) => {
    btn.onclick = () => {
      const s = sections.find((x) => x.sectionKey === btn.dataset.key);
      if (!s) return;
      openAdminModal(`
        <h3 style="margin-bottom:0.75rem;">Edit Section: ${escapeHtml(s.title || s.sectionKey)}</h3>
        <form id="hp-edit-form" style="display:flex;flex-direction:column;gap:0.7rem;">
          <label>Eyebrow <input type="text" name="eyebrow" value="${escapeHtml(s.eyebrow || "")}" class="input" /></label>
          <label>Heading <input type="text" name="heading" value="${escapeHtml(s.heading || "")}" class="input" /></label>
          <label>Subtitle <input type="text" name="subtitle" value="${escapeHtml(s.subtitle || "")}" class="input" /></label>
          <label>Description <textarea name="description" rows="3" class="input">${escapeHtml(s.description || "")}</textarea></label>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;">
            <label>Primary CTA Text <input type="text" name="primaryCtaText" value="${escapeHtml(s.primaryCtaText || "")}" class="input" /></label>
            <label>Primary CTA URL <input type="text" name="primaryCtaUrl" value="${escapeHtml(s.primaryCtaUrl || "")}" class="input" /></label>
            <label>Secondary CTA Text <input type="text" name="secondaryCtaText" value="${escapeHtml(s.secondaryCtaText || "")}" class="input" /></label>
            <label>Secondary CTA URL <input type="text" name="secondaryCtaUrl" value="${escapeHtml(s.secondaryCtaUrl || "")}" class="input" /></label>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;">
            <label>Background Style
              <select name="backgroundStyle" class="select">
                ${["light", "sand", "dark", "accent"].map((bg) => `<option value="${bg}" ${s.backgroundStyle === bg ? "selected" : ""}>${bg}</option>`).join("")}
              </select>
            </label>
            <label>Status
              <select name="status" class="select">
                <option value="published" ${s.status === "published" ? "selected" : ""}>Published</option>
                <option value="draft" ${s.status === "draft" ? "selected" : ""}>Draft</option>
              </select>
            </label>
          </div>
          <div style="display:flex;gap:0.5rem;margin-top:0.5rem;">
            <button type="submit" class="btn btn-primary">Save & Publish</button>
            <button type="button" id="hp-cancel" class="btn btn-outline">Cancel</button>
          </div>
        </form>
      `);
      document.getElementById("hp-cancel").onclick = closeAdminModal;
      document.getElementById("hp-edit-form").onsubmit = async (e) => {
        e.preventDefault();
        const f = e.target;
        try {
          await api.put(`/admin/cms/homepage/${encodeURIComponent(s.sectionKey)}`, {
            eyebrow: f.eyebrow.value,
            heading: f.heading.value,
            subtitle: f.subtitle.value,
            description: f.description.value,
            primaryCtaText: f.primaryCtaText.value,
            primaryCtaUrl: f.primaryCtaUrl.value,
            secondaryCtaText: f.secondaryCtaText.value,
            secondaryCtaUrl: f.secondaryCtaUrl.value,
            backgroundStyle: f.backgroundStyle.value,
            status: f.status.value
          });
          closeAdminModal();
          showToast("Homepage section updated");
          loadHomepageBuilder(el);
        } catch (err) {
          showToast(err.message, "error");
        }
      };
    };
  });
}

async function loadSettings(el) {
  const res = await api.get("/admin/cms/site-settings");
  const s = res.data.settings;
  el.innerHTML = `
    <form id="set-form" class="panel" style="display:flex;flex-direction:column;gap:0.9rem;max-width:780px;">
      <h3>Brand &amp; Announcement</h3>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;">
        <label>Website Name <input type="text" name="cafeName" value="${escapeHtml(s.cafeName || "")}" class="input" /></label>
        <label>Navbar Brand Wordmark <input type="text" name="brandName" value="${escapeHtml(s.brandName || "SHAYAM")}" class="input" /></label>
        <label>Logo URL (Light BG) <input type="text" name="logoUrl" value="${escapeHtml(s.logoUrl || "")}" class="input" /></label>
        <label>Logo URL (Dark BG) <input type="text" name="darkLogoUrl" value="${escapeHtml(s.darkLogoUrl || "")}" class="input" /></label>
      </div>
      <label>Brand Description <textarea name="brandDescription" rows="2" class="input">${escapeHtml(s.brandDescription || "")}</textarea></label>
      <label>Announcement Bar Text <input type="text" name="announcementText" value="${escapeHtml(s.announcementText || "")}" class="input" /></label>
      <label style="display:flex;align-items:center;gap:0.5rem;"><input type="checkbox" name="announcementEnabled" ${s.announcementEnabled !== false ? "checked" : ""} /> Show Announcement Bar</label>

      <h3>Contact &amp; Location</h3>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;">
        <label>Business Email <input type="email" name="businessEmail" value="${escapeHtml(s.contact?.businessEmail || "")}" class="input" /></label>
        <label>Business Phone <input type="text" name="businessPhone" value="${escapeHtml(s.contact?.businessPhone || "")}" class="input" /></label>
        <label>WhatsApp Number <input type="text" name="whatsappNumber" value="${escapeHtml(s.contact?.whatsappNumber || "")}" class="input" /></label>
        <label>Opening Hours <input type="text" name="openingHours" value="${escapeHtml(s.contact?.openingHours || "")}" class="input" /></label>
      </div>
      <label>Business Address <input type="text" name="address" value="${escapeHtml(s.contact?.address || "")}" class="input" /></label>
      <label>Google Maps Link <input type="text" name="googleMapsLink" value="${escapeHtml(s.contact?.googleMapsLink || "")}" class="input" /></label>
      <label>Google Maps Embed URL <input type="text" name="googleMapsEmbedUrl" value="${escapeHtml(s.contact?.googleMapsEmbedUrl || "")}" class="input" /></label>

      <h3>Regional, Orders &amp; Maintenance</h3>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:0.75rem;">
        <label>Language <input type="text" name="language" value="${escapeHtml(s.regional?.language || "en")}" class="input" /></label>
        <label>Timezone <input type="text" name="timezone" value="${escapeHtml(s.regional?.timezone || "Asia/Kolkata")}" class="input" /></label>
        <label>Currency Symbol <input type="text" name="currencySymbol" value="${escapeHtml(s.regional?.currencySymbol || "₹")}" class="input" /></label>
        <label>Tax Rate (%) <input type="number" name="taxRatePercent" value="${s.orderSettings?.taxRatePercent ?? 5}" class="input" /></label>
        <label>Delivery Fee (₹) <input type="number" name="deliveryFee" value="${s.orderSettings?.deliveryFee ?? 40}" class="input" /></label>
        <label>Max Guests / Slot <input type="number" name="maxCapacityPerSlot" value="${s.reservationSettings?.maxCapacityPerSlot ?? 24}" class="input" /></label>
      </div>
      <label>Copyright Text <input type="text" name="copyrightText" value="${escapeHtml(s.copyrightText || "")}" class="input" /></label>
      <label style="display:flex;align-items:center;gap:0.5rem;"><input type="checkbox" name="maintenanceEnabled" ${s.maintenance?.enabled ? "checked" : ""} /> Enable Maintenance Banner</label>
      <label>Maintenance Message <input type="text" name="maintenanceMessage" value="${escapeHtml(s.maintenance?.message || "")}" class="input" /></label>

      <button type="submit" class="btn btn-primary" style="width:fit-content;">Save Global Settings</button>
    </form>
  `;
  document.getElementById("set-form").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    try {
      await api.put("/admin/cms/site-settings", {
        cafeName: f.cafeName.value,
        brandName: f.brandName.value,
        logoUrl: f.logoUrl.value,
        darkLogoUrl: f.darkLogoUrl.value,
        brandDescription: f.brandDescription.value,
        announcementText: f.announcementText.value,
        announcementEnabled: f.announcementEnabled.checked,
        copyrightText: f.copyrightText.value,
        contact: {
          businessEmail: f.businessEmail.value,
          businessPhone: f.businessPhone.value,
          whatsappNumber: f.whatsappNumber.value,
          openingHours: f.openingHours.value,
          address: f.address.value,
          googleMapsLink: f.googleMapsLink.value,
          googleMapsEmbedUrl: f.googleMapsEmbedUrl.value
        },
        regional: {
          language: f.language.value,
          timezone: f.timezone.value,
          currencySymbol: f.currencySymbol.value
        },
        orderSettings: {
          taxRatePercent: Number(f.taxRatePercent.value),
          deliveryFee: Number(f.deliveryFee.value)
        },
        reservationSettings: {
          maxCapacityPerSlot: Number(f.maxCapacityPerSlot.value)
        },
        maintenance: {
          enabled: f.maintenanceEnabled.checked,
          message: f.maintenanceMessage.value
        }
      });
      showToast("Global website settings saved");
    } catch (err) {
      showToast(err.message, "error");
    }
  };
}

async function loadNotificationSettings(el) {
  const [setRes, notifRes] = await Promise.all([
    api.get("/admin/notification-settings"),
    api.get("/admin/notifications")
  ]);
  const cfg = setRes.data.notificationSettings || {};
  const list = notifRes.data.notifications || [];
  const browserPerm = "Notification" in window ? Notification.permission : "unsupported";

  el.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:1.25rem;">
      <form id="notif-settings-form" class="panel" style="display:flex;flex-direction:column;gap:0.85rem;max-width:760px;">
        <h3>Real-Time &amp; Email Notification Settings</h3>
        <label>Admin Notification Email
          <input type="email" name="adminEmail" required value="${escapeHtml(cfg.adminEmail || "sainilalit2751@gmail.com")}" class="input" />
        </label>
        <label style="display:flex;align-items:center;gap:0.5rem;">
          <input type="checkbox" name="emailEnabled" ${cfg.emailEnabled !== false ? "checked" : ""} />
          <span>Send New-Order Alert Email (1 email per new order; status updates never send emails)</span>
        </label>
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.5rem;">
          <label style="display:flex;align-items:center;gap:0.5rem;">
            <input type="checkbox" name="browserEnabled" ${cfg.browserEnabled !== false ? "checked" : ""} />
            <span>Browser / Desktop Notifications (Permission: <strong>${escapeHtml(browserPerm)}</strong>)</span>
          </label>
          <div style="display:flex;gap:0.4rem;">
            <button type="button" id="req-browser-perm" class="btn btn-outline btn-sm" style="color:var(--espresso);border-color:var(--border);">Request Permission</button>
            <button type="button" id="test-browser-notif" class="btn btn-outline btn-sm" style="color:var(--espresso);border-color:var(--border);">Test Desktop</button>
          </div>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
          <label style="display:flex;align-items:center;gap:0.5rem;">
            <input type="checkbox" name="soundEnabled" ${cfg.soundEnabled !== false ? "checked" : ""} />
            <span>Play Sound Alert on New Order</span>
          </label>
          <div style="display:flex;align-items:center;gap:0.5rem;">
            <label style="font-size:0.82rem;">Volume <input type="range" id="sound-vol" name="soundVolume" min="0" max="1" step="0.1" value="${cfg.soundVolume ?? 0.7}" /></label>
            <button type="button" id="test-sound-btn" class="btn btn-outline btn-sm" style="color:var(--espresso);border-color:var(--border);">Test Sound</button>
          </div>
        </div>

        <hr style="border:none;border-top:1px solid var(--border);" />
        <h4>Telegram Notifications (Optional Future Integration)</h4>
        <label style="display:flex;align-items:center;gap:0.5rem;">
          <input type="checkbox" name="telegramEnabled" ${cfg.telegramEnabled ? "checked" : ""} />
          <span>Enable Telegram Bot Alerts</span>
        </label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;">
          <label>Bot Token <input type="password" name="telegramBotToken" placeholder="${cfg.hasTelegramToken ? "Saved (leave blank to keep)" : "Optional bot token"}" class="input" /></label>
          <label>Chat ID <input type="text" name="telegramChatId" value="${escapeHtml(cfg.telegramChatId || "")}" class="input" /></label>
        </div>

        <button type="submit" class="btn btn-primary" style="width:fit-content;">Save Notification Settings</button>
      </form>

      <div class="panel table-wrap">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem;flex-wrap:wrap;gap:0.5rem;">
          <h3>Notification History (${list.length})</h3>
          <div style="display:flex;gap:0.4rem;">
            <button type="button" id="pg-mark-read" class="btn btn-outline btn-sm" style="color:var(--espresso);border-color:var(--border);">Mark All Read</button>
            <button type="button" id="pg-clear-hist" class="btn btn-danger btn-sm">Clear History</button>
          </div>
        </div>
        <table>
          <thead><tr><th>Status</th><th>Title</th><th>Message</th><th>Time</th><th>Action</th></tr></thead>
          <tbody>
            ${
              list.length
                ? list
                    .map(
                      (n) => `<tr>
                        <td><span class="badge">${n.isRead ? "Read" : "Unread"}</span></td>
                        <td><strong>${escapeHtml(n.title)}</strong></td>
                        <td>${escapeHtml(n.message)}</td>
                        <td>${new Date(n.createdAt).toLocaleString()}</td>
                        <td><a href="${escapeHtml(n.actionUrl || "/admin/orders")}" class="btn btn-primary btn-sm">Open</a></td>
                      </tr>`
                    )
                    .join("")
                : "<tr><td colspan='5'>No notifications in history.</td></tr>"
            }
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById("req-browser-perm").onclick = async () => {
    if (!("Notification" in window)) {
      return showToast("Browser desktop notifications are not supported on this device.", "warning");
    }
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      showToast("Desktop notifications enabled!");
    } else if (perm === "denied") {
      showToast("Notification permission denied in browser settings.", "warning");
    }
    loadNotificationSettings(el);
  };

  document.getElementById("test-browser-notif").onclick = async () => {
    const ok = await showDesktopOrderNotification({
      _id: "test",
      orderNumber: "SC-TEST-001",
      customerDetails: { name: "Test Guest" },
      pricing: { grandTotal: 299 }
    });
    if (!ok) showToast("Enable browser notification permission first.", "warning");
  };

  document.getElementById("test-sound-btn").onclick = () => {
    const vol = Number(document.getElementById("sound-vol").value);
    playOrderAlertSound(vol);
  };

  document.getElementById("notif-settings-form").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    const payload = {
      adminEmail: f.adminEmail.value,
      emailEnabled: f.emailEnabled.checked,
      browserEnabled: f.browserEnabled.checked,
      soundEnabled: f.soundEnabled.checked,
      soundVolume: Number(f.soundVolume.value),
      telegramEnabled: f.telegramEnabled.checked,
      telegramChatId: f.telegramChatId.value
    };
    if (f.telegramBotToken.value.trim()) {
      payload.telegramBotToken = f.telegramBotToken.value.trim();
    }
    try {
      const saved = await api.put("/admin/notification-settings", payload);
      setNotificationPrefs(saved.data.notificationSettings);
      showToast("Notification settings saved");
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  document.getElementById("pg-mark-read").onclick = async () => {
    await api.patch("/admin/notifications/all/read");
    showToast("All notifications marked as read");
    loadNotificationSettings(el);
  };

  document.getElementById("pg-clear-hist").onclick = async () => {
    if (!confirm("Clear all admin notification history?")) return;
    await api.delete("/admin/notifications");
    showToast("Notification history cleared");
    loadNotificationSettings(el);
  };
}

initAdmin();
