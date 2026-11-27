() => {
  const depthLimit = 7;
  const root = document.querySelector('app-home') || document.querySelector('app-root');
  const rows = [];
  const walk = (el, d, path) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    rows.push({
      path,
      d,
      tag: el.tagName.toLowerCase(),
      cls: (el.className || '').toString().slice(0, 120),
      rect: { w: Math.round(r.width), h: Math.round(r.height), y: Math.round(r.y + scrollY), x: Math.round(r.x) },
      bg: cs.backgroundColor,
      bgImg: cs.backgroundImage !== 'none' ? cs.backgroundImage.slice(0, 160) : undefined,
      pad: cs.padding,
      fs: cs.fontSize + '/' + cs.fontWeight,
      color: cs.color,
      radius: cs.borderRadius !== '0px' ? cs.borderRadius : undefined,
      text: el.children.length === 0 ? (el.textContent || '').trim().slice(0, 100) : undefined,
    });
    if (d < depthLimit) [...el.children].forEach((c, i) => walk(c, d + 1, path + '/' + i));
  };
  [...root.children].forEach((c, i) => walk(c, 0, String(i)));
  return rows.filter((r) => r.rect.h > 24);
}
