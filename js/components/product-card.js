import { escapeHtml, resolveImageUrl } from "../utils/sanitize.js";

export function renderProductCard(product, cartItem = null) {
  const catName = escapeHtml(product.category?.name || "Cafe");
  const name = escapeHtml(product.name);
  const desc = escapeHtml(product.description || "Freshly prepared at Shayam Cafe.");
  const slug = encodeURIComponent(product.slug || product._id);
  const imgUrl = resolveImageUrl(product.image, 600);
  const isNonVeg = product.dietaryType === "non-veg";
  const unavailable = product.isAvailable === false;

  const actionControl = unavailable
    ? `<button type="button" class="btn btn-primary btn-sm" disabled>Sold Out</button>`
    : cartItem
    ? `
      <div class="qty-stepper" data-cart-item-id="${escapeHtml(cartItem._id)}">
        <button type="button" class="js-card-qty" data-id="${escapeHtml(cartItem._id)}" data-qty="${cartItem.quantity - 1}" aria-label="Decrease quantity">−</button>
        <span>${cartItem.quantity}</span>
        <button type="button" class="js-card-qty" data-id="${escapeHtml(cartItem._id)}" data-qty="${cartItem.quantity + 1}" aria-label="Increase quantity">+</button>
      </div>
    `
    : `<button type="button" class="btn btn-primary btn-sm js-add-item" data-id="${escapeHtml(product._id)}">Add</button>`;

  return `
    <article class="product-card" data-product-id="${escapeHtml(product._id)}">
      <a href="/menu/${slug}" class="product-img-wrap" aria-label="View ${name}">
        <img
          src="${escapeHtml(imgUrl)}"
          alt="${name}"
          width="400"
          height="300"
          loading="lazy"
          decoding="async"
          onerror="this.src='/images/cafe.jpg'"
        />
        <div class="badge-stack">
          ${product.isSpecial ? `<span class="badge badge-special">Special</span>` : ""}
          ${product.isBestseller ? `<span class="badge badge-bestseller">Bestseller</span>` : ""}
          ${unavailable ? `<span class="badge badge-unavailable">Sold Out</span>` : ""}
        </div>
        <span class="diet-dot ${isNonVeg ? "non-veg" : ""}" title="${escapeHtml(product.dietaryType || "veg")}"></span>
      </a>
      <div class="product-body">
        <div class="product-cat">${catName}</div>
        <h3 class="product-title"><a href="/menu/${slug}">${name}</a></h3>
        <p class="product-desc">${desc}</p>
        <div class="product-footer">
          <span class="product-price">₹${Number(product.price)}</span>
          ${actionControl}
        </div>
      </div>
    </article>
  `;
}
