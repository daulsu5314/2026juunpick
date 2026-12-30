// 콘텐츠 선택창
import { $, el, toast, closable } from './dom.js';
import { loadItems, itemsFor, filterItems, prettyDate, youtubeId } from './data.js';
import { thumbOf, sources, shrinkFile, defaultCrop } from './images.js';
import { state, setPick, clearPick } from './store.js';

const PAGE = 30;
const dlg = $('#picker'), grid = $('#grid'), more = $('#more'), status = $('#status');
const view = $('#viewer');
let lastGroup = '', config, onAdjust, cat, all = [], shown = [], count = 0, filter;

const save = (item, index = 0) => {
  if (item.group && cat.id !== 'song' && (item.songs.length || (cat.id === 'content' && item.group !== '스페셜'))) item = { ...item, title: `${item.group} ${item.title}` };
  const ok = setPick(cat.id, { item, index, crop: defaultCrop(item) });
  if (view.open) view.close();
  dlg.close();
  toast(ok ? `${cat.name}에 넣었어요` : '넣었지만 이 기기에 저장할 공간이 부족해요. 새로고침하면 사라질 수 있어요.');
};

export function initPicker(cfg, adjust) {
  config = cfg;
  onAdjust = adjust;
  closable(dlg);
  closable(view);
  new IntersectionObserver(es => { if (es[0].isIntersecting) page(); }, { root: $('#results'), rootMargin: '600px' }).observe(more);
  $('#q').addEventListener('input', e => { filter.query = e.target.value; apply(); });
  $('#activity').addEventListener('change', e => { filter.activity = e.target.value; apply(); });
  $('#scope').addEventListener('change', e => { filter.scope = e.target.value; apply(); });
  $('#retry').addEventListener('click', () => openPicker(cat));
}

export async function openPicker(c) {
  cat = c;
  all = [];
  filter = { month: '', activity: '', scope: '', query: '' };
  $('#q').value = '';
  $('#picker-title').textContent = c.name;
  $('#q').placeholder = c.type === 'text' ? '댓글 검색 (예: 떡국, 261230)' : '제목, 태그, 261224';
  drawCurrent();
  drawAdd();
  $('#filters').hidden = $('#results').hidden = c.type === 'text';
  $('#retry').hidden = true;
  grid.replaceChildren();
  status.textContent = '불러오는 중';
  if (!dlg.open) dlg.showModal();
  $('#results').scrollTop = 0;

  const { items, archiveFailed } = await loadItems(config);
  if (cat !== c) return;
  all = itemsFor(items, c);
  if (c.type === 'text' && !all.length) { $('#add details').open = true; return; }
  $('#results').hidden = false;
  $('#filters').hidden = !all.length;
  drawFilters();
  apply();
  if (archiveFailed && c.match) {
    status.textContent = 'JUUN.ZIP 자료를 불러오지 못했어요.';
    $('#retry').hidden = false;
  } else if (!all.length) {
    status.textContent = '아직 등록된 콘텐츠가 없어요. 위에서 직접 추가할 수 있어요.';
  }
}

function drawCurrent() {
  const p = state.picks[cat.id], box = $('#current');
  box.hidden = !p;
  if (!p) return;
  box.replaceChildren(
    p.item.text ? el('span', { class: 'cur-text' }, p.item.text) : el('img', { crossOrigin: 'anonymous', src: thumbOf(p.item) || `assets/${cat.icon || 'photo'}.png`, alt: '' }),
    el('span', { class: 'cur-name' }, '선택됨', el('b', {}, p.item.title || prettyDate(p.item.date) || p.item.source)),
    !p.item.text && !!thumbOf(p.item) && el('button', { type: 'button', onclick: () => { const c = cat; dlg.close(); onAdjust(c); } }, '위치 조정'),
    el('button', { type: 'button', onclick: () => { clearPick(cat.id); drawCurrent(); drawAdd(); apply(); } }, '비우기'),
  );
}

