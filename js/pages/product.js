import { api } from "../core/api.js";
import { initEdNavbar } from "../components/ed-navbar.js";
import { initEdFooter } from "../components/ed-footer.js";
import { renderEdProductCard } from "../components/ed-product-card.js";
import { addToCart } from "../core/cart.js";
import { showToast } from "../components/toast.js";
import { escapeHtml, resolveImageUrl } from "../utils/sanitize.js";

async function initProductPage() {
  await initEdNavbar("/menu");
  initEdFooter();

  const root = document.getElementById("product-detail-root");
  const slug = window.location.pathname.split("/menu/")[1] || new URLSearchParams(window.location.search).get("slug");
  if (!slug) {
    window.location.href = "/menu";
    return;
  }

  try {
    const res = await api.get(`/products/${encodeURIComponent(slug)}`);
    const { product, related } = res.data;
    document.title = `${product.name} — SHAYAM CAFE`;

    root.innerHTML = `
      <div style="margin-bottom:1.25rem;">
        <a href="/menu" class="ed-eyebrow" style="color:var(--ink);">← BACK TO DIGITAL MENU</a>
      </div>
      <div class="ed-split-panel">
        <div style="border:1px solid var(--ink);background:var(--bg-secondary);">
          <img
            src="${escapeHtml(resolveImageUrl(product.image, 900))}"
            alt="${escapeHtml(product.name)}"
            width="600"
            height="450"
            loading="eager"
            style="width:100%;aspect-ratio:4/3;object-fit:cover;"
            onerror="this.src='/images/cafe.jpg'"
          />
        </div>
        <div style="background:var(--white);border:1px solid var(--ink);padding:2rem;">
          <span class="ed-tag">${escapeHtml(product.category?.name || "Cafe")}</span>
          <h1 style="font-size:clamp(1.85rem,3.5vw,2.65rem);margin:0.75rem 0 0.5rem;">${escapeHtml(product.name)}</h1>
          <p class="ed-price" style="font-size:1.5rem;color:var(--accent-primary);margin-bottom:1rem;">₹${Number(product.price)}</p>
          <p style="color:var(--text-muted);margin-bottom:1.5rem;">${escapeHtml(product.description)}</p>
          ${
            product.customizations?.length
              ? `
                <div style="margin-bottom:1.5rem;padding-top:1rem;border-top:1px solid var(--border-ink);">
                  <strong style="display:block;margin-bottom:0.6rem;font-size:0.84rem;text-transform:uppercase;letter-spacing:0.06em;">Customizations</strong>
                  ${product.customizations
                    .map(
                      (c) => `
                    <label style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.45rem;cursor:pointer;">
                      <input type="checkbox" class="js-cust" data-name="${escapeHtml(c.name)}" data-price="${Number(c.additionalPrice)}" />
                      <span>${escapeHtml(c.name)} (+₹${Number(c.additionalPrice)})</span>
                    </label>
                  `
                    )
                    .join("")}
                </div>
              `
              : ""
          }
          <div style="display:flex;align-items:center;gap:1rem;margin-bottom:1.25rem;">
            <label for="prod-qty" style="font-weight:600;font-size:0.88rem;">Quantity</label>
            <input id="prod-qty" type="number" min="1" max="20" value="1" class="input" style="width:90px;" />
          </div>
          <button type="button" id="add-detail-btn" class="ed-btn ed-btn-accent ed-btn-full" ${!product.isAvailable ? "disabled" : ""}>
            ${product.isAvailable ? "Add to Order" : "Currently Sold Out"}
          </button>
        </div>
      </div>

      ${
        related?.length
          ? `
            <section style="margin-top:3.5rem;">
              <h2 style="font-size:1.65rem;margin-bottom:1.25rem;">Pairs Well With</h2>
              <div style="display:grid;gap:1.25rem;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));">
                ${related.map((r) => renderEdProductCard(r)).join("")}
              </div>
            </section>
          `
          : ""
      }
    `;

    document.getElementById("add-detail-btn").onclick = async () => {
      const qty = Math.max(1, Number(document.getElementById("prod-qty").value) || 1);
      const customizations = Array.from(document.querySelectorAll(".js-cust:checked")).map((cb) => ({
        name: cb.dataset.name,
        additionalPrice: Number(cb.dataset.price)
      }));
      try {
        await addToCart(product, qty, customizations);
        showToast(`${product.name} added to bag`);
      } catch (err) {
        showToast(err.message, "error");
      }
    };
  } catch (err) {
    root.innerHTML = `<div class="error-state"><h2>Product not found</h2><p style="margin:0.75rem 0 1.25rem;">${escapeHtml(err.message)}</p><a href="/menu" class="ed-btn ed-btn-ink">Back to Menu</a></div>`;
  }
}

initProductPage();
