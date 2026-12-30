// extra.json에서 날짜가 빈 유튜브 영상의 게시일을 영상 페이지에서 읽어 채웁니다.
import { readFile, writeFile } from 'node:fs/promises';
const file = new URL('../data/extra.json', import.meta.url);
const { items } = JSON.parse(await readFile(file, 'utf8'));
const kst = iso => /T/.test(iso)
  ? new Date(Date.parse(iso) + 9 * 3600e3).toISOString().slice(0, 10)
  : iso.slice(0, 10);
for (const it of items) {
  if (it.date || !/youtu/.test(it.link || '')) continue;
  try {
    const html = await (await fetch(it.link, { headers: { 'accept-language': 'ko' } })).text();
    const m = html.match(/"(?:publishDate|uploadDate)":"([^"]+)"/) || html.match(/itemprop="datePublished" content="([^"]+)"/);
    if (m) it.date = kst(m[1]);
    console.log(it.date || '날짜를 찾지 못함', it.title);
  } catch (e) { console.log('실패', it.title, e.message); }
  await new Promise(r => setTimeout(r, 800));
}
await writeFile(file, '{\n  "items": [\n' + items.map(i => '    ' + JSON.stringify(i)).join(',\n') + '\n  ]\n}\n');
