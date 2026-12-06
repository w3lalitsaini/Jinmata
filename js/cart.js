(function () {
  const STORAGE_KEY = "cart";
  let cart = [];

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    cart = saved ? JSON.parse(saved) : [];
    if (!Array.isArray(cart)) cart = [];
  } catch {
    cart = [];
  }

  const listeners = [];

  function saveAndNotify() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    listeners.forEach((fn) => fn(cart));
  }

  window.CartStore = {
    getCart() {
      return cart;
    },
    subscribe(fn) {
      listeners.push(fn);
      fn(cart);
    },
    addToCart(item) {
      const existing = cart.find((i) => i.id === item.id);
      if (existing) {
        cart = cart.map((i) =>
          i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      } else {
        cart = [...cart, { ...item, quantity: 1 }];
      }
      saveAndNotify();
    },
    removeFromCart(id) {
      cart = cart.filter((item) => item.id !== id);
      saveAndNotify();
    },
    incrementQuantity(id) {
      cart = cart.map((item) =>
        item.id === id ? { ...item, quantity: item.quantity + 1 } : item
      );
      saveAndNotify();
    },
    decrementQuantity(id) {
      cart = cart
        .map((item) =>
          item.id === id ? { ...item, quantity: item.quantity - 1 } : item
        )
        .filter((item) => item.quantity > 0);
      saveAndNotify();
    },
    clearCart() {
      cart = [];
      saveAndNotify();
    },
    getTotal() {
      return cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    },
    getTotalItems() {
      return cart.reduce((sum, item) => sum + item.quantity, 0);
    }
  };
})();