function drawFilters() {
  const has = new Set(all.map(i => i.date.slice(5, 7)));
  const btn = (v, t) => el('button', {
    type: 'button', disabled: v && !has.has(v), 'aria-pressed': String(filter.month === v),
    onclick: e => {
      filter.month = v;
      $('#months').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
      apply();
    },
  }, t);
  $('#months').replaceChildren(btn('', '전체'), ...Array.from({ length: 12 }, (_, i) => btn(String(i + 1).padStart(2, '0'), `${i + 1}월`)));

  $('#months').hidden = cat.months === false || !has.size || (has.size === 1 && has.has(''));
  const scopes = new Set(all.map(i => i.scope).filter(Boolean));
  $('#scope').hidden = cat.type !== 'photo' || scopes.size < 2;
  $('#scope').value = '';
  const groups = (cat.groups || []).filter(n => all.some(i => i.group === n));
  if (groups.length) {
    $('#activity').hidden = false;
    $('#activity').replaceChildren(el('option', { value: '' }, `${cat.id === 'content' ? '시리즈' : cat.id === 'song' ? '노래' : '활동'} 전체`), ...groups.map(v => el('option', { value: v }, v)));
    return;
  }
  const songs = config.activities.filter(a => all.some(i => i.songs.includes(a)));
  const tally = new Map();
  for (const i of all) if (i.schedule) tally.set(i.schedule, (tally.get(i.schedule) || 0) + 1);
  const schedules = [...tally].sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const group = (label, vals) => vals.length && el('optgroup', { label }, ...vals.map(v => el('option', { value: v }, v)));
  $('#activity').replaceChildren(el('option', { value: '' }, '활동 전체'), ...[group('곡·앨범', songs), group('스케줄', schedules)].filter(Boolean));
  $('#activity').hidden = !songs.length && !schedules.length;
}

function apply() {
  shown = filterItems(all, filter);
  count = 0;
  lastGroup = '';
  grid.replaceChildren();
  grid.classList.toggle('wide', cat.type === 'video' && (cat.ratio || 1) > 1);
  grid.classList.toggle('text', cat.type === 'text');
  $('#results').scrollTop = 0;
  if (cat.type === 'text' && shown.length) status.textContent = `주은이 댓글 ${shown.length.toLocaleString()}개`;
  else if (all.length) status.textContent = shown.length ? (cat.each ? `JUUN.ZIP의 ${config.year}년 사진 ${shown.length}장` : `${shown.length}개`) : '조건에 맞는 콘텐츠가 없어요. 검색어나 필터를 바꿔 보세요.';
  page();
}

function page() {
  const next = shown.slice(count, count + PAGE);
  count += next.length;
  for (const item of next) {
    if (item.group && item.group !== lastGroup) grid.append(el('li', { class: 'group' }, el('h3', {}, item.group, el('span', {}, `${shown.filter(i => i.group === item.group).length}개`))));
    lastGroup = item.group;
    grid.append(cell(item));
  }
  more.hidden = count >= shown.length;
}

function cell(item) {
  const now = state.picks[cat.id]?.item.id === item.id;
  const meta = [prettyDate(item.date), item.source].filter(Boolean).join(' ');
  const name = item.title || prettyDate(item.date) || item.source;
  if (item.text) {
    return el('li', {}, el('button', { type: 'button', class: 'pick', 'aria-pressed': String(now), onclick: () => save(item) },
      item.ask && el('span', { class: 'ask' }, item.ask), el('span', { class: 'say' }, item.text), el('span', { class: 'meta' }, `${prettyDate(item.date)} ${item.time || ''}`)),
      item.link && el('a', { class: 'src', href: item.link, target: '_blank', rel: 'noopener noreferrer' }, '출처'));
  }
  const many = item.images.length > 1;
  const img = el('img', { crossOrigin: 'anonymous', loading: 'lazy', decoding: 'async', alt: '', src: thumbOf(item) });
  img.addEventListener('error', () => img.remove());
  const art = thumbOf(item) ? img : el('img', { class: 'noart', src: `assets/${cat.icon || 'video'}.png`, alt: '' });
  return el('li', {},
    el('button', {
      type: 'button', class: 'pick', 'aria-pressed': String(now),
      'aria-label': `${name} ${meta} ${many ? `사진 ${item.images.length}장 중에서 고르기` : '선택'}`,
      onclick: () => (many ? openViewer(item) : save(item)),
    },
      el('span', { class: 'thumb' }, art, many && el('span', { class: 'many' }, `${item.images.length}장`), now && el('span', { class: 'now' }, '선택됨')),
      el('span', { class: 'name' }, name),
      el('span', { class: 'meta' }, item.title ? meta : item.source)),
    !!thumbOf(item) && el('button', { type: 'button', class: 'zoom', 'aria-label': `${name} 크게 보기`, onclick: () => openViewer(item) }, icon('M10 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12M14.5 14.5 20 20M7 10h6M10 7v6')));
}

