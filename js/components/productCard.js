export function renderProductCard(product) {
  const catName = product.category?.name || "Cafe";
  const isNonVeg = product.dietaryType === "non-veg";
  const unavailable = product.isAvailable === false;

  return `
    <article class="product-card" data-product-slug="${product.slug}">
      <div class="product-img-wrap js-open-product" data-slug="${product.slug}">
        <img
          src="${product.image}"
          alt="${product.name}"
          loading="lazy"
          onerror="this.src='images/cafe.jpg'"
        />
        <div class="badge-stack">
          ${product.isSpecial ? `<span class="badge badge-special">Special</span>` : ""}
          ${product.isBestseller ? `<span class="badge badge-bestseller">Bestseller</span>` : ""}
          ${unavailable ? `<span class="badge badge-unavailable">Sold Out</span>` : ""}
        </div>
        <span class="diet-dot ${isNonVeg ? "non-veg" : ""}" title="${product.dietaryType || "veg"}"></span>
      </div>
      <div class="product-body">
        <div class="product-cat">${catName}</div>
        <h3 class="product-title js-open-product" data-slug="${product.slug}">${product.name}</h3>
        <p class="product-desc">${product.description || "Freshly prepared at Shayam Cafe."}</p>
        <div class="product-footer">
          <span class="product-price">₹${product.price}</span>
          <button
            type="button"
            class="btn btn-primary btn-sm js-quick-add"
            data-id="${product._id}"
            ${unavailable ? "disabled" : ""}
          >
            ${unavailable ? "Unavailable" : "Add to Cart"}
          </button>
        </div>
      </div>
    </article>
  `;
}
