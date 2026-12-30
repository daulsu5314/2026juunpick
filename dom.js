export const $ = (s, r = document) => r.querySelector(s);
export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k in n && k !== 'list') n[k] = v;
    else n.setAttribute(k, v);
  }
  n.append(...kids.filter(k => k != null && k !== false));
  return n;
}
let timer;
export function toast(msg) {
  const t = $('#toast');
  // 열린 dialog 위에서도 보이도록 최상위 dialog 안으로 옮깁니다.
  const open = [...document.querySelectorAll('dialog[open]')].pop();
  (open || document.body).append(t);
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { t.hidden = true; }, 4000);
}
export function closable(dlg) {
  dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
}
