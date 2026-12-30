// 선택 내역 보관 (LocalStorage 자동 저장)
const KEY = 'jjuni2026.v1';
const blank = () => ({ picks: {}, bg: '#827b99', crt: true, nick: '', closed: [], pos: { wide: {}, tall: {} } });

function read() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    return s && typeof s.picks === 'object' && s.picks ? { ...blank(), ...s } : blank();
  } catch { return blank(); }
}

export const state = read();
const listeners = new Set();
export const subscribe = fn => listeners.add(fn);

// 저장에 실패하면(용량 초과, 비공개 모드 등) false
export function commit(patch = {}) {
  Object.assign(state, patch);
  let saved = true;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { saved = false; }
  listeners.forEach(fn => fn(state));
  return saved;
}

export const setPick = (id, pick) => commit({ picks: { ...state.picks, [id]: pick } });
export function clearPick(id) {
  const picks = { ...state.picks };
  delete picks[id];
  return commit({ picks });
}
export const reset = () => commit(blank());
