// 콘텐츠 불러오기. JUUN.ZIP의 data.json과 data/extra.json을 한 형식으로 합칩니다.
// 두 곳 모두 다른 사이트에서 이미지를 읽고 저장하는 것을 허용합니다 (Access-Control-Allow-Origin: *).
export const ZIP = 'https://www.juunzip.com/';
export const YT = 'https://i.ytimg.com/vi/';

const getJSON = async url => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} ${r.status}`);
  return r.json();
};

// 바로 열리는 한 파일 버전은 설정과 추가 콘텐츠를 파일 안에 담고 있습니다.
export const LOCAL = globalThis.JJUNI_LOCAL;
export const loadConfig = async () => LOCAL?.config || getJSON('data/categories.json');

export function youtubeId(link = '') {
  const m = String(link).match(/(?:youtu\.be\/|youtube\.com\/(?:shorts\/|embed\/|live\/|watch\?(?:[^#]*&)?v=))([\w-]{11})/);
  return m ? m[1] : '';
}

const safeLink = u => (/^https?:\/\//i.test(u || '') ? u : '');
const normDate = d => {
  const m = String(d || '').match(/^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
  return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : '';
};
const isDateTitle = t => /^\d{2}-\d{2}-\d{2}$/.test(t);
const scheduleOf = (t, yy) => (t.startsWith(yy + ' ') ? t.slice(yy.length + 1).trim() : '');

function normalize(raw, base, year, activities) {
  const yy = String(year).slice(2);
  const link = safeLink(raw.url) || safeLink(raw.link);
  const song = !!raw.cover;
  const yt = song ? String(raw.cover) : youtubeId(raw.link) || youtubeId(raw.url);
  const title = String(raw.title || '').trim();
  const tags = (raw.hashtags || []).map(String);
  const asset = p => (/^(https?:|\/)/.test(p) ? p : base + p);
  const images = (raw.images || (raw.image ? [raw.image] : [])).map(asset);
  const text = String(raw.text || '').trim();
  const plain = raw.category === 'song' && !yt; // 표지 영상이 없는 노래
  if (!yt && !images.length && !text && !plain) return null;
  return {
    id: raw.id ? raw.id : plain ? `song:${title}` : song ? `cover:${yt}:${title}` : yt ? `yt:${yt}` : images.length ? `img:${images[0]}` : `txt:${text}`,
    type: yt || plain || raw.type === 'video' ? 'video' : images.length ? 'photo' : 'text',
    title: isDateTitle(title) ? '' : title,
    date: normDate(raw.date),
    source: String(raw.source || (yt ? '유튜브' : '')),
    link, yt, images, text, tags,
    vertical: /\/shorts\//.test(raw.link || raw.url || ''),
    thumb: raw.thumb ? asset(raw.thumb) : '',
    scope: (raw.tags || [])[0] || '',
    songs: activities.filter(a => tags.includes(a)),
    schedule: scheduleOf(title, yy),
    category: raw.category || '',
    group: raw.group || '',
    ask: raw.ask || '',
    time: raw.time || '',
  };
}

let cache;
export function loadItems(config) {
  cache ||= (async () => {
    const [zip, extra, comments] = await Promise.allSettled([getJSON(ZIP + 'data.json').catch(() => getJSON('/zip/data.json')), LOCAL ? { items: LOCAL.items } : getJSON('data/extra.json'),
      LOCAL ? LOCAL.comments : getJSON('data/comments.json')]);
    const conv = (list, base) => (list || []).map(r => normalize(r, base, config.year, config.activities)).filter(Boolean);
    const all = [
      ...conv(extra.value?.items, ''),
      ...conv((comments.value || []).map(([date, time, text, ask]) => ({ category: 'message', id: `wv:${date} ${time} ${text}|${ask}`, date, time, text, ask, source: '위버스' })), ''),
      ...conv(zip.value?.items, ZIP),
    ].filter(i => (i.date && i.category !== 'song' ? i.date.startsWith(config.year + '-') : i.category));
    const seen = new Set();
    const items = all.filter(i => {
      const k = `${i.category}|${i.id}`;
      return !seen.has(k) && seen.add(k);
    });
    if (zip.status === 'rejected') cache = null; // 다음에 열 때 다시 시도
    return { items, archiveFailed: zip.status === 'rejected' };
  })();
  return cache;
}

function matches(item, cat) {
  if (item.category) return item.category === cat.id;
  const m = cat.match;
  if (!m) return false;
  if (m.type && item.type !== m.type) return false;
  if (m.scope && ![].concat(m.scope).includes(item.scope)) return false;
  if (m.not?.some(t => item.tags.includes(t))) return false;
  if (m.source && item.source !== m.source) return false;
  if (!m.keyword && !m.link) return true;
  const words = (item.title + ' ' + item.tags.join(' ')).toLowerCase();
  return (m.keyword || []).some(k => words.includes(k.toLowerCase()))
    || (m.link || []).some(l => item.link.includes(l) || (l === '/shorts/' && item.vertical));
}

const groupRank = (cat, i) => {
  const n = (cat.groups || []).indexOf(i.group);
  return n < 0 ? 999 : n;
};

export function itemsFor(items, cat) {
  let list = items.filter(i => matches(i, cat));
  // 게시물 하나에 사진이 여러 장이면 한 장씩 모두 보여 줍니다.
  if (cat.each) list = list.flatMap(i => i.images.map((u, n) => ({ ...i, id: `img:${u}`, images: [u], thumb: n ? '' : i.thumb })));
  if (cat.mergePosts) {
    const posts = new Map();
    for (const i of list) {
      const p = i.link && posts.get(i.link);
      if (p) {
        p.images = [...new Set([...p.images, ...i.images])];
        p.tags = [...new Set([...p.tags, ...i.tags])];
        p.songs = [...new Set([...p.songs, ...i.songs])];
      } else posts.set(i.link || i.id, { ...i });
    }
    list = [...posts.values()];
  }
  const seen = new Set();
  return list
    .filter(i => !seen.has(i.id) && seen.add(i.id))
    .sort((a, b) => groupRank(cat, a) - groupRank(cat, b) || (b.date || '').localeCompare(a.date || ''));
}

export function filterItems(list, { month, activity, scope, query }) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean).map(w => w.replace(/^#/, ''));
  return list.filter(i => {
    if (month && i.date.slice(5, 7) !== month) return false;
    if (activity && i.group !== activity && !i.songs.includes(activity) && i.schedule !== activity) return false;
    if (scope && i.scope !== scope) return false;
    if (!words.length) return true;
    const d = i.date.replaceAll('-', '');
    const hay = [i.title, i.group, i.source, i.text, i.ask, d, d.slice(2), i.date.replaceAll('-', '.'), ...i.tags].join(' ').toLowerCase();
    return words.every(w => hay.includes(w));
  });
}

export const prettyDate = d => (d ? d.replaceAll('-', '.') : '');