const icon = d => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = `<path d="${d}"/>`;
  return s;
};

function openViewer(item) {
  const cur = state.picks[cat.id];
  let i = cur?.item.id === item.id ? cur.index : 0;
  const n = item.images.length || 1;
  const img = $('#view-img'), strip = $('#view-strip');
  const show = k => {
    i = (k + n) % n;
    const list = sources(item, i);
    let t = 0;
    img.onerror = () => { if (++t < list.length) img.src = list[t]; };
    img.onload = () => { if (item.yt && img.naturalWidth <= 120 && ++t < list.length) img.src = list[t]; };
    img.src = list[0];
    img.alt = `${item.title || prettyDate(item.date)} ${n > 1 ? `${i + 1}번째 사진` : ''}`;
    strip.querySelectorAll('button').forEach((b, j) => {
      b.setAttribute('aria-pressed', String(j === i));
      if (j === i) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
  };
  img.crossOrigin = 'anonymous';
  strip.hidden = n < 2;
  strip.replaceChildren(...(n > 1 ? item.images.map((u, j) => el('button', { type: 'button', 'aria-label': `${j + 1}번째 사진`, onclick: () => show(j) }, el('img', { crossOrigin: 'anonymous', loading: 'lazy', src: u, alt: '' }))) : []));
  $('#view-name').textContent = item.title || prettyDate(item.date) || item.source;
  $('#view-meta').textContent = [item.title && prettyDate(item.date), item.source].filter(Boolean).join(' ');
  const a = $('#view-link');
  a.hidden = !item.link;
  if (item.link) a.href = item.link;
  a.textContent = item.type === 'video' ? '원본 영상 보기' : '원본 게시물 보기';
  $('#view-pick').onclick = () => save(item, i);
  view.onkeydown = e => {
    if (n > 1 && e.key === 'ArrowRight') show(i + 1);
    if (n > 1 && e.key === 'ArrowLeft') show(i - 1);
  };
  view.showModal();
  show(i);
}

// 직접 추가
function drawAdd() {
  const box = $('#add'), kinds = cat.add || [];
  box.replaceChildren();
  box.hidden = !kinds.length;
  if (cat.site) box.append(el('a', { class: 'site', href: cat.site.url, target: '_blank', rel: 'noopener noreferrer' }, cat.site.label));
  if (kinds.includes('text')) {
    const cur = state.picks[cat.id]?.item;
    const ta = el('textarea', { id: 'msg', rows: 4, maxLength: 200, value: cur?.text || '', placeholder: '기억에 남는 주은이의 댓글을 옮겨 적어 주세요' });
    const date = el('input', { type: 'date', id: 'msg-date', min: `${config.year}-01-01`, max: `${config.year}-12-31`, value: cur?.date || '' });
    box.append(el('details', { class: 'weverse' }, el('summary', {}, '목록에 없는 댓글 직접 적기'), el('form', { class: 'msg own', onsubmit: e => {
      e.preventDefault();
      const text = ta.value.trim();
      if (!text) { toast('댓글 내용을 적어 주세요'); ta.focus(); return; }
      save({ id: `txt:${text}`, type: 'text', title: '', text, date: date.value, source: '위버스', link: '', yt: '', images: [], tags: [], thumb: '' });
    } },
      el('label', { htmlFor: 'msg' }, '댓글 내용'), ta,
      el('label', { htmlFor: 'msg-date' }, '날짜 (선택)'), date,
      el('button', { class: 'solid' }, '넣기'))));
  }
  if (kinds.includes('song')) {
    const input = el('input', { id: 'song-name', maxLength: 40, placeholder: '목록에 없는 노래 제목 적기', 'aria-label': '노래 제목', autocomplete: 'off' });
    box.append(el('form', { class: 'row', onsubmit: e => {
      e.preventDefault();
      const title = input.value.trim();
      if (!title) { toast('노래 제목을 적어 주세요'); input.focus(); return; }
      save({ id: `song:${title}`, type: 'video', title, date: '', source: '직접 추가', link: '', yt: '', vertical: false, images: [], tags: [], text: '', thumb: '' });
    } }, input, el('button', {}, '추가')));
  }
  if (kinds.includes('weverse')) {
    const file = el('input', { type: 'file', accept: 'image/*', id: 'wv-file' });
    const name = el('span', {}, '라이브 캡처 고르기');
    file.addEventListener('change', () => { name.textContent = file.files[0]?.name || '라이브 캡처 고르기'; });
    const title = el('input', { id: 'wv-title', maxLength: 40, placeholder: '라이브 제목 (선택)', 'aria-label': '라이브 제목', autocomplete: 'off' });
    const date = el('input', { type: 'date', id: 'wv-date', 'aria-label': '라이브 날짜 (선택)', min: `${config.year}-01-01`, max: `${config.year}-12-31` });
    const link = el('input', { type: 'url', id: 'wv-link', placeholder: '위버스 링크 (선택)', 'aria-label': '위버스 링크' });
    const c = cat;
    box.append(el('details', { class: 'weverse' }, el('summary', {}, '목록에 없는 위버스 라이브 넣기'),
      el('form', { class: 'msg', noValidate: true, onsubmit: async e => {
        e.preventDefault();
        const url = link.value.trim();
        if (!file.files[0]) { toast('라이브 캡처 사진을 골라 주세요'); return; }
        if (url && !/^https:\/\/(www\.)?weverse\.io\//.test(url)) { toast('위버스 링크를 확인해 주세요'); link.focus(); return; }
        if (date.value && !date.value.startsWith(`${config.year}-`)) { toast(`${config.year}년 라이브만 넣을 수 있어요`); date.focus(); return; }
        try {
          const data = await shrinkFile(file.files[0]);
          if (cat === c && dlg.open) save({ id: `up:${Date.now()}`, type: 'video', title: title.value.trim() || '위버스 라이브', date: date.value, source: '위버스 라이브', link: url, yt: '', images: [data], tags: [], text: '', thumb: '' });
        } catch { toast('이 파일은 열 수 없어요. JPG나 PNG 사진을 골라 주세요.'); }
      } },
        el('label', { class: 'upload' }, file, name, el('small', {}, '사진은 이 기기에만 저장돼요')),
        title, date, link, el('button', { class: 'solid' }, '넣기'))));
  }
  if (kinds.includes('youtube')) {
    const input = el('input', { type: 'url', id: 'yt-url', placeholder: '유튜브 링크 붙여넣기', 'aria-label': '유튜브 링크' });
    box.append(el('form', { class: 'row', noValidate: true, onsubmit: e => {
      e.preventDefault();
      const yt = youtubeId(input.value);
      if (!yt) { toast('유튜브 영상 링크를 확인해 주세요'); input.focus(); return; }
      const vertical = /\/shorts\//.test(input.value);
      save({ id: `yt:${yt}`, type: 'video', title: '', date: '', source: '유튜브', link: vertical ? `https://www.youtube.com/shorts/${yt}` : `https://www.youtube.com/watch?v=${yt}`, yt, vertical, images: [], tags: [], text: '', thumb: '' });
    } }, input, el('button', {}, '추가')));
  }
  if (kinds.includes('image')) {
    const file = el('input', { type: 'file', accept: 'image/*', id: 'up', onchange: async () => {
      const f = file.files[0];
      if (!f) return;
      const c = cat;
      try {
        const data = await shrinkFile(f);
        if (cat === c) save({ id: `up:${Date.now()}`, type: c.type, title: '', date: '', source: '', link: '', yt: '', images: [data], tags: [], text: '', thumb: '' });
      } catch { toast('이 파일은 열 수 없어요. JPG나 PNG 사진을 골라 주세요.'); }
      file.value = '';
    } });
    box.append(el('label', { class: 'upload' }, file, el('span', {}, cat.upload || '내 사진 올리기'), el('small', {}, '사진은 이 기기에만 저장돼요')));
  }
}
