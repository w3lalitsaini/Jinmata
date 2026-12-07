import { api } from "../core/api.js";
import { CONFIG } from "../core/config.js";
import { getCurrentUser, setCurrentUser, logoutUser } from "../core/auth.js";
import { showToast } from "../components/toast.js";
import { escapeHtml, resolveImageUrl } from "../utils/sanitize.js";

const root = document.getElementById("admin-root");
const page = root.dataset.page;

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
        <header class="topbar"><h2>${escapeHtml(title)}</h2></header>
        <section id="admin-content" class="admin-content">Loading...</section>
      </main>
    </div>
  `;
  document.getElementById("admin-logout").onclick = () => logoutUser("/admin");
  return document.getElementById("admin-content");
}

async function initAdmin() {
  const user = await getCurrentUser(true);
  if (!user || !["staff", "manager", "admin", "super_admin"].includes(user.role)) {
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
    else if (page === "settings") await loadSettings(content);
  } catch (err) {
    content.innerHTML = `<div class="panel" style="color:#c62828;">${escapeHtml(err.message)}</div>`;
  }
}

async function loadOverview(el) {
  const res = await api.get("/admin/dashboard");
  const { summary, bestSellers, recentOrders, revenueChart } = res.data;
  const maxRev = Math.max(1, ...revenueChart.map((d) => d.revenue));

  el.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card"><div class="kpi-label">Total Revenue</div><div class="kpi-value">₹${summary.totalRevenue}</div></div>
      <div class="kpi-card"><div class="kpi-label">Total Orders</div><div class="kpi-value">${summary.totalOrders}</div></div>
      <div class="kpi-card"><div class="kpi-label">Pending Orders</div><div class="kpi-value">${summary.pendingOrders}</div></div>
      <div class="kpi-card"><div class="kpi-label">Completed</div><div class="kpi-value">${summary.completedOrders}</div></div>
      <div class="kpi-card"><div class="kpi-label">Customers</div><div class="kpi-value">${summary.totalCustomers}</div></div>
      <div class="kpi-card"><div class="kpi-label">Active Reservations</div><div class="kpi-value">${summary.activeReservations}</div></div>
    </div>
    <div class="grid-2">
      <div class="panel">
        <h3>Revenue Trend</h3>
        <div class="chart-bars">
          ${
            revenueChart.length
              ? revenueChart
                  .map(
                    (d) => `<div class="chart-bar-col" title="${d._id}: ₹${d.revenue}"><div class="chart-bar" style="height:${Math.round((d.revenue / maxRev) * 100)}%;"></div><span class="chart-label">${d._id.slice(5)}</span></div>`
                  )
                  .join("")
              : "<p>No revenue data yet.</p>"
          }
        </div>
      </div>
      <div class="panel">
        <h3>Best-Selling Products</h3>
        <table><thead><tr><th>Item</th><th>Price</th><th>Orders</th></tr></thead>
        <tbody>${bestSellers.map((p) => `<tr><td>${escapeHtml(p.name)}</td><td>₹${p.price}</td><td>${p.popularityScore}</td></tr>`).join("")}</tbody></table>
      </div>
    </div>
    <div class="panel table-wrap">
      <h3>Recent Orders</h3>
      <table><thead><tr><th>Order #</th><th>Customer</th><th>Type</th><th>Total</th><th>Status</th><th>Payment</th></tr></thead>
      <tbody>${recentOrders.map((o) => `<tr><td><strong>${escapeHtml(o.orderNumber)}</strong></td><td>${escapeHtml(o.customerDetails?.name || "-")}</td><td>${escapeHtml(o.orderType)}</td><td>₹${o.pricing?.grandTotal}</td><td>${escapeHtml(o.status)}</td><td>${escapeHtml(o.paymentStatus)}</td></tr>`).join("")}</tbody></table>
    </div>
    <div class="panel">
      <h3 style="margin-bottom:0.65rem;">Digital QR Menu Code Generator</h3>
      <p style="font-size:0.86rem;color:var(--stone);margin-bottom:1rem;">Generate printable QR codes pointing directly to your production menu.</p>
      <div style="display:flex;gap:0.75rem;flex-wrap:wrap;align-items:center;">
        <select id="qr-table-select" class="select" style="max-width:220px;">
          <option value="">General Menu (/menu)</option>
          ${Array.from({ length: 20 }, (_, i) => {
            const code = `T${String(i + 1).padStart(2, "0")}`;
            return `<option value="${code}">Table ${code} (/menu?table=${code})</option>`;
          }).join("")}
        </select>
        <button type="button" id="qr-gen-btn" class="btn btn-accent btn-sm">Generate QR</button>
        <a id="qr-download-link" href="https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=https%3A%2F%2Fshayam-cafe.vercel.app%2Fmenu" download="shayam-cafe-menu-qr.png" target="_blank" rel="noopener" class="btn btn-primary btn-sm">Download QR PNG</a>
      </div>
      <div style="margin-top:1rem;display:flex;align-items:center;gap:1.25rem;flex-wrap:wrap;">
        <img id="qr-preview-img" src="https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=https%3A%2F%2Fshayam-cafe.vercel.app%2Fmenu" alt="Shayam Cafe QR Code" width="160" height="160" style="border:1px solid var(--border);border-radius:8px;padding:6px;background:#fff;" />
        <div>
          <strong id="qr-url-label" style="font-size:0.88rem;word-break:break-all;">https://shayam-cafe.vercel.app/menu</strong>
        </div>
      </div>
    </div>
  `;

  document.getElementById("qr-gen-btn").onclick = () => {
    const tbl = document.getElementById("qr-table-select").value;
    const targetUrl = tbl
      ? `https://shayam-cafe.vercel.app/menu?table=${encodeURIComponent(tbl)}`
      : "https://shayam-cafe.vercel.app/menu";
    const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(targetUrl)}`;
    document.getElementById("qr-preview-img").src = qrSrc;
    document.getElementById("qr-url-label").textContent = targetUrl;
    const dl = document.getElementById("qr-download-link");
    dl.href = qrSrc;
    dl.download = tbl ? `shayam-cafe-table-${tbl}-qr.png` : "shayam-cafe-menu-qr.png";
  };
}

async function loadOrders(el) {
  const res = await api.get("/admin/orders?limit=50");
  const orders = res.data.orders || [];
  const statuses = ["Pending", "Confirmed", "Preparing", "Ready", "Out for delivery", "Delivered", "Cancelled"];

  el.innerHTML = `
    <div class="panel table-wrap">
      <table>
        <thead><tr><th>Order #</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          ${orders
            .map(
              (o) => `
            <tr>
              <td><strong>${escapeHtml(o.orderNumber)}</strong><br><small>${new Date(o.createdAt).toLocaleString()}</small></td>
              <td>${escapeHtml(o.customerDetails.name)}<br><small>${escapeHtml(o.customerDetails.phone)}</small></td>
              <td>${o.items.map((i) => `${escapeHtml(i.name)}×${i.quantity}`).join(", ")}</td>
              <td>₹${o.pricing.grandTotal}</td>
              <td>${escapeHtml(o.paymentMethod.toUpperCase())} (${escapeHtml(o.paymentStatus)})</td>
              <td><select class="select js-status" data-id="${o._id}">${statuses.map((s) => `<option value="${s}" ${o.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></td>
              <td style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                <button type="button" class="btn btn-primary btn-sm js-inv" data-id="${o._id}">Print</button>
                ${
                  o.paymentMethod === "cod" && o.paymentStatus === "pending" && o.status !== "Cancelled"
                    ? `<button type="button" class="btn btn-accent btn-sm js-cod" data-id="${o._id}">Collect COD</button>`
                    : ""
                }
              </td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;

  el.querySelectorAll(".js-status").forEach((sel) => {
    sel.onchange = async () => {
      try {
        await api.patch(`/admin/orders/${sel.dataset.id}/status`, { status: sel.value });
        showToast(`Status updated to ${sel.value}`);
      } catch (err) {
        showToast(err.message, "error");
        loadOrders(el);
      }
    };
  });

  el.querySelectorAll(".js-cod").forEach((btn) => {
    btn.onclick = async () => {
      try {
        await api.patch(`/admin/orders/${btn.dataset.id}/collect-payment`, {});
        showToast("COD payment collected & invoice updated");
        loadOrders(el);
      } catch (err) {
        showToast(err.message, "error");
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
        <hr/><ul>${o.items.map((i) => `<li>${escapeHtml(i.name)} × ${i.quantity} = ₹${i.lineTotal}</li>`).join("")}</ul>
        <p>Subtotal: ₹${o.pricing.subtotal} | Tax: ₹${o.pricing.taxAmount} | Delivery: ₹${o.pricing.deliveryFee} | Discount: ₹${o.pricing.discountAmount}</p>
        <h3>Grand Total: ₹${o.pricing.grandTotal}</h3>
        <script>window.print();</script></body></html>
      `);
      w.document.close();
    };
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
  const res = await api.get("/gallery?includeHidden=true");
  const items = res.data.items || [];
  el.innerHTML = `
    <form id="gal-form" class="panel" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:0.65rem;">
      <input type="text" name="title" required placeholder="Title" class="input" />
      <select name="category" class="select"><option>Ambiance</option><option>Coffee</option><option>Food</option><option>Events</option></select>
      <input type="text" name="imageUrl" placeholder="Image URL" class="input" />
      <input type="file" name="imageFile" accept="image/*" class="input" />
      <button type="submit" class="btn btn-accent">Add Image</button>
    </form>
    <div class="panel table-wrap">
      <table><thead><tr><th>Title</th><th>Category</th><th>Preview</th><th>Action</th></tr></thead>
      <tbody>${items.map((g) => `<tr><td>${escapeHtml(g.title)}</td><td>${escapeHtml(g.category)}</td><td><img src="${escapeHtml(resolveImageUrl(g.imageUrl, 120))}" style="width:60px;height:40px;object-fit:cover;border-radius:4px;" /></td><td><button type="button" class="btn btn-danger btn-sm js-dg" data-id="${g._id}">Delete</button></td></tr>`).join("")}</tbody></table>
    </div>
  `;
  document.getElementById("gal-form").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    const fd = new FormData();
    fd.append("title", f.title.value);
    fd.append("category", f.category.value);
    if (f.imageUrl.value) fd.append("imageUrl", f.imageUrl.value);
    if (f.imageFile.files[0]) fd.append("image", f.imageFile.files[0]);
    await api.post("/gallery", fd);
    showToast("Image added");
    loadGallery(el);
  };
  el.querySelectorAll(".js-dg").forEach((b) => {
    b.onclick = async () => {
      await api.delete(`/gallery/${b.dataset.id}`);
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
          <select name="role" class="select"><option value="staff">Staff</option><option value="manager">Manager</option><option value="admin">Admin</option></select>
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

async function loadSettings(el) {
  const res = await api.get("/settings");
  const s = res.data.settings;
  el.innerHTML = `
    <form id="set-form" class="panel" style="display:flex;flex-direction:column;gap:0.85rem;max-width:680px;">
      <label>Cafe Name <input type="text" name="cafeName" value="${escapeHtml(s.cafeName)}" class="input" /></label>
      <label>Announcement Bar <input type="text" name="announcementText" value="${escapeHtml(s.announcementText)}" class="input" /></label>
      <label>Hero Title <input type="text" name="heroTitle" value="${escapeHtml(s.hero?.title || "")}" class="input" /></label>
      <label>Business Email <input type="email" name="businessEmail" value="${escapeHtml(s.contact?.businessEmail || "")}" class="input" /></label>
      <label>Business Phone <input type="text" name="businessPhone" value="${escapeHtml(s.contact?.businessPhone || "")}" class="input" /></label>
      <label>Address <input type="text" name="address" value="${escapeHtml(s.contact?.address || "")}" class="input" /></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;">
        <label>Tax Rate (%) <input type="number" name="taxRatePercent" value="${s.orderSettings?.taxRatePercent ?? 5}" class="input" /></label>
        <label>Delivery Fee (₹) <input type="number" name="deliveryFee" value="${s.orderSettings?.deliveryFee ?? 40}" class="input" /></label>
      </div>
      <label>Max Reservation Capacity / Slot <input type="number" name="maxCapacityPerSlot" value="${s.reservationSettings?.maxCapacityPerSlot ?? 24}" class="input" /></label>
      <button type="submit" class="btn btn-primary" style="width:fit-content;">Save Settings</button>
    </form>
  `;
  document.getElementById("set-form").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    await api.put("/admin/settings", {
      cafeName: f.cafeName.value,
      announcementText: f.announcementText.value,
      hero: { title: f.heroTitle.value },
      contact: { businessEmail: f.businessEmail.value, businessPhone: f.businessPhone.value, address: f.address.value },
      orderSettings: { taxRatePercent: Number(f.taxRatePercent.value), deliveryFee: Number(f.deliveryFee.value) },
      reservationSettings: { maxCapacityPerSlot: Number(f.maxCapacityPerSlot.value) }
    });
    showToast("Settings saved");
  };
}

initAdmin();
