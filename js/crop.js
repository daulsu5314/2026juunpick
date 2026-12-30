// 사진 위치·크기 조정
import { $, closable } from './dom.js';
import { loadPick, place, minZoom, defaultCrop } from './images.js';
import { state, setPick } from './store.js';
import { toast } from './dom.js';

const dlg = $('#crop'), frame = $('#crop-frame'), img = $('#crop-img'), range = $('#crop-zoom');
const MAX = 4;
const unfit = () => { if (crop.fit) crop = { x: 0.5, y: 0.5, z: lo }; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let id, crop, iw, ih, lo;

const size = () => [frame.clientWidth, frame.clientHeight];
function draw() {
  const r = place(iw, ih, ...size(), crop);
  Object.assign(img.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
  range.value = crop.fit ? 0 : Math.log(crop.z / lo) / Math.log(MAX / lo) * 100;
}
function pan(dx, dy) {
  unfit();
  const [fw, fh] = size(), r = place(iw, ih, fw, fh, crop);
  if (Math.abs(fw - r.w) > 0.5) crop.x = clamp(crop.x + dx / (fw - r.w), 0, 1);
  if (Math.abs(fh - r.h) > 0.5) crop.y = clamp(crop.y + dy / (fh - r.h), 0, 1);
}
// (px, py): 고정할 지점
function zoom(z, px, py) {
  unfit();
  const [fw, fh] = size(), a = place(iw, ih, fw, fh, crop);
  px ??= fw / 2; py ??= fh / 2;
  const u = (px - a.x) / a.w, v = (py - a.y) / a.h;
  crop.z = clamp(z, lo, MAX);
  const b = place(iw, ih, fw, fh, crop);
  crop.x = Math.abs(fw - b.w) > 0.5 ? clamp((px - u * b.w) / (fw - b.w), 0, 1) : 0.5;
  crop.y = Math.abs(fh - b.h) > 0.5 ? clamp((py - v * b.h) / (fh - b.h), 0, 1) : 0.5;
}

export async function openCrop(cat, [fw, fh], bg) {
  const p = state.picks[cat.id];
  if (!p) return;
  let source;
  try { source = await loadPick(p.item, p.index); } catch { toast('사진을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.'); return; }
  id = cat.id;
  crop = { ...p.crop };
  [iw, ih] = [source.naturalWidth, source.naturalHeight];
  lo = Math.min(minZoom(iw, ih, fw, fh), 0.999);
  img.src = source.src;
  frame.style.background = bg;
  frame.style.setProperty('--r', fw / fh);
  $('#crop-title').textContent = `${cat.label} 위치 조정`;
  dlg.showModal();
  draw();
}

export function initCrop() {
  closable(dlg);
  const pts = new Map();
  frame.addEventListener('pointerdown', e => { frame.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); });
  frame.addEventListener('pointermove', e => {
    const old = pts.get(e.pointerId);
    if (!old) return;
    const now = [e.clientX, e.clientY];
    if (pts.size === 1) pan(now[0] - old[0], now[1] - old[1]);
    else {
      const other = [...pts].find(([k]) => k !== e.pointerId)[1];
      const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
      const box = frame.getBoundingClientRect();
      zoom(crop.z * d(now, other) / d(old, other), (now[0] + other[0]) / 2 - box.left, (now[1] + other[1]) / 2 - box.top);
      pan((now[0] - old[0]) / 2, (now[1] - old[1]) / 2);
    }
    pts.set(e.pointerId, now);
    draw();
  });
  for (const t of ['pointerup', 'pointercancel']) frame.addEventListener(t, e => pts.delete(e.pointerId));
  frame.addEventListener('wheel', e => {
    e.preventDefault();
    const b = frame.getBoundingClientRect();
    zoom(crop.z * Math.exp(-e.deltaY / 500), e.clientX - b.left, e.clientY - b.top);
    draw();
  }, { passive: false });
  frame.addEventListener('keydown', e => {
    const s = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[e.key];
    if (s) { e.preventDefault(); pan(...s); draw(); }
  });
  range.addEventListener('input', () => { zoom(lo * (MAX / lo) ** (range.value / 100)); draw(); });
  $('#crop-all').addEventListener('click', () => { crop = { x: 0.5, y: 0.5, z: 1, fit: true }; draw(); });
  $('#crop-fill').addEventListener('click', () => { crop = defaultCrop(state.picks[id].item); draw(); });
  $('#crop-ok').addEventListener('click', () => { setPick(id, { ...state.picks[id], crop }); dlg.close(); });
  addEventListener('resize', () => { if (dlg.open) draw(); });
}
