() => {
  const sel = {
    header: "header.sitewide-header",
    hero: "section.bp-cover",
    dock: "div.bp-dock",
    promos: "section.bp-promos",
    features: "div.theme-page-section:has(div.feature-list)",
    partners: "div.col-md-12.text-center",
    destinations: "div.theme-page-section-buupass",
    stats: "div.theme-page-section-sm",
    appDownload: "div.theme-hero-area.theme-page-section.theme-page-section-buupass",
    operatorLinks: "nav.operator-links",
    footer: "app-footer",
  };
  const out = {};
  for (const [k, s] of Object.entries(sel)) {
    let el = null;
    try { el = document.querySelector(s); } catch (e) { el = null; }
    out[k] = el ? el.outerHTML : null;
  }
  out._css = [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => l.href);
  out._bodyFont = getComputedStyle(document.body).fontFamily;
  return out;
}
