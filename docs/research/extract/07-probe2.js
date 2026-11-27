() => {
  const q = (s) => { try { return document.querySelector(s); } catch (e) { return null; } };
  const sections = {
    searchArea: "app-home",
  };
  const props = ["fontSize","fontWeight","color","lineHeight","letterSpacing","textTransform","backgroundColor","backgroundImage","padding","margin","width","height","display","alignItems","justifyContent","gap","borderRadius","border","boxShadow","position","top","left","right","bottom","zIndex","flexDirection","textAlign","opacity","gridTemplateColumns","transition"];
  const grab = (s) => {
    const el = q(s);
    if (!el) return { missing: s };
    const cs = getComputedStyle(el);
    const st = {};
    props.forEach((p) => { const v = cs[p]; if (v && v !== "none" && v !== "normal" && v !== "auto" && v !== "0px" && v !== "rgba(0, 0, 0, 0)") st[p] = v; });
    const r = el.getBoundingClientRect();
    return { tag: el.tagName.toLowerCase(), cls: (el.className || "").toString().slice(0, 80), rect: { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y + scrollY) }, styles: st, text: (el.innerText || "").replace(/\s+/g, " ").slice(0, 160), html: el.outerHTML.slice(0, 900) };
  };
  const out = {};
  const map = {
    referralIcon: ".referral-icon",
    referralText: ".referral-text",
    referralLink: ".referral-link",
    navUlRight: ".navbar-right",
    navItemHelp: ".navbar-right li:nth-child(3) a",
    manageBtn: "#openModalStart",
    logoLink: "a.navbar-brand-logo",
    heroTitleHtml: ".bp-cover__title",
    heroEyebrow: ".bp-cover__eyebrow",
    utabActive: ".uw-tab--active",
    tabActiveAfter: ".uw-tab--active span:last-child",
    tabBadge: ".uw-tab__badge",
    payLabel: ".bp-pay__label",
    popularLabel: ".bp-popular__label",
    fieldFromLabel: ".bp-field__label",
    uwSub: ".uw-sub",
    uwDate: ".uw-date__display",
    dateB: ".uw-date__display b",
    statH5: ".text-stats",
    statLabel: ".list-item h5.text-center",
    statP: ".list-item p.text-center",
    destTitle: ".banner-title",
    destSub: ".banner-subtitle",
    destBanner: ".change-city .banner",
    destBannerBg: ".change-city .banner-bg",
    destCityName: ".gZHeZX",
    promoPartnersTitle: ".theme-page-section-title",
    partnerLogo: ".partner-logo",
    footerSocial: ".theme-footer-brand-text",
    footerList: ".theme-footer-section-list",
    footerListItem: ".theme-footer-section-list li",
    appTitle: ".theme-mobile-app-title",
    appImg: ".image-app",
    appBtn: ".theme-mobile-app-btn",
    appSectionInner: ".theme-mobile-app",
  };
  for (const [k, s] of Object.entries(map)) out[k] = grab(s);
  return out;
}
