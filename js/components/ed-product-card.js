import { escapeHtml, resolveImageUrl } from "../utils/sanitize.js";

export function renderEdProductCard(product, cartItem = null) {
  const catName = escapeHtml(product.category?.name || "Menu");
  const name = escapeHtml(product.name);
  const desc = escapeHtml(product.description || "Prepared fresh at Shayam Cafe.");
  const slug = encodeURIComponent(product.slug || product._id);
  const imgUrl = resolveImageUrl(product.image, 600);
  const isNonVeg = product.dietaryType === "non-veg";
  const unavailable = product.isAvailable === false;

  const action = unavailable
    ? `<button type="button" class="ed-btn ed-btn-outline ed-btn-sm" disabled>Sold Out</button>`
    : cartItem
    ? `
      <div class="qty-stepper">
        <button type="button" class="js-card-qty" data-id="${escapeHtml(cartItem._id)}" data-qty="${cartItem.quantity - 1}" aria-label="Decrease quantity">−</button>
        <span>${cartItem.quantity}</span>
        <button type="button" class="js-card-qty" data-id="${escapeHtml(cartItem._id)}" data-qty="${cartItem.quantity + 1}" aria-label="Increase quantity">+</button>
      </div>
    `
    : `<button type="button" class="ed-btn ed-btn-ink ed-btn-sm js-add-item" data-id="${escapeHtml(product._id)}">Add</button>`;

  return `
    <article class="ed-card">
      <a href="/menu/${slug}" class="ed-card-media" aria-label="View ${name}">
        <img
          src="${escapeHtml(imgUrl)}"
          alt="${name}"
          width="400"
          height="300"
          loading="lazy"
          decoding="async"
          onerror="this.src='/images/cafe.jpg'"
        />
        <span class="ed-diet ${isNonVeg ? "non-veg" : ""}" title="${escapeHtml(product.dietaryType || "veg")}"></span>
      </a>
      <div class="ed-card-body">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.35rem;gap:0.5rem;">
          <span class="ed-card-meta">${catName}</span>
          ${product.isBestseller ? `<span class="ed-tag">Bestseller</span>` : product.isSpecial ? `<span class="ed-tag ed-tag-accent">Special</span>` : ""}
        </div>
        <h3 class="ed-card-title"><a href="/menu/${slug}">${name}</a></h3>
        <p class="ed-card-desc">${desc}</p>
        <div class="ed-card-foot">
          <span class="ed-price">₹${Number(product.price)}</span>
          ${action}
        </div>
      </div>
    </article>
  `;
}
