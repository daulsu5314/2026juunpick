import { $, el, toast, closable } from './dom.js';
import { loadConfig, prettyDate } from './data.js';
import { state, subscribe, commit, reset, setPick, clearPick } from './store.js';
import { desk, initDesktop, arrange, focus, syncDesktop, isClosed } from './desktop.js';
import { initPet, petProgress } from './pet.js';
import { fill, relayout, fitMessage } from './slots.js';
import { initPicker, openPicker } from './picker.js';
import { initCrop, openCrop } from './crop.js';
import { renderPNG, download, canShareFile, ExportError } from './export.js';

const config = await loadConfig().catch(() => null);
if (!config) {
  $('#lead').textContent = '화면을 불러오지 못했어요. 새로고침해 주세요.';
  throw new Error('config');
}
const categories = config.categories.filter(c => !c.hidden);
const byId = new Map(categories.map(c => [c.id, c]));
const slotOf = id => (id === 'message' ? $('#quote') : desk.querySelector(`[data-pick="${id}"]`));
// 지운 창에 있는 부문은 개수와 저장 이미지에서 뺍니다.
const live = () => categories.filter(c => !isClosed(slotOf(c.id).closest('.window')));
const isTall = () => desk.classList.contains('tall');

// 빠진 부문은 창에서 지우고, 새로 추가된 부문은 기본 창을 만들어 줍니다.
for (const slot of [...desk.querySelectorAll('[data-pick]'), $('#quote')]) {
  if (byId.has(slot.dataset.pick || 'message')) continue;
  const w = slot.closest('.window');
  (slot.closest('.fileitem, .clip') || w).remove();
  if (w.isConnected && !w.querySelector('[data-pick], #quote')) w.remove();
}
const extra = [];
categories.filter(c => !slotOf(c.id)).forEach((c, i) => {
  const icon = c.type === 'photo' ? 'photo' : 'video';
  const w = el('section', { class: 'window extra' },
    el('div', { class: 'titlebar' }, el('img', { class: 'mini', src: `assets/${icon}.png`, alt: '' }), el('span', { class: 'label' }, c.name),
      el('span', { class: 'btns' }, el('button', { type: 'button', class: 'win-button', 'aria-label': `${c.name} 창 최소화` }, '–'),
        el('button', { type: 'button', class: 'win-button close', 'aria-label': `${c.name} 창 지우기` }, '×'))),
    el('div', { class: 'body' }, el('button', { type: 'button', class: 'pick' },
      el('span', { class: 'empty' }, el('img', { class: 'bigicon', src: `assets/${icon}.png`, alt: '' }), '열기'), el('img', { class: 'media', alt: '' }))));
  w.dataset.window = c.id;
  w.querySelector('.pick').dataset.pick = c.id;
  const [l, t, ww, h] = c.frame || [24 + i * 5, 24 + i * 5, 30, 34]; // 화면 대비 %
  w.style.cssText = `--l:${l}%;--t:${t}%;--w:${ww}%;--h:${h}%`;
  desk.querySelector('.pet-zone').before(w);
  extra.push([c.id, c.label, icon]);
});

initDesktop(extra);
initPet();
const adjust = c => {
  const box = slotOf(c.id);
  openCrop(c, [box.clientWidth, box.clientHeight], getComputedStyle(box).backgroundColor);
};
initPicker(config, adjust);
initCrop();

const open = id => { focus(slotOf(id).closest('.window')); openPicker(byId.get(id)); };
desk.addEventListener('click', e => {
  if (desk.classList.contains('editing')) return;
  const t = e.target.closest('[data-pick], [data-open], [data-clear], [data-move], [data-fit], [data-play]');
  if (!t) return;
  const d = t.dataset;
  if (d.pick || d.open) return open(d.pick || d.open);
  const id = d.clear || d.move || d.fit || d.play, p = state.picks[id];
  if (d.play) return p?.item.link ? window.open(p.item.link, '_blank', 'noopener') : open(id);
  if (!p) return toast('먼저 파일을 열어 주세요');
  if (d.clear) clearPick(id);
  if (d.move && !p.item.yt && !p.item.images.length) return toast('표지가 없는 노래예요');
  if (d.move) adjust(byId.get(id));
  if (d.fit) setPick(id, { ...p, crop: { x: 0.5, y: 0.3, z: 1, fit: !p.crop.fit } });
});

// 댓글은 창에서 바로 적습니다. 세로 화면은 글자가 작아 입력창을 따로 엽니다.
const quote = $('#quote'), nick = $('#nickname'), nick2 = $('#nick2');
quote?.addEventListener('input', () => {
  const text = quote.value;
  if (!text.trim()) return clearPick('message');
  const old = state.picks.message?.item || {};
  setPick('message', { index: 0, crop: { x: 0.5, y: 0.5, z: 1 }, item: { id: `txt:${text}`, type: 'text', title: '', date: old.date || '', source: '위버스', link: '', yt: '', images: [], tags: [], thumb: '', text } });
});
for (const n of [quote, nick]) n?.addEventListener('pointerdown', e => {
  if (!isTall() || desk.classList.contains('editing')) return;
  e.preventDefault();
  if (n === quote) open('message'); else nick2.focus();
});
for (const n of [nick, nick2]) n?.addEventListener('input', () => commit({ nick: n.value }));

// 모바일용 목록
const rows = new Map();
for (const c of categories) {
  const value = el('span', { class: 'val' });
  const move = el('button', { type: 'button', class: 'row-move', onclick: () => adjust(c), 'aria-label': `${c.name} 위치 조정` }, '위치');
  const icon = c.icon ? c.icon : c.type === 'text' ? 'chat' : c.type === 'photo' ? 'photo' : (c.ratio || 1) < 1 ? 'clips' : 'video';
  rows.set(c.id, { value, move });
  $('#list').append(el('li', {}, el('button', { type: 'button', class: 'row-pick', onclick: () => open(c.id) }, el('img', { src: `assets/${icon}.png`, alt: '' }), el('b', {}, c.label), value), move));
}

