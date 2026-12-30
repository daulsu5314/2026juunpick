// 화면의 HTML을 그대로 캔버스에 옮겨 그립니다. 이 사이트에서 쓰는 스타일만 다룹니다.
const px = v => parseFloat(v) || 0;
const seen = c => c && c !== 'transparent' && !/, 0\)$/.test(c);

function shadows(v) {
  return v === 'none' ? [] : v.split(/,(?![^(]*\))/).map(s => {
    const color = s.match(/(rgba?|color)\([^)]*\)|#\w+/)[0];
    const [x, y, blur] = s.replace(color, '').match(/-?[\d.]+px/g).map(px);
    return { color, x, y, blur, inset: /inset/.test(s) };
  });
}

function boxOf(g, cs, x, y, w, h) {
  const sh = shadows(cs.boxShadow);
  for (const s of sh.filter(s => !s.inset)) {
    g.save();
    if (s.blur) { g.shadowColor = s.color; g.shadowBlur = s.blur; g.shadowOffsetX = s.x; g.shadowOffsetY = s.y; g.fillStyle = cs.backgroundColor; g.fillRect(x, y, w, h); }
    else { g.fillStyle = s.color; g.fillRect(x + s.x, y + s.y, w, h); }
    g.restore();
  }
  if (seen(cs.backgroundColor)) { g.fillStyle = cs.backgroundColor; g.fillRect(x, y, w, h); }
  const b = ['Top', 'Right', 'Bottom', 'Left'].map(k => [px(cs[`border${k}Width`]), cs[`border${k}Color`], cs[`border${k}Style`]]);
  const [t, r, bo, l] = b.map(v => (v[2] === 'none' ? 0 : v[0]));
  if (b[0][2] === 'dotted' && t) {
    g.save(); g.strokeStyle = b[0][1]; g.lineWidth = t; g.setLineDash([t * 2, t * 2]); g.strokeRect(x + t / 2, y + t / 2, w - t, h - t); g.restore();
  } else {
    const side = (n, c, pts) => { if (!n || !seen(c)) return; g.fillStyle = c; g.beginPath(); pts.forEach(([a, d], i) => (i ? g.lineTo(a, d) : g.moveTo(a, d))); g.fill(); };
    side(t, b[0][1], [[x, y], [x + w, y], [x + w - r, y + t], [x + l, y + t]]);
    side(l, b[3][1], [[x, y], [x + l, y + t], [x + l, y + h - bo], [x, y + h]]);
    side(bo, b[2][1], [[x, y + h], [x + l, y + h - bo], [x + w - r, y + h - bo], [x + w, y + h]]);
    side(r, b[1][1], [[x + w, y], [x + w, y + h], [x + w - r, y + h - bo], [x + w - r, y + t]]);
  }
  const ix = x + l, iy = y + t, iw = w - l - r, ih = h - t - bo;
  for (const s of sh.filter(s => s.inset && !s.blur).reverse()) {
    g.fillStyle = s.color;
    if (s.x > 0) g.fillRect(ix, iy, s.x, ih);
    if (s.x < 0) g.fillRect(ix + iw + s.x, iy, -s.x, ih);
    if (s.y > 0) g.fillRect(ix, iy, iw, s.y);
    if (s.y < 0) g.fillRect(ix, iy + ih + s.y, iw, -s.y);
  }
  return [ix, iy, iw, ih];
}

function textOf(g, node, cs, ox, oy, limit) {
  const str = node.textContent;
  if (!str.trim()) return;
  g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  const range = document.createRange();
  // 글자마다 실제 위치를 재서 줄을 나눕니다.
  const lines = [];
  let i = 0;
  for (const ch of str) {
    range.setStart(node, i);
    range.setEnd(node, i += ch.length);
    const r = range.getClientRects()[0];
    if (!r || !r.width || /\n/.test(ch)) continue;
    const top = Math.round(r.top), cur = lines[lines.length - 1];
    if (cur && Math.abs(cur.top - top) < 3) { cur.text += ch; cur.xs.push(r.left); cur.right = r.right; }
    else lines.push({ text: ch, top, y: r.top, h: r.height, x: r.left, xs: [r.left], right: r.right });
  }
  const spaced = cs.letterSpacing !== 'normal' && px(cs.letterSpacing) !== 0;
  const m = g.measureText('가A');
  const up = m.fontBoundingBoxAscent ?? px(cs.fontSize) * 0.88, down = m.fontBoundingBoxDescent ?? px(cs.fontSize) * 0.22;
  const draw = (dx, dy, color) => {
    g.fillStyle = color;
    for (const l of lines) {
      const y = l.y - oy + (l.h - up - down) / 2 + up + dy;
      if (spaced) { [...l.text].forEach((c, k) => g.fillText(c, l.xs[k] - ox + dx, y)); continue; }
      let t = l.text;
      if (limit && l.right > limit + 1) {
        const ch = [...t];
        while (ch.length && l.x + g.measureText(ch.join('') + '…').width > limit) ch.pop();
        t = ch.join('').trimEnd() + '…';
      }
      g.fillText(t, l.x - ox + dx, y);
    }
  };
  if (cs.textShadow !== 'none') { const s = shadows(cs.textShadow)[0]; draw(s.x, s.y, s.color); }
  draw(0, 0, cs.color);
}

export function paint(g, root) {
  const o = root.getBoundingClientRect(), ox = o.left, oy = o.top;
  const walk = node => {
    const cs = getComputedStyle(node);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    const r = node.getBoundingClientRect(), x = r.left - ox, y = r.top - oy;
    if (node.tagName === 'IMG') {
      if (!node.naturalWidth || !r.width) return;
      g.imageSmoothingEnabled = cs.imageRendering !== 'pixelated' || node.naturalWidth > r.width;
      g.imageSmoothingQuality = 'high';
      let [w, h] = [r.width, r.height];
      if (cs.objectFit === 'contain') { const s = Math.min(w / node.naturalWidth, h / node.naturalHeight); [w, h] = [node.naturalWidth * s, node.naturalHeight * s]; }
      g.drawImage(node, x + (r.width - w) / 2, y + (r.height - h) / 2, w, h);
      return;
    }
    const inner = boxOf(g, cs, x, y, r.width, r.height);
    const cut = cs.overflowX === 'hidden';
    if (cut) { g.save(); g.beginPath(); g.rect(...inner); g.clip(); }
    const limit = cs.textOverflow === 'ellipsis' ? ox + inner[0] + inner[2] - px(cs.paddingRight) : 0;
    const kids = [...node.childNodes].filter(k => k.nodeType === 1 || k.nodeType === 3);
    const zOf = k => (k.nodeType === 1 ? parseInt(getComputedStyle(k).zIndex, 10) || 0 : 0);
    if (node.classList.contains('screen')) kids.sort((a, b) => zOf(a) - zOf(b));
    for (const k of kids) k.nodeType === 3 ? textOf(g, k, cs, ox, oy, limit) : walk(k);
    if (cut) g.restore();
  };
  walk(root);
}
