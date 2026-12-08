const isLocal =
  window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";

export const CONFIG = {
  API_BASE: window.SHAYAM_API_BASE || (isLocal ? "http://localhost:5000/api" : "/api"),
  RENDER_API_BASE: "https://shayam-cafe-backend.onrender.com/api",
  SOCKET_URL: isLocal ? "http://localhost:5000" : "https://shayam-cafe-backend.onrender.com",
  SITE_NAME: "Shayam Cafe",
  TOKEN_KEY: "sc_token",
  GUEST_CART_KEY: "sc_guest_cart",
  TABLE_KEY: "sc_table_code"
};
