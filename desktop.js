// 바탕화면: 창 옮기기, 최소화, 지우기, 작업 표시줄, 아이콘
import { $, el, toast } from './dom.js';
import { state, commit } from './store.js';

export const desk = $('#desk');
const PROGRAMS = [
  ['profile', '내 결산', 'profile'], ['photo', '셀카', 'photo'], ['video', '직캠', 'video'], ['files', '자컨·비하인드', 'folder'],
  ['candid', '남찍사', 'photo'], ['clips', '릴스', 'clips'], ['live', '라이브', 'live'], ['song', '노래', 'music'], ['message', '댓글', 'chat'],
];
const all = () => [...desk.querySelectorAll('.window')];
const win = key => desk.querySelector(`[data-window="${key}"]`);
const side = () => (desk.classList.contains('tall') ? 'tall' : 'wide');
export const isClosed = w => state.closed.includes(w.dataset.window);
let z = 3;

// 저장된 위치와 지운 창을 화면(또는 저장용 복제본)에 반영
export function applyLayout(root = desk, orient = side()) {
  for (const w of root.querySelectorAll('.window')) {
    const key = w.dataset.window, p = state.pos[orient]?.[key];
    w.style.left = p ? p[0] + '%' : '';
    w.style.top = p ? p[1] + '%' : '';
    w.toggleAttribute('data-closed', state.closed.includes(key));
  }
}

export function syncDesktop() {
  applyLayout();
  $('#tasks').querySelectorAll('[data-task]').forEach(b => { b.hidden = state.closed.includes(b.dataset.task); });
}

export function focus(w) {
  if (!w) return;
  if (isClosed(w)) commit({ closed: state.closed.filter(k => k !== w.dataset.window) });
  w.hidden = false;
  if (z >= 60) {
    all().sort((a, b) => (a.style.zIndex || 2) - (b.style.zIndex || 2)).forEach((x, i) => { x.style.zIndex = i + 2; });
    z = all().length + 2;
  }
  w.style.zIndex = ++z;
  all().forEach(x => x.classList.toggle('active', x === w));
  $('#tasks').querySelectorAll('[data-task]').forEach(b => b.classList.toggle('active', b.dataset.task === w.dataset.window));
}

function show() {
  all().forEach(w => { w.hidden = false; w.style.zIndex = ''; });
  z = 3;
  syncDesktop();
  // 옮긴 창은 마지막에 옮긴 순서대로 위에 둡니다.
  const moved = Object.keys(state.pos[side()] || {}).map(win).filter(w => w && !isClosed(w));
  if (moved.length) moved.forEach(focus);
  else focus(all().find(w => !isClosed(w)));
}
// 처음 위치로 정렬. 지운 창은 그대로 둡니다.
export function arrange() {
  commit({ pos: { ...state.pos, [side()]: {} } });
  show();
}

function close(w) {
  const name = w.querySelector('.label').textContent;
  commit({ closed: [...state.closed, w.dataset.window] });
  w.classList.remove('active');
  toast(`${name} 창을 지웠어요. 왼쪽 아이콘을 누르면 다시 열려요.`);
}

function movable(w) {
  let drag = null;
  w.addEventListener('pointerdown', e => {
    if (e.target.closest('.win-button')) return;
    const editing = desk.classList.contains('editing');
    const bar = e.target.closest('.titlebar');
    if (!editing) focus(w);
    if (!editing && (!bar || side() === 'tall')) return;
    if (editing) focus(w);
    e.preventDefault();
    const a = w.getBoundingClientRect(), d = desk.getBoundingClientRect();
    drag = { x: e.clientX, y: e.clientY, left: a.left - d.left, top: a.top - d.top, w: a.width, h: a.height, dw: d.width, dh: d.height, moved: false };
    w.setPointerCapture(e.pointerId);
  });
  w.addEventListener('pointermove', e => {
    if (!drag) return;
    const floor = drag.dh * (side() === 'tall' ? 0.947 : 0.938);
    const l = Math.max(0, Math.min(drag.dw - drag.w, drag.left + e.clientX - drag.x));
    const t = Math.max(0, Math.min(floor - drag.h, drag.top + e.clientY - drag.y));
    drag.moved = true;
    drag.at = [+(l / drag.dw * 100).toFixed(2), +(t / drag.dh * 100).toFixed(2)];
    w.style.left = drag.at[0] + '%';
    w.style.top = drag.at[1] + '%';
  });
  const end = () => {
    const d = drag;
    drag = null;
    if (!d?.moved) return;
    const key = w.dataset.window, { [key]: _, ...rest } = state.pos[side()] || {};
    commit({ pos: { ...state.pos, [side()]: { ...rest, [key]: d.at } } });
  };
  for (const t of ['pointerup', 'pointercancel']) w.addEventListener(t, end);
}

export function initDesktop(extra = []) {
  for (const [key, label, icon] of [...PROGRAMS.filter(p => win(p[0])), ...extra]) {
    const img = () => el('img', { class: icon === 'profile' ? 'smooth' : '', src: `assets/${icon}.png`, alt: '' });
    $('#icons').append(el('button', { type: 'button', class: 'desktop-icon', onclick: () => focus(win(key)) }, img(), label));
    const task = el('button', { type: 'button', class: 'bevel task', onclick: () => focus(win(key)) }, img(), el('span', { class: 'name' }, label));
    task.dataset.task = key;
    $('#tasks').append(task);
  }
  $('#arrange').addEventListener('click', arrange);
  for (const w of all()) {
    movable(w);
    const [min, x] = w.querySelectorAll('.win-button');
    min.addEventListener('click', e => {
      e.stopPropagation();
      w.hidden = true;
      w.classList.remove('active');
      $(`[data-task="${w.dataset.window}"]`)?.classList.remove('active');
    });
    x.addEventListener('click', e => { e.stopPropagation(); close(w); });
  }
  const edit = $('#edit');
  const setEdit = on => {
    desk.classList.toggle('editing', on);
    edit.setAttribute('aria-pressed', String(on));
    edit.textContent = on ? '편집 끝내기' : '창 옮기기·지우기';
    if (on) { toast('창을 끌어 옮기고, 빨간 ×로 지울 수 있어요'); desk.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  };
  edit.addEventListener('click', () => setEdit(!desk.classList.contains('editing')));
  const narrow = matchMedia('(max-width: 760px)');
  const fit = () => { desk.classList.toggle('tall', narrow.matches); if (!narrow.matches) setEdit(false); show(); };
  narrow.addEventListener('change', fit);
  fit();
}
