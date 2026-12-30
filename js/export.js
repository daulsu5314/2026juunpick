// 저장 이미지 만들기: 바탕화면을 1600px 너비로 복제해 캔버스에 그립니다.
import { el } from './dom.js';
import { fill, fitMessage, relayout } from './slots.js';
import { paint } from './paint.js';
import { state } from './store.js';
import { applyLayout } from './desktop.js';

export class ExportError extends Error {}

// 불러오지 못한 사진이 있어도 나머지로 이미지를 만들고, 빠진 부문을 함께 돌려줍니다.
export async function renderPNG(desk, categories, { tall }) {
  const copy = desk.cloneNode(true);
  copy.removeAttribute('id');
  copy.classList.toggle('tall', tall);
  copy.classList.add('no-crt');
  copy.classList.remove('editing');
  copy.querySelectorAll('.window').forEach(w => { w.hidden = false; });
  applyLayout(copy, tall ? 'tall' : 'wide');
  // 편집용 버튼은 빼고 파일 이름만 남깁니다.
  copy.querySelectorAll('.menubar button, .menubar .spacer, .pet-bubble').forEach(n => n.remove());
  copy.querySelectorAll('.menubar').forEach(n => { if (!n.textContent.trim()) n.remove(); });
  copy.querySelectorAll('.empty').forEach(n => [...n.childNodes].forEach(k => k.nodeType === 3 && k.remove()));
  const nick = state.nick.trim();
  copy.querySelector('#nickname')?.replaceWith(el('div', { class: 'typed-name' }, nick || '\u00a0'));
  const msg = el('div', { class: 'typed' }, state.picks.message?.item.text || '');
  copy.querySelector('#quote')?.replaceWith(msg);

  const stage = el('div', { class: `export${tall ? ' is-tall' : ''}`, 'aria-hidden': 'true', style: `--desktop:${state.bg}` },
    el('div', { class: 'export-head' },
      el('div', { class: 't' }, el('img', { src: 'assets/profile.png', alt: '' }), el('span', {}, el('span', { class: 'year' }, '2026'), '쭈니결산')),
      el('div', { class: 'n' }, nick ? `${nick}의 2026` : '')),
    el('div', { class: 'monitor' }, copy));
  document.body.append(stage);
  try {
    const family = '"Pretendard Variable"', words = stage.textContent;
    const [failed] = await Promise.all([
      fill(copy, categories, state.picks),
      ...[300, 400, 500, 600, 700, 750, 800].map(w => document.fonts.load(`${w} 24px ${family}`, words).catch(() => {})),
      ...[...copy.querySelectorAll('img[src]')].map(i => i.decode().catch(() => {})),
    ]);
    fitMessage(msg, copy.clientWidth / 100);
    relayout(copy);

    const height = tall ? 2000 : Math.ceil(stage.scrollHeight + 48);
    // 가로 이미지는 글자가 작아 두 배(3200px)로 그리고, 기기 메모리가 부족하면 한 배로 다시 그립니다.
    let blob;
    for (const scale of tall ? [1] : [2, 1]) {
      const canvas = document.createElement('canvas');
      canvas.width = 1600 * scale;
      canvas.height = height * scale;
      const g = canvas.getContext('2d');
      if (!g) continue;
      g.scale(scale, scale);
      g.fillStyle = '#e9e9e7';
      g.fillRect(0, 0, 1600, height);
      paint(g, stage);
      if (state.crt) scanlines(g, stage, copy);
      blob = await new Promise((ok, no) => { try { canvas.toBlob(ok, 'image/png'); } catch (e) { no(e); } })
        .catch(() => { throw new ExportError('외부 이미지가 저장을 막고 있어요. 직접 추가한 콘텐츠를 다른 것으로 바꿔 주세요.'); });
      if (blob) break;
    }
    if (!blob) throw new ExportError('이미지를 만들지 못했어요. 다른 앱이나 탭을 닫고 다시 시도해 주세요.');
    return { file: new File([blob], tall ? '2026-쭈니결산.png' : '2026-쭈니결산-가로.png', { type: 'image/png' }), failed };
  } finally { stage.remove(); }
}

// 화면 질감. 사진과 영상 위에는 그리지 않아 원본 색을 지킵니다.
function scanlines(g, stage, copy) {
  const o = stage.getBoundingClientRect();
  const rect = n => { const r = n.getBoundingClientRect(); return [r.left - o.left, r.top - o.top, r.width, r.height]; };
  const [x, y, w, h] = rect(copy);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  for (const p of copy.querySelectorAll('.window:not([data-closed]) .pick[data-filled=true]')) g.rect(...rect(p));
  g.clip('evenodd');
  g.fillStyle = 'rgba(23,37,47,.06)';
  for (let a = y + 3; a < y + h; a += 4) g.fillRect(x, Math.round(a), w, 1.5);
  g.restore();
}

export function download(file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

export const canShareFile = file => !!navigator.canShare?.({ files: [file] });
