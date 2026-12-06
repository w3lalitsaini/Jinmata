import { api } from "../js/services/api.js";

const loginScreen = document.getElementById("admin-login-screen");
const adminShell = document.getElementById("admin-shell");
const adminContent = document.getElementById("admin-content");
const tabTitle = document.getElementById("tab-title");
const toastArea = document.getElementById("toast-area");
const modalOverlay = document.getElementById("admin-modal-overlay");
const modalBox = document.getElementById("admin-modal");

let currentUser = null;
let currentTab = "overview";

function notify(msg) {
  toastArea.innerHTML = `<div class="toast">${msg}</div>`;
  setTimeout(() => {
    toastArea.innerHTML = "";
  }, 3000);
}

function openModal(html) {
  modalBox.innerHTML = html;
  modalOverlay.classList.remove("hidden");
  modalBox.classList.remove("hidden");
}

function closeModal() {
  modalOverlay.classList.add("hidden");
  modalBox.classList.add("hidden");
  modalBox.innerHTML = "";
}
modalOverlay.onclick = closeModal;

async function checkAdminSession() {
  try {
    const res = await api.get("/auth/me");
    const u = res.data.user;
    if (!["staff", "manager", "admin", "super_admin"].includes(u.role)) {
      throw new Error("Admin or staff access required");
    }
    currentUser = u;
    document.getElementById("admin-user-info").textContent = `${u.name} (${u.role})`;
    loginScreen.classList.add("hidden");
    adminShell.classList.remove("hidden");
    await loadTab(currentTab);
  } catch {
    loginScreen.classList.remove("hidden");
    adminShell.classList.add("hidden");
  }
}

document.getElementById("admin-login-form").onsubmit = async (e) => {
  e.preventDefault();
  try {
    const res = await api.post("/auth/login", {
      email: e.target.email.value,
      password: e.target.password.value
    });
    if (res.data.token) localStorage.setItem("sc_token", res.data.token);
    await checkAdminSession();
  } catch (err) {
    alert(err.message);
  }
};

document.getElementById("admin-logout-btn").onclick = async () => {
  await api.post("/auth/logout", {}).catch(() => {});
  localStorage.removeItem("sc_token");
  window.location.reload();
};

document.getElementById("admin-nav").addEventListener("click", (e) => {
  const btn = e.target.closest(".nav-item");
  if (!btn) return;
  document.querySelectorAll(".nav-item").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  currentTab = btn.dataset.tab;
  loadTab(currentTab);
});

async function loadTab(tab) {
  adminContent.innerHTML = "<p>Loading...</p>";
  try {
    if (tab === "overview") await renderOverview();
    else if (tab === "orders") await renderOrders();
    else if (tab === "products") await renderProducts();
    else if (tab === "categories") await renderCategories();
    else if (tab === "reservations") await renderReservations();
    else if (tab === "customers") await renderCustomers();
    else if (tab === "coupons") await renderCoupons();
    else if (tab === "gallery") await renderGallery();
    else if (tab === "settings") await renderSettings();
    else if (tab === "staff") await renderStaffAndLogs();
  } catch (err) {
    adminContent.innerHTML = `<div class="panel" style="color:#c62828;">${err.message}</div>`;
  }
}

