() => {
  const block = document.querySelector(".theme-mobile-app");
  if (!block) return { error: "not found" };
  const props = ["fontSize","fontWeight","color","lineHeight","letterSpacing","textAlign","margin","padding","backgroundColor","backgroundImage","display","gap","borderRadius","width","height","position","top","left","transform","opacity","zIndex","objectFit"];
  const out = { html: block.outerHTML };
  out.nodes = [...block.querySelectorAll("*")].map((el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const st = {};
    props.forEach((p) => { const v = cs[p]; if (v && v !== "none" && v !== "normal" && v !== "auto" && v !== "0px" && v !== "rgba(0, 0, 0, 0)") st[p] = v; });
    return { tag: el.tagName.toLowerCase(), cls: (el.className || "").toString().slice(0, 80), rect: { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y + scrollY) }, styles: st, text: el.children.length === 0 ? el.textContent.trim().slice(0, 80) : undefined };
  });
  return out;
}
