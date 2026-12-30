// 이미지 주소 고르기와 불러오기. 모든 원격 이미지는 같은 도메인 경로(/zip, /yt)로 받아
// 캔버스 저장이 막히지 않습니다.
import { YT } from './data.js';

export function sources(item, index = 0) {
  if (item.images?.length) return [item.images[index] || item.images[0]];
  if (!item.yt) return [];
  const f = n => `${YT}${item.yt}/${n}.jpg`;
  return item.vertical
    ? [f('oardefault'), f('oar2'), f('maxresdefault'), f('hqdefault')]
    : [f('maxresdefault'), f('sddefault'), f('hqdefault')];
}

export function thumbOf(item) {
  if (item.thumb) return item.thumb;
  if (item.yt) return `${YT}${item.yt}/${item.vertical ? 'hqdefault' : 'mqdefault'}.jpg`;
  return item.images?.[0] || '';
}

const loaded = new Map();
function one(url) {
  if (!loaded.has(url)) {
    const p = new Promise((ok, no) => {
      const img = new Image();
      const t = setTimeout(() => no(new Error('timeout')), 20000);
      img.onload = () => {
        clearTimeout(t);
        // 유튜브는 없는 썸네일에 120×90 회색 그림을 돌려줍니다.
        if (url.startsWith(YT) && img.naturalWidth <= 120) no(new Error('missing')); else ok(img);
      };
      img.onerror = () => { clearTimeout(t); no(new Error('load')); };
      img.src = url;
    });
    p.catch(() => loaded.delete(url));
    loaded.set(url, p);
  }
  return loaded.get(url);
}

export async function loadPick(item, index) {
  let err = new Error('no image');
  for (const url of sources(item, index)) {
    try { return await one(url); } catch (e) { err = e; }
  }
  throw err;
}

// 칸 안에서 이미지가 놓일 자리. crop = {x, y: 0~1 정렬, z: 채우기 대비 배율}
export function place(iw, ih, fw, fh, crop) {
  if (crop.fit) { // 화면 맞춤: 전체가 보이게
    const s = Math.min(fw / iw, fh / ih);
    return { x: (fw - iw * s) / 2, y: (fh - ih * s) / 2, w: iw * s, h: ih * s };
  }
  const cover = Math.max(fw / iw, fh / ih);
  const s = cover * crop.z;
  const w = iw * s, h = ih * s;
  return { x: (fw - w) * crop.x, y: (fh - h) * crop.y, w, h };
}
export const minZoom = (iw, ih, fw, fh) => Math.min(fw / iw, fh / ih) / Math.max(fw / iw, fh / ih);
export const defaultCrop = item => ({ x: 0.5, y: item.type === 'photo' ? 0.3 : 0.5, z: 1 });

// 직접 올린 사진은 기기 안에서만 쓰이도록 줄여서 data URL로 보관합니다.
export async function shrinkFile(file, max = 1400) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * s);
    c.height = Math.round(img.naturalHeight * s);
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.9);
  } finally { URL.revokeObjectURL(url); }
}
