() => {
  const inputs = [...document.querySelectorAll("input")].map((i) => {
    const r = i.getBoundingClientRect();
    const cs = getComputedStyle(i);
    return { placeholder: i.placeholder, w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y + scrollY), fontSize: cs.fontSize, color: cs.color, fontWeight: cs.fontWeight, visibility: cs.visibility, display: cs.display, parentCls: (i.parentElement?.className || "").slice(0, 60) };
  }).filter((i) => i.w > 0);
  const grab = (s) => { const el = document.querySelector(s); if (!el) return { missing: s }; const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y + scrollY), bg: cs.backgroundColor, border: cs.border, borderLeft: cs.borderLeft, radius: cs.borderRadius, fontSize: cs.fontSize, color: cs.color, fontWeight: cs.fontWeight, text: el.innerText?.slice(0, 60) }; };
  return {
    inputs,
    divider: grab(".bp-divider"),
    fieldFrom: grab(".bp-field--city .bp-field__content"),
    swap: grab(".bp-swap"),
    tabUnderline: grab(".uw-tab--active::after"),
    badge: grab(".uw-tab__badge"),
    surface: grab(".bp-surface"),
    submitWrap: grab(".bp-form"),
    searchBtn: grab(".bp-submit"),
    navBlogSub: [...document.querySelectorAll(".navbar-right .headerAccount")].map((a) => a.innerText.replace(/\n/g, " | ")),
    headerCenterSubs: [...document.querySelectorAll(".navbar-right li")].map((l) => l.innerText.replace(/\n/g, " | ")),
    logoW: grab("a.navbar-brand-logo img"),
  };
}
