import { api } from "./api.js";
import { escapeHtml, resolveImageUrl } from "../utils/sanitize.js";

let cachedSettingsPromise = null;

export async function fetchSiteSettings(force = false) {
  if (!force && cachedSettingsPromise) return cachedSettingsPromise;
  cachedSettingsPromise = api
    .get("/cms/site-settings")
    .then((res) => res.data.settings)
    .catch(async () => {
      try {
        const fallback = await api.get("/settings");
        return fallback.data.settings;
      } catch {
        return null;
      }
    });
  return cachedSettingsPromise;
}

export async function fetchHomepageCms() {
  const res = await api.get("/cms/homepage");
  return res.data;
}

export function applyGlobalBranding(settings) {
  if (!settings) return;

  const ticker = document.getElementById("announcement-bar");
  if (ticker) {
    if (settings.announcementEnabled === false) {
      ticker.classList.add("hidden");
    } else {
      ticker.classList.remove("hidden");
      if (settings.announcementText) {
        ticker.textContent = settings.announcementText;
      }
    }
  }

  const brandName = settings.brandName || settings.cafeName || "SHAYAM";
  const navBrandEl = document.querySelector(".ed-navbar .ed-wordmark");
  if (navBrandEl) {
    if (settings.logoUrl) {
      navBrandEl.innerHTML = `<img src="${escapeHtml(resolveImageUrl(settings.logoUrl, 300))}" alt="${escapeHtml(brandName)}" style="height:28px;width:auto;display:block;" />`;
    } else {
      navBrandEl.innerHTML = `${escapeHtml(brandName.toUpperCase())} <span class="ed-wordmark-dot" aria-hidden="true"></span>`;
    }
  }

  if (settings.maintenance?.enabled && !window.location.pathname.startsWith("/admin")) {
    let banner = document.getElementById("sc-maintenance-banner");
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "sc-maintenance-banner";
      banner.style.cssText =
        "background:#e65336;color:#fff;text-align:center;padding:0.55rem 1rem;font-size:0.86rem;font-weight:600;";
      document.body.prepend(banner);
    }
    banner.textContent = settings.maintenance.message || "Scheduled maintenance in progress.";
  }
}
