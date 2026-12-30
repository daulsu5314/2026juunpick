// 고른 콘텐츠를 창 안에 넣기 (화면과 저장용 복제본이 함께 사용)
import { loadPick, place } from './images.js';
import { prettyDate } from './data.js';

const shape = new WeakMap(); // 이미지 → 원본 크기와 자르기

export function relayout(root) {
  for (const img of root.querySelectorAll('.pick[data-filled=true] img.media')) {
    const s = shape.get(img), box = img.parentElement;
    if (!s || !box.clientWidth) continue;
    const [fw, fh] = [box.clientWidth, box.clientHeight];
    const r = place(s.w, s.h, fw, fh, s.crop);
    Object.assign(img.style, { inset: 'auto', left: r.x / fw * 100 + '%', top: r.y / fh * 100 + '%', width: r.w / fw * 100 + '%', height: r.h / fh * 100 + '%' });
  }
}

// 글 길이에 맞춰 글자 크기를 키웁니다.
export function fitMessage(node, cqw) {
  const box = node.parentElement;
  if (!node.clientWidth) return;
  const room = box.clientHeight - parseFloat(getComputedStyle(box).paddingTop) * 2;
  const text = node.value ?? node.textContent;
  const probe = document.createElement('div');
  probe.className = 'typed';
  probe.style.cssText = `position:absolute;visibility:hidden;left:0;top:0;width:${node.clientWidth}px;height:auto`;
  probe.textContent = text;
  // 짧은 낱말이 줄 끝에서 쪼개지지 않는 크기를 고릅니다. 'ㅋㅋㅋ'처럼 긴 말은 나뉘어도 됩니다.
  const word = document.createElement('div');
  word.className = 'typed';
  word.style.cssText = 'position:absolute;visibility:hidden;left:0;top:0;width:max-content;height:auto;white-space:pre';
  word.textContent = text.split(/\s+/).filter(w => [...w].length <= 9).join('\n');
  box.append(probe, word);
  let size = 1.6;
  if (text.trim()) for (size of [3.9, 3.4, 2.9, 2.5, 2.1, 1.8, 1.6, 1.4, 1.2, 1.05, .92, .8, .7, .62, .54]) {
    probe.style.fontSize = word.style.fontSize = size * cqw + 'px';
    if (probe.offsetHeight <= room && word.offsetWidth <= node.clientWidth) break;
  }
  probe.remove();
  word.remove();
  node.style.setProperty('--msg', size + 'cqw');
}

// 반환값: 불러오지 못한 부문
export async function fill(root, categories, picks) {
  const failed = [];
  await Promise.all(categories.filter(c => c.type !== 'text').map(async c => {
    const btn = root.querySelector(`[data-pick="${c.id}"]`);
    if (!btn) return;
    const p = picks[c.id], img = btn.querySelector('img.media');
    const label = p ? p.item.title || p.item.source || '직접 추가' : '파일 없음';
    root.querySelectorAll(`[data-name="${c.id}"]`).forEach(n => { n.textContent = p ? label : n.dataset.empty || label; });
    root.querySelectorAll(`[data-date="${c.id}"]`).forEach(n => {
      n.textContent = p?.item.date ? prettyDate(p.item.date).slice(5) : n.classList.contains('date') ? '--:--' : '';
    });
    btn.setAttribute('aria-label', `${c.name} ${p ? '바꾸기' : '고르기'}`);
    const key = p ? `${p.item.id}|${p.index}` : '';
    btn.dataset.key = key;
    if (!p) { btn.dataset.filled = 'false'; img.removeAttribute('src'); return; }
    if (p.item.id.startsWith('song:') && !p.item.yt) { // 표지 없는 노래: 아이콘과 제목만
      btn.dataset.filled = 'false';
      img.removeAttribute('src');
      return;
    }
    try {
      const src = await loadPick(p.item, p.index);
      if (btn.dataset.key !== key) return;
      img.crossOrigin = 'anonymous';
      if (img.src !== src.src) img.src = src.src;
      await img.decode().catch(() => {});
      shape.set(img, { w: src.naturalWidth, h: src.naturalHeight, crop: p.crop });
      btn.dataset.filled = 'true';
    } catch {
      if (btn.dataset.key !== key) return;
      failed.push(c);
      btn.dataset.filled = 'false';
      root.querySelectorAll(`[data-name="${c.id}"]`).forEach(n => { n.textContent = '불러오지 못했어요'; });
    }
  }));
  relayout(root);
  return failed;
}
