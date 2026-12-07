import { api } from "./api.js";

function upsertMeta(attrName, attrVal, content) {
  if (!content) return;
  let el = document.head.querySelector(`meta[${attrName}="${attrVal}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attrName, attrVal);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function upsertLink(rel, href, extra = {}) {
  if (!href) return;
  let el = document.head.querySelector(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", rel);
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
  for (const [k, v] of Object.entries(extra)) {
    el.setAttribute(k, v);
  }
}

export async function applyDynamicSeo(path = window.location.pathname) {
  if (path.startsWith("/admin") || path.startsWith("/account") || path.startsWith("/auth")) return;
  try {
    const res = await api.get(`/cms/seo-resolve?path=${encodeURIComponent(path)}`);
    const { redirect, meta } = res.data || {};
    if (redirect?.toPath && redirect.toPath !== path) {
      window.location.replace(redirect.toPath);
      return;
    }
    if (!meta) return;

    if (meta.title) document.title = meta.title;
    if (meta.language) document.documentElement.lang = meta.language;
    upsertMeta("name", "description", meta.description);
    upsertMeta("name", "robots", meta.robots);
    upsertLink("canonical", meta.canonicalUrl);

    upsertMeta("property", "og:title", meta.ogTitle);
    upsertMeta("property", "og:description", meta.ogDescription);
    upsertMeta("property", "og:image", meta.ogImage);
    upsertMeta("property", "og:image:alt", meta.ogImageAlt);
    upsertMeta("property", "og:url", meta.canonicalUrl);

    upsertMeta("name", "twitter:card", "summary_large_image");
    upsertMeta("name", "twitter:title", meta.twitterTitle);
    upsertMeta("name", "twitter:description", meta.twitterDescription);
    upsertMeta("name", "twitter:image", meta.twitterImage);

    const fav = meta.favicons || {};
    if (fav.svgUrl) upsertLink("icon", fav.svgUrl, { type: "image/svg+xml" });
    else if (fav.png32Url) upsertLink("icon", fav.png32Url, { type: "image/png", sizes: "32x32" });
    else if (fav.icoUrl) upsertLink("icon", fav.icoUrl);
    if (fav.appleTouchUrl) upsertLink("apple-touch-icon", fav.appleTouchUrl);

    if (Array.isArray(meta.jsonLd) && meta.jsonLd.length) {
      let ld = document.getElementById("sc-dynamic-ld");
      if (!ld) {
        ld = document.createElement("script");
        ld.id = "sc-dynamic-ld";
        ld.type = "application/ld+json";
        document.head.appendChild(ld);
      }
      ld.textContent = JSON.stringify(meta.jsonLd);
    }
  } catch {
    // Keep static HTML head defaults
  }
}
