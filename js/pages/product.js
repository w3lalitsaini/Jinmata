import { api } from "../core/api.js";
import { initNavbar } from "../components/navbar.js";
import { initFooter } from "../components/footer.js";
import { renderProductCard } from "../components/product-card.js";
import { addToCart } from "../core/cart.js";
import { showToast } from "../components/toast.js";
import { escapeHtml, resolveImageUrl } from "../utils/sanitize.js";

async function initProductPage() {
  await initNavbar("/menu");
  initFooter();

  const root = document.getElementById("product-detail-root");
  const slug = window.location.pathname.split("/menu/")[1] || new URLSearchParams(window.location.search).get("slug");

  if (!slug) {
    window.location.href = "/menu";
    return;
  }

  try {
    const res = await api.get(`/products/${encodeURIComponent(slug)}`);
    const { product, related } = res.data;

    document.title = `${product.name} — Shayam Cafe`;

    root.innerHTML = `
      <nav style="font-size:0.86rem;color:var(--stone);margin-bottom:1.25rem;" aria-label="Breadcrumb">
        <a href="/menu">← Back to Digital Menu</a>
      </nav>
      <div class="grid-2 card-panel" style="gap:2rem;">
        <img
          src="${escapeHtml(resolveImageUrl(product.image, 900))}"
          alt="${escapeHtml(product.name)}"
          width="600"
          height="450"
          loading="eager"
          style="width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:var(--radius-md);"
          onerror="this.src='/images/cafe.jpg'"
        />
        <div>
          <span class="badge badge-special">${escapeHtml(product.category?.name || "Cafe")}</span>
          <h1 style="font-size:2rem;color:var(--espresso);margin:0.5rem 0;">${escapeHtml(product.name)}</h1>
          <p style="font-size:1.35rem;font-weight:700;color:var(--terracotta);margin-bottom:0.85rem;">₹${Number(product.price)}</p>
          <p style="color:var(--stone);margin-bottom:1.25rem;">${escapeHtml(product.description)}</p>
          ${
            product.customizations?.length
              ? `
                <div style="margin-bottom:1.25rem;">
                  <strong style="display:block;margin-bottom:0.5rem;font-size:0.9rem;">Customizations</strong>
                  ${product.customizations
                    .map(
                      (c) => `
                    <label style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.4rem;cursor:pointer;">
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
            <label for="prod-qty" style="font-weight:600;">Quantity</label>
            <input id="prod-qty" type="number" min="1" max="20" value="1" class="input" style="width:90px;" />
          </div>
          <button type="button" id="add-detail-btn" class="btn btn-primary btn-full" ${!product.isAvailable ? "disabled" : ""}>
            ${product.isAvailable ? "Add to Cart" : "Currently Sold Out"}
          </button>
        </div>
      </div>

      ${
        related?.length
          ? `
            <section style="margin-top:3rem;">
              <h2 style="font-size:1.6rem;margin-bottom:1.25rem;">You May Also Like</h2>
              <div class="grid-4">${related.map((r) => renderProductCard(r)).join("")}</div>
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
        showToast(`${product.name} added to cart`);
      } catch (err) {
        showToast(err.message, "error");
      }
    };
  } catch (err) {
    root.innerHTML = `
      <div class="error-state">
        <h2>Product not found</h2>
        <p style="margin:0.75rem 0 1.25rem;">${escapeHtml(err.message)}</p>
        <a href="/menu" class="btn btn-primary">Return to Menu</a>
      </div>
    `;
  }
}

initProductPage();
