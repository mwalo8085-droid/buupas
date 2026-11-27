() => {
  const props = ['fontSize','fontWeight','fontFamily','lineHeight','letterSpacing','color','textTransform','textDecoration','backgroundColor','background','padding','paddingTop','paddingRight','paddingBottom','paddingLeft','marginTop','marginBottom','marginLeft','marginRight','width','height','maxWidth','minHeight','display','flexDirection','justifyContent','alignItems','gap','gridTemplateColumns','borderRadius','border','borderTop','borderBottom','boxShadow','overflow','position','top','right','bottom','left','zIndex','opacity','transform','transition','objectFit','textAlign','whiteSpace','backgroundImage','backgroundSize','backgroundPosition','flex','flexWrap','fontStyle','columnGap','rowGap','textShadow','letterSpacing'];
  const sections = {
    header: 'header, .theme-header, .MainView > :first-child',
    hero: 'section.bp-cover',
    heroBody: 'div.theme-hero-area-body',
    dock: 'div.bp-dock',
    dockSurface: 'div.bp-surface',
    promos: 'section.bp-promos',
    features: 'div.feature-list',
    partners: '.theme-about-us-section-body, div.col-md-12.text-center',
    partnersHeader: '2',
    destinations: '.theme-page-section-buupass',
    stats: '.theme-page-section-sm',
    appDownload: '.theme-hero-area.theme-page-section.theme-page-section-buupass, div.theme-hero-area:has(.col-md-offset-1)',
    operatorLinks: 'nav.operator-links',
    footer: 'app-footer',
  };
  function styles(el) {
    const cs = getComputedStyle(el);
    const o = {};
    props.forEach((p) => { const v = cs[p]; if (v && v !== 'none' && v !== 'normal' && v !== 'auto' && v !== '0px' && v !== 'rgba(0, 0, 0, 0)' && v !== '0s') o[p] = v; });
    return o;
  }
  function walk(el, d, maxDepth) {
    const r = el.getBoundingClientRect();
    const node = {
      tag: el.tagName.toLowerCase(),
      cls: (el.className || '').toString().slice(0, 120),
      rect: { w: Math.round(r.width), h: Math.round(r.height), y: Math.round(r.y + scrollY), x: Math.round(r.x) },
      styles: styles(el),
    };
    if (el.tagName === 'IMG') node.img = { src: el.currentSrc || el.src, alt: el.alt, w: el.naturalWidth, h: el.naturalHeight };
    if (el.children.length === 0) node.text = (el.textContent || '').trim();
    if (d < maxDepth) node.children = [...el.children].slice(0, 60).map((c) => walk(c, d + 1, maxDepth));
    return node;
  }
  const out = {};
  const resolve = (sel) => {
    try { return document.querySelector(sel); } catch (e) { return null; }
  };
  Object.entries(sections).forEach(([name, sel]) => {
    if (sel === '2') return;
    const el = resolve(sel);
    if (!el) { out[name] = null; return; }
    out[name] = { innerText: (el.innerText || '').trim().slice(0, 3000), tree: walk(el, 0, 6) };
  });
  // all SVGs on page (dedup by outerHTML)
  const svgs = [...new Set([...document.querySelectorAll('svg')].map((s) => s.outerHTML))];
  out._svgs = svgs;
  out._headerHtml = (document.querySelector('.theme-header') || document.querySelector('header'))?.outerHTML?.slice(0, 8000) || null;
  return out;
}
