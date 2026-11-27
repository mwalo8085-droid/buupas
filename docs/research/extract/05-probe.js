() => {
  const sel = {
    navbar: "nav#main-nav",
    navbarInner: ".navbar-inner",
    logoImg: "a.navbar-brand-logo img",
    pdNav: "ul.pd-nav",
    pdNavLink: "ul.pd-nav li a",
    pdNavActive: "ul.pd-nav li.active a",
    rightNav: ".navbar-right",
    rightNavLink: ".navbar-right li a",
    manageBtn: ".navbar-right li a.headerAccount[href*=account], .navbar-right a.btn, .navbar-right .manage-account",
    heroSection: "section.bp-cover",
    heroArt: ".bp-cover__art",
    heroTitle: ".bp-cover__title",
    heroEyebrow: ".bp-cover__eyebrow",
    heroCopy: ".bp-cover__copy",
    dock: ".bp-dock",
    surface: ".bp-surface",
    tabs: ".uw-tabs",
    tab: ".uw-tab",
    tabActive: ".uw-tab--active",
    tabIcon: ".uw-tab__icon",
    tabBadge: ".uw-tab__badge",
    uwTint: ".uw-tint",
    caption: ".uw-caption",
    form: ".bp-form",
    bar: ".bp-bar",
    field: ".bp-field",
    fieldCity: ".bp-field--city",
    fieldLabel: ".bp-field__label",
    fieldContent: ".bp-field__content",
    fieldIcon: ".bp-field__icon",
    searchInput: ".theme-search-area-section-input",
    searchSection: ".theme-search-area-section",
    swap: ".bp-swap",
    addReturn: ".bp-add-return",
    submit: ".bp-submit",
    meta: ".bp-meta",
    popular: ".bp-popular",
    chip: ".bp-chip",
    payIcons: ".bp-meta img, .bp-pay img",
    promos: ".bp-promos",
    carousel: ".custom-carousel",
    carouselImg: ".carousel-img",
    promoText: ".banner-text-container",
    featureList: ".feature-list",
    featureItem: ".list-item",
    featureRow: ".list-item .row",
    featureH5: ".list-item h5",
    featureP: ".list-item p",
    partnersWrap: ".sticky-parent",
    partnersHeaderH: ".theme-page-section-header h2, .theme-page-section-header h3",
    partnersSub: ".theme-page-section-subtitle",
    partnerCol: ".theme-about-us-section-gallery .col-xs-3",
    partnerCell: ".theme-about-us-section-gallery .col-xs-3 > *",
    destSection: ".theme-page-section-buupass",
    destHeading: ".destinationHeading",
    destSub: ".theme-page-section-header p",
    destCard: ".banner-bg",
    destCaption: ".banner-caption",
    destTitle: ".banner-title, .banner-caption h3, .banner-title-wrap",
    statsWrap: ".theme-page-section-sm",
    appSection: ".theme-hero-area.theme-page-section",
    appBlock: ".theme-mobile-app",
    operatorNav: "nav.operator-links",
    operatorLabel: ".operator-links__label",
    operatorLink: ".operator-links__link",
    footerWrap: ".theme-footer",
    footerLogo: ".theme-footer img",
    footerHeading: ".theme-footer h5, .theme-footer h4",
    footerLink: ".theme-footer a",
    body: "body",
  };
  const props = ["fontSize","fontWeight","fontFamily","lineHeight","letterSpacing","color","textTransform","backgroundColor","backgroundImage","padding","margin","width","height","maxWidth","display","flexDirection","justifyContent","alignItems","gap","gridTemplateColumns","borderRadius","border","borderTop","borderLeft","boxShadow","position","top","left","right","bottom","zIndex","opacity","transition","textAlign","overflow","objectFit","backgroundSize","backgroundPosition","flexWrap","columnGap"];
  const out = {};
  for (const [name, s] of Object.entries(sel)) {
    let el = null;
    try { el = document.querySelector(s); } catch (e) {}
    if (!el) { out[name] = { missing: true, selector: s }; continue; }
    const cs = getComputedStyle(el);
    const st = {};
    props.forEach((p) => { const v = cs[p]; if (v && v !== "none" && v !== "normal" && v !== "auto" && v !== "0px" && v !== "rgba(0, 0, 0, 0)") st[p] = v; });
    const r = el.getBoundingClientRect();
    out[name] = { selector: s, tag: el.tagName.toLowerCase(), cls: (el.className || "").toString().slice(0, 90), rect: { w: Math.round(r.width), h: Math.round(r.height), y: Math.round(r.y + scrollY), x: Math.round(r.x) }, styles: st, text: (el.innerText || "").replace(/\s+/g, " ").slice(0, 300) };
  }
  return out;
}