const COLORS = [['회보라', '#827b99'], ['청록', '#236e77'], ['네이비', '#3b5978'], ['회청색', '#65778a'], ['올리브', '#637b6c'], ['핑크', '#b98a9c']];
for (const [name, c] of COLORS) {
  const b = el('button', { type: 'button', class: 'swatch', 'aria-label': name, title: name, onclick: () => commit({ bg: c }) });
  b.style.setProperty('--s', c);
  b.dataset.c = c;
  $('#swatches').append(b);
}
$('#crt').addEventListener('change', e => commit({ crt: e.target.checked }));

function refresh() {
  syncDesktop();
  const now = live(), n = now.filter(c => state.picks[c.id]).length, max = now.length;
  $('#count2').textContent = `${n} / ${max}`;
  $('#bar').max = max || 1;
  $('#bar').value = n;
  for (const i of [nick, nick2]) if (i && i.value !== state.nick) i.value = state.nick;
  const text = state.picks.message?.item.text || '';
  if (quote && quote.value !== text) quote.value = text;
  if (quote) fitMessage(quote, desk.clientWidth / 100);
  const bg = COLORS.some(c => c[1] === state.bg) ? state.bg : COLORS[0][1];
  desk.style.setProperty('--desktop', bg);
  document.querySelectorAll('.swatch').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.c === bg)));
  desk.classList.toggle('no-crt', !state.crt);
  $('#crt').checked = state.crt;
  for (const c of categories) {
    const p = state.picks[c.id], { value, move } = rows.get(c.id);
    value.textContent = p ? p.item.text || p.item.title || prettyDate(p.item.date) || '직접 추가' : '고르기';
    value.classList.toggle('on', !!p);
    const off = !now.includes(c);
    value.closest('li').classList.toggle('closed', off);
    if (off) { value.textContent = '지운 창 다시 열기'; value.classList.remove('on'); }
    move.hidden = off || !p || !!p.item.text || (!p.item.yt && !p.item.images.length);
  }
  petProgress(n, max);
  fill(desk, categories, state.picks);
}
subscribe(refresh);
refresh();
document.fonts.ready.then(() => quote && fitMessage(quote, desk.clientWidth / 100));
new ResizeObserver(() => { relayout(desk); if (quote) fitMessage(quote, desk.clientWidth / 100); }).observe(desk);

const erase = $('#erase');
closable(erase);
$('#reset').addEventListener('click', () => erase.showModal());
$('#erase-ok').addEventListener('click', () => { reset(); arrange(); erase.close(); });

// 저장·공유
const result = $('#result');
closable(result);
let file, url;
async function make(tall) {
  file = await renderPNG(desk, live(), { tall });
  if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(file);
  $('#result-img').src = url;
  $('#share').hidden = !canShareFile(file);
}
const explain = e => {
  toast(e instanceof ExportError ? e.message : '이미지를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.');
  if (!(e instanceof ExportError)) console.error(e);
};
const emptyOnes = () => live().filter(c => !state.picks[c.id]);
async function busy(run) {
  if (emptyOnes().length === live().length) { toast('먼저 창을 눌러 올해의 주은이를 채워 주세요'); return; }
  const btns = [...document.querySelectorAll('.save, .share')];
  btns.forEach(b => { b.disabled = true; });
  try { await run(emptyOnes()); } catch (e) { explain(e); } finally { btns.forEach(b => { b.disabled = false; }); }
}
// PNG로 저장: 지금 보이는 모양(PC는 가로, 모바일은 세로) 그대로 바로 내려받기
const savePNG = () => busy(async left => {
  toast('PNG를 만들고 있어요');
  download(await renderPNG(desk, live(), { tall: isTall() }));
  toast((left.length ? `빈칸 ${left.length}개를 둔 채로 저장했어요.` : 'PNG로 저장했어요.')
    + (isTall() ? ' 저장이 안 되면 공유하기에서 이미지를 길게 눌러 주세요.' : ''));
});
const openShare = () => busy(async left => {
  $('#shape input').checked = true;
  await make(true);
  $('#result-note').textContent = left.length
    ? `아직 ${left.map(c => c.label).join(', ')} 칸이 비어 있어요. 이대로 공유하거나 닫고 마저 채울 수 있어요.`
    : '저장이 되지 않으면 이미지를 길게 눌러 저장하세요.';
  result.showModal();
});
document.querySelectorAll('.save').forEach(b => b.addEventListener('click', savePNG));
document.querySelectorAll('.share').forEach(b => b.addEventListener('click', openShare));
$('#shape').addEventListener('change', e => make(e.target.value === 'tall').catch(explain));
$('#download').addEventListener('click', () => { download(file); toast('PNG로 저장했어요'); });
$('#share').addEventListener('click', async () => {
  try { await navigator.share({ files: [file], title: '2026 쭈니결산' }); }
  catch (e) { if (e.name !== 'AbortError') toast('공유하지 못했어요. 이미지를 저장한 뒤 올려 주세요.'); }
});
$('#tweet').addEventListener('click', () => {
  const q = new URLSearchParams({ text: '2026 쭈니결산 완성!\n#쭈니결산 #주은 #JUUN', ...(location.protocol === 'file:' ? {} : { url: location.origin + location.pathname }) });
  window.open(`https://x.com/intent/post?${q}`, '_blank', 'noopener');
});
