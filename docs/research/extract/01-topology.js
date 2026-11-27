() => {
  const out = { url: location.href, title: document.title, scrollHeight: document.documentElement.scrollHeight };

  // Fonts actually used
  const fontCount = new Map();
  document.querySelectorAll('body *').forEach((el) => {
    const cs = getComputedStyle(el);
    const key = cs.fontFamily + '|' + cs.fontWeight + '|' + cs.fontSize;
    fontCount.set(key, (fontCount.get(key) || 0) + 1);
  });
  out.fonts = [...fontCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, n]) => ({ key: k, n }));

  // Colors by frequency
  const colorCount = new Map();
  document.querySelectorAll('body *').forEach((el) => {
    const cs = getComputedStyle(el);
    [cs.color, cs.backgroundColor, cs.borderTopColor].forEach((c) => {
      if (!c || c === 'rgba(0, 0, 0, 0)' || c === 'transparent') return;
      colorCount.set(c, (colorCount.get(c) || 0) + 1);
    });
  });
  out.colors = [...colorCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([c, n]) => ({ c, n }));

  // Top-level page sections
  const root = document.querySelector('app-root') || document.body;
  const walk = (el, depth, path) => {
    const r = el.getBoundingClientRect();
    return {
      path,
      tag: el.tagName.toLowerCase(),
      cls: (el.className || '').toString().slice(0, 160),
      id: el.id || undefined,
      rect: { x: Math.round(r.x), y: Math.round(r.y + scrollY), w: Math.round(r.width), h: Math.round(r.height) },
      bg: getComputedStyle(el).backgroundColor,
      text: el.children.length === 0 ? (el.textContent || '').trim().slice(0, 120) : (el.textContent || '').trim().slice(0, 90),
      kids: depth > 0 || r.height < 40 ? [] : [...el.children].slice(0, 30).map((c, i) => walk(c, depth + 1, path + '/' + i)),
    };
  };
  out.topology = [...root.children].map((c, i) => walk(c, 0, String(i)));

  out.favicons = [...document.querySelectorAll('link[rel*="icon"], link[rel="manifest"], meta[property^="og:"]')].map((l) => ({
    tag: l.tagName, rel: l.getAttribute('rel'), property: l.getAttribute('property'), href: l.getAttribute('href') || l.getAttribute('content'),
  }));

  out.assets = {
    images: [...document.querySelectorAll('img')].map((i) => ({ src: i.currentSrc || i.src, alt: i.alt, w: i.naturalWidth, h: i.naturalHeight, cls: (i.className || '').toString().slice(0, 60) })),
    videos: [...document.querySelectorAll('video')].map((v) => ({ src: v.src || v.querySelector('source')?.src, poster: v.poster })),
    bgImages: [...document.querySelectorAll('body *')].map((el) => ({ el: el.tagName + '.' + (el.className || '').toString().split(' ')[0], bg: getComputedStyle(el).backgroundImage })).filter((o) => o.bg && o.bg !== 'none'),
    svgCount: document.querySelectorAll('svg').length,
  };
  return out;
}