async function renderOverview() {
  tabTitle.textContent = "Dashboard Overview";
  const res = await api.get("/admin/dashboard");
  const { summary, bestSellers, recentOrders, revenueChart } = res.data;
  const maxRev = Math.max(1, ...revenueChart.map((d) => d.revenue));

  adminContent.innerHTML = `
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
                    (d) => `
              <div class="chart-bar-col" title="${d._id}: ₹${d.revenue}">
                <div class="chart-bar" style="height:${Math.round((d.revenue / maxRev) * 100)}%;"></div>
                <span class="chart-label">${d._id.slice(5)}</span>
              </div>
            `
                  )
                  .join("")
              : "<p>No revenue data yet.</p>"
          }
        </div>
      </div>
      <div class="panel">
        <h3>Best-Selling Products</h3>
        <table>
          <thead><tr><th>Item</th><th>Price</th><th>Orders</th></tr></thead>
          <tbody>
            ${bestSellers.map((p) => `<tr><td>${p.name}</td><td>₹${p.price}</td><td>${p.popularityScore}</td></tr>`).join("")}
          </tbody>
        </table>
      </div>
    </div>
    <div class="panel">
      <h3>Recent Orders</h3>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Order #</th><th>Customer</th><th>Type</th><th>Total</th><th>Status</th><th>Payment</th></tr></thead>
          <tbody>
            ${recentOrders
              .map(
                (o) => `
              <tr>
                <td><strong>${o.orderNumber}</strong></td>
                <td>${o.customerDetails?.name || "-"}</td>
                <td>${o.orderType}</td>
                <td>₹${o.pricing?.grandTotal}</td>
                <td>${o.status}</td>
                <td>${o.paymentStatus}</td>
              </tr>
            `
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

async function renderOrders() {
  tabTitle.textContent = "Order Management";
  const res = await api.get("/admin/orders?limit=50");
  const orders = res.data.orders || [];
  const statuses = ["Pending", "Confirmed", "Preparing", "Ready", "Out for delivery", "Delivered", "Cancelled"];

  adminContent.innerHTML = `
    <div class="panel table-wrap">
      <table>
        <thead><tr><th>Order #</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          ${orders
            .map(
              (o) => `
            <tr>
              <td><strong>${o.orderNumber}</strong><br><small>${new Date(o.createdAt).toLocaleString()}</small></td>
              <td>${o.customerDetails.name}<br><small>${o.customerDetails.phone}</small></td>
              <td>${o.items.map((i) => `${i.name}×${i.quantity}`).join(", ")}</td>
              <td>₹${o.pricing.grandTotal}</td>
              <td>${o.paymentMethod.toUpperCase()} (${o.paymentStatus})</td>
              <td>
                <select class="select js-order-status" data-id="${o._id}">
                  ${statuses.map((s) => `<option value="${s}" ${o.status === s ? "selected" : ""}>${s}</option>`).join("")}
                </select>
              </td>
              <td>
                <button type="button" class="btn btn-primary btn-sm js-print-invoice" data-id="${o._id}">Invoice</button>
              </td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;

  adminContent.querySelectorAll(".js-order-status").forEach((sel) => {
    sel.onchange = async () => {
      try {
        await api.put(`/admin/orders/${sel.dataset.id}/status`, { status: sel.value });
        notify(`Order status updated to ${sel.value}`);
      } catch (err) {
        notify(err.message);
        renderOrders();
      }
    };
  });

  adminContent.querySelectorAll(".js-print-invoice").forEach((btn) => {
    btn.onclick = () => {
      const o = orders.find((x) => x._id === btn.dataset.id);
      if (!o) return;
      const w = window.open("", "_blank", "width=700,height=700");
      w.document.write(`
        <html><head><title>Invoice ${o.orderNumber}</title></head><body style="font-family:sans-serif;padding:24px;">
        <h2>Shayam Cafe — Tax Invoice</h2>
        <p><strong>Order:</strong> ${o.orderNumber} | <strong>Date:</strong> ${new Date(o.createdAt).toLocaleString()}</p>
        <p><strong>Customer:</strong> ${o.customerDetails.name} (${o.customerDetails.phone})</p>
        <hr/>
        <ul>${o.items.map((i) => `<li>${i.name} × ${i.quantity} = ₹${i.lineTotal}</li>`).join("")}</ul>
        <p>Subtotal: ₹${o.pricing.subtotal} | Tax: ₹${o.pricing.taxAmount} | Delivery: ₹${o.pricing.deliveryFee} | Discount: ₹${o.pricing.discountAmount}</p>
        <h3>Grand Total: ₹${o.pricing.grandTotal}</h3>
        <script>window.print();</script></body></html>
      `);
      w.document.close();
    };
  });
}

async function renderProducts() {
  tabTitle.textContent = "Product Management";
  const [prodRes, catRes] = await Promise.all([api.get("/products?limit=100"), api.get("/categories?includeHidden=true")]);
  const products = prodRes.data.products || [];
  const categories = catRes.data.categories || [];

  adminContent.innerHTML = `
    <div style="margin-bottom:1rem;">
      <button type="button" class="btn btn-accent" id="add-product-btn">+ Add Product</button>
    </div>
    <div class="panel table-wrap">
      <table>
        <thead><tr><th>Name</th><th>Category</th><th>Price</th><th>Status</th><th>Flags</th><th>Actions</th></tr></thead>
        <tbody>
          ${products
            .map(
              (p) => `
            <tr>
              <td><strong>${p.name}</strong></td>
              <td>${p.category?.name || "-"}</td>
              <td>₹${p.price}</td>
              <td>${p.isAvailable ? "Available" : "Sold Out"}</td>
              <td>${[p.isSpecial && "Special", p.isFeatured && "Featured", p.isBestseller && "Bestseller"].filter(Boolean).join(", ") || "-"}</td>
              <td style="display:flex;gap:0.4rem;">
                <button type="button" class="btn btn-primary btn-sm js-edit-prod" data-id="${p._id}">Edit</button>
                <button type="button" class="btn btn-danger btn-sm js-del-prod" data-id="${p._id}">Delete</button>
              </td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;

  function openProductModal(product = null) {
    openModal(`
      <h3 style="margin-bottom:1rem;">${product ? "Edit Product" : "Create Product"}</h3>
      <form id="prod-modal-form" style="display:flex;flex-direction:column;gap:0.75rem;">
        <input type="text" name="name" required placeholder="Product Name" class="input" value="${product?.name || ""}" />
        <textarea name="description" rows="2" placeholder="Description" class="textarea">${product?.description || ""}</textarea>
        <input type="number" name="price" required min="1" placeholder="Price (INR)" class="input" value="${product?.price || ""}" />
        <select name="category" required class="select">
          ${categories.map((c) => `<option value="${c._id}" ${product?.category?._id === c._id ? "selected" : ""}>${c.name}</option>`).join("")}
        </select>
        <select name="dietaryType" class="select">
          ${["veg", "vegan", "non-veg"].map((d) => `<option value="${d}" ${product?.dietaryType === d ? "selected" : ""}>${d}</option>`).join("")}
        </select>
        <input type="text" name="image" placeholder="Image URL or path (e.g. items/coffee.jpg)" class="input" value="${product?.image || ""}" />
        <input type="file" name="imageFile" accept="image/*" class="input" />
        <div style="display:flex;gap:1rem;flex-wrap:wrap;font-size:0.86rem;">
          <label><input type="checkbox" name="isAvailable" ${product?.isAvailable !== false ? "checked" : ""} /> Available</label>
          <label><input type="checkbox" name="isSpecial" ${product?.isSpecial ? "checked" : ""} /> Special</label>
          <label><input type="checkbox" name="isFeatured" ${product?.isFeatured ? "checked" : ""} /> Featured</label>
          <label><input type="checkbox" name="isBestseller" ${product?.isBestseller ? "checked" : ""} /> Bestseller</label>
        </div>
        <div style="display:flex;gap:0.5rem;">
          <button type="submit" class="btn btn-primary">Save</button>
          <button type="button" class="btn btn-danger" id="cancel-modal">Cancel</button>
        </div>
      </form>
    `);
    document.getElementById("cancel-modal").onclick = closeModal;
    document.getElementById("prod-modal-form").onsubmit = async (e) => {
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
        if (product) await api.put(`/products/${product._id}`, fd);
        else await api.post("/products", fd);
        closeModal();
        notify("Product saved");
        renderProducts();
      } catch (err) {
        alert(err.message);
      }
    };
  }

  document.getElementById("add-product-btn").onclick = () => openProductModal(null);
  adminContent.querySelectorAll(".js-edit-prod").forEach((b) => {
    b.onclick = () => openProductModal(products.find((p) => p._id === b.dataset.id));
  });
  adminContent.querySelectorAll(".js-del-prod").forEach((b) => {
    b.onclick = async () => {
      if (!confirm("Delete this product?")) return;
      await api.delete(`/products/${b.dataset.id}`);
      notify("Product deleted");
      renderProducts();
    };
  });
}

async function renderCategories() {
  tabTitle.textContent = "Category Management";
  const res = await api.get("/categories?includeHidden=true");
  const categories = res.data.categories || [];

  adminContent.innerHTML = `
    <form id="add-cat-form" class="panel" style="display:flex;gap:0.75rem;flex-wrap:wrap;">
      <input type="text" name="name" required placeholder="Category Name" class="input" style="max-width:220px;" />
      <input type="text" name="description" placeholder="Description" class="input" style="max-width:300px;" />
      <button type="submit" class="btn btn-accent">Add Category</button>
    </form>
    <div class="panel table-wrap">
      <table>
        <thead><tr><th>Name</th><th>Slug</th><th>Visible</th><th>Actions</th></tr></thead>
        <tbody>
          ${categories
            .map(
              (c) => `
            <tr>
              <td>${c.name}</td><td>${c.slug}</td><td>${c.isVisible ? "Yes" : "Hidden"}</td>
              <td><button type="button" class="btn btn-danger btn-sm js-del-cat" data-id="${c._id}">Delete</button></td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;

  document.getElementById("add-cat-form").onsubmit = async (e) => {
    e.preventDefault();
    await api.post("/categories", { name: e.target.name.value, description: e.target.description.value });
    notify("Category created");
    renderCategories();
  };
  adminContent.querySelectorAll(".js-del-cat").forEach((b) => {
    b.onclick = async () => {
      await api.delete(`/categories/${b.dataset.id}`);
      notify("Category deleted");
      renderCategories();
    };
  });
}

async function renderReservations() {
  tabTitle.textContent = "Table Reservations";
  const res = await api.get("/admin/reservations");
  const list = res.data.reservations || [];

  adminContent.innerHTML = `
    <div class="panel table-wrap">
      <table>
        <thead><tr><th>Code</th><th>Guest</th><th>Date &amp; Slot</th><th>Guests</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>
          ${list
            .map(
              (r) => `
            <tr>
              <td><strong>${r.reservationCode}</strong></td>
              <td>${r.customerName}<br><small>${r.phone}</small></td>
              <td>${r.date} · ${r.timeSlot}</td>
              <td>${r.guests}</td>
              <td>${r.status}</td>
              <td style="display:flex;gap:0.4rem;">
                <button type="button" class="btn btn-primary btn-sm js-resv-act" data-id="${r._id}" data-status="Confirmed">Approve</button>
                <button type="button" class="btn btn-danger btn-sm js-resv-act" data-id="${r._id}" data-status="Rejected">Reject</button>
              </td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;

  adminContent.querySelectorAll(".js-resv-act").forEach((b) => {
    b.onclick = async () => {
      await api.put(`/admin/reservations/${b.dataset.id}`, { status: b.dataset.status });
      notify(`Reservation ${b.dataset.status}`);
      renderReservations();
    };
  });
}

async function renderCustomers() {
  tabTitle.textContent = "Customer Management";
  const res = await api.get("/admin/customers");
  const customers = res.data.customers || [];

  adminContent.innerHTML = `
    <div class="panel table-wrap">
      <table>
        <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>
          ${customers
            .map(
              (c) => `
            <tr>
              <td>${c.name}</td><td>${c.email}</td><td>${c.phone || "-"}</td>
              <td>${c.isActive ? "Active" : "Suspended"}</td>
              <td><button type="button" class="btn btn-primary btn-sm js-toggle-cust" data-id="${c._id}">${c.isActive ? "Suspend" : "Activate"}</button></td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;

  adminContent.querySelectorAll(".js-toggle-cust").forEach((b) => {
    b.onclick = async () => {
      await api.put(`/admin/customers/${b.dataset.id}/toggle`, {});
      notify("Customer status updated");
      renderCustomers();
    };
  });
}

async function renderCoupons() {
  tabTitle.textContent = "Coupon Management";
  const res = await api.get("/admin/coupons");
  const coupons = res.data.coupons || [];

  adminContent.innerHTML = `
    <form id="coupon-create-form" class="panel" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:0.65rem;">
      <input type="text" name="code" required placeholder="CODE" class="input" />
      <select name="discountType" class="select"><option value="percentage">Percentage</option><option value="fixed">Fixed ₹</option></select>
      <input type="number" name="discountValue" required min="1" placeholder="Value" class="input" />
      <input type="number" name="minOrderValue" min="0" placeholder="Min Order ₹" class="input" />
      <input type="date" name="expiresAt" required class="input" />
      <button type="submit" class="btn btn-accent">Create Coupon</button>
    </form>
    <div class="panel table-wrap">
      <table>
        <thead><tr><th>Code</th><th>Discount</th><th>Min Order</th><th>Used</th><th>Expires</th><th>Action</th></tr></thead>
        <tbody>
          ${coupons
            .map(
              (c) => `
            <tr>
              <td><strong>${c.code}</strong></td>
              <td>${c.discountType === "percentage" ? `${c.discountValue}%` : `₹${c.discountValue}`}</td>
              <td>₹${c.minOrderValue}</td>
              <td>${c.usedCount}${c.usageLimit ? `/${c.usageLimit}` : ""}</td>
              <td>${new Date(c.expiresAt).toLocaleDateString()}</td>
              <td><button type="button" class="btn btn-danger btn-sm js-del-coupon" data-id="${c._id}">Delete</button></td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;

  document.getElementById("coupon-create-form").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    await api.post("/admin/coupons", {
      code: f.code.value,
      discountType: f.discountType.value,
      discountValue: Number(f.discountValue.value),
      minOrderValue: Number(f.minOrderValue.value || 0),
      expiresAt: f.expiresAt.value
    });
    notify("Coupon created");
    renderCoupons();
  };

  adminContent.querySelectorAll(".js-del-coupon").forEach((b) => {
    b.onclick = async () => {
      await api.delete(`/admin/coupons/${b.dataset.id}`);
      notify("Coupon deleted");
      renderCoupons();
    };
  });
}

async function renderGallery() {
  tabTitle.textContent = "Gallery Management";
  const res = await api.get("/gallery?includeHidden=true");
  const items = res.data.items || [];

  adminContent.innerHTML = `
    <form id="gal-add-form" class="panel" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:0.65rem;">
      <input type="text" name="title" required placeholder="Title" class="input" />
      <select name="category" class="select"><option>Ambiance</option><option>Coffee</option><option>Food</option><option>Events</option></select>
      <input type="text" name="imageUrl" placeholder="Image URL" class="input" />
      <input type="file" name="imageFile" accept="image/*" class="input" />
      <button type="submit" class="btn btn-accent">Add Image</button>
    </form>
    <div class="panel table-wrap">
      <table>
        <thead><tr><th>Title</th><th>Category</th><th>Preview</th><th>Action</th></tr></thead>
        <tbody>
          ${items
            .map(
              (g) => `
            <tr>
              <td>${g.title}</td><td>${g.category}</td>
              <td><img src="${g.imageUrl.startsWith("http") ? g.imageUrl : `../${g.imageUrl}`}" style="width:60px;height:40px;object-fit:cover;border-radius:4px;" /></td>
              <td><button type="button" class="btn btn-danger btn-sm js-del-gal" data-id="${g._id}">Delete</button></td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;

  document.getElementById("gal-add-form").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    const fd = new FormData();
    fd.append("title", f.title.value);
    fd.append("category", f.category.value);
    if (f.imageUrl.value) fd.append("imageUrl", f.imageUrl.value);
    if (f.imageFile.files[0]) fd.append("image", f.imageFile.files[0]);
    await api.post("/gallery", fd);
    notify("Gallery image added");
    renderGallery();
  };

  adminContent.querySelectorAll(".js-del-gal").forEach((b) => {
    b.onclick = async () => {
      await api.delete(`/gallery/${b.dataset.id}`);
      notify("Gallery image deleted");
      renderGallery();
    };
  });
}

async function renderSettings() {
  tabTitle.textContent = "CMS & Website Settings";
  const res = await api.get("/settings");
  const s = res.data.settings;

  adminContent.innerHTML = `
    <form id="settings-form" class="panel" style="display:flex;flex-direction:column;gap:0.85rem;max-width:680px;">
      <label>Cafe Name <input type="text" name="cafeName" value="${s.cafeName}" class="input" /></label>
      <label>Announcement Bar <input type="text" name="announcementText" value="${s.announcementText}" class="input" /></label>
      <label>Hero Title <input type="text" name="heroTitle" value="${s.hero?.title || ""}" class="input" /></label>
      <label>Business Email <input type="email" name="businessEmail" value="${s.contact?.businessEmail || ""}" class="input" /></label>
      <label>Business Phone <input type="text" name="businessPhone" value="${s.contact?.businessPhone || ""}" class="input" /></label>
      <label>Address <input type="text" name="address" value="${s.contact?.address || ""}" class="input" /></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;">
        <label>Tax Rate (%) <input type="number" name="taxRatePercent" value="${s.orderSettings?.taxRatePercent ?? 5}" class="input" /></label>
        <label>Delivery Fee (₹) <input type="number" name="deliveryFee" value="${s.orderSettings?.deliveryFee ?? 40}" class="input" /></label>
      </div>
      <label>Max Reservation Capacity / Slot <input type="number" name="maxCapacityPerSlot" value="${s.reservationSettings?.maxCapacityPerSlot ?? 24}" class="input" /></label>
      <button type="submit" class="btn btn-primary" style="width:fit-content;">Save Settings</button>
    </form>
  `;

  document.getElementById("settings-form").onsubmit = async (e) => {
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
    notify("Website settings updated");
  };
}

async function renderStaffAndLogs() {
  tabTitle.textContent = "Staff, Contact Messages & Audit Logs";
  const [repRes, msgRes, staffRes] = await Promise.all([
    api.get("/admin/reports").catch(() => ({ data: { staffActivities: [] } })),
    api.get("/admin/contact-messages").catch(() => ({ data: { messages: [] } })),
    api.get("/admin/staff").catch(() => ({ data: { staff: [] } }))
  ]);

  const activities = repRes.data.staffActivities || [];
  const messages = msgRes.data.messages || [];
  const staff = staffRes.data.staff || [];

  adminContent.innerHTML = `
    <div class="grid-2">
      <div class="panel">
        <h3>Staff Accounts</h3>
        <form id="staff-create-form" style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;margin:0.75rem 0;">
          <input type="text" name="name" required placeholder="Name" class="input" />
          <input type="email" name="email" required placeholder="Email" class="input" />
          <input type="password" name="password" required minlength="8" placeholder="Password" class="input" />
          <select name="role" class="select"><option value="staff">Staff</option><option value="manager">Manager</option><option value="admin">Admin</option></select>
          <button type="submit" class="btn btn-accent" style="grid-column:1/-1;">Add Staff Member</button>
        </form>
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th></tr></thead>
          <tbody>${staff.map((s) => `<tr><td>${s.name}</td><td>${s.email}</td><td>${s.role}</td><td>${s.isActive ? "Active" : "Inactive"}</td></tr>`).join("")}</tbody>
        </table>
      </div>
      <div class="panel">
        <h3>Contact Messages</h3>
        <table>
          <thead><tr><th>From</th><th>Subject</th><th>Message</th></tr></thead>
          <tbody>${messages.map((m) => `<tr><td>${m.name}<br><small>${m.email}</small></td><td>${m.subject}</td><td>${m.message}</td></tr>`).join("")}</tbody>
        </table>
      </div>
    </div>
    <div class="panel">
      <h3>Recent Staff Activity</h3>
      <table>
        <thead><tr><th>Staff</th><th>Action</th><th>Resource</th><th>Details</th><th>Time</th></tr></thead>
        <tbody>${activities.map((a) => `<tr><td>${a.staffUser?.name || "-"}</td><td>${a.action}</td><td>${a.resourceType}</td><td>${a.details}</td><td>${new Date(a.createdAt).toLocaleString()}</td></tr>`).join("")}</tbody>
      </table>
    </div>
  `;

  const staffForm = document.getElementById("staff-create-form");
  if (staffForm) {
    staffForm.onsubmit = async (e) => {
      e.preventDefault();
      try {
        await api.post("/admin/staff", {
          name: e.target.name.value,
          email: e.target.email.value,
          password: e.target.password.value,
          role: e.target.role.value
        });
        notify("Staff account created");
        renderStaffAndLogs();
      } catch (err) {
        notify(err.message);
      }
    };
  }
}

checkAdminSession();
