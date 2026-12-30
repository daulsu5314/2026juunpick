// data/*.json 검사: 중복 링크, 잘못된 날짜, 없는 부문
import { readFile } from 'node:fs/promises';
const load = async f => JSON.parse(await readFile(new URL(`../data/${f}`, import.meta.url), 'utf8'));
const { year, categories } = await load('categories.json');
const { items } = await load('extra.json');
const ids = new Set(categories.map(c => c.id));
const seen = new Map();
const bad = [];
if (ids.size !== categories.length) bad.push('categories.json: id가 겹치는 부문이 있습니다');
items.forEach((it, i) => {
  const at = `extra.json ${i + 1}번째 (${it.title || it.text || '제목 없음'})`;
  if (!ids.has(it.category)) bad.push(`${at}: 부문 "${it.category}"이 없습니다`);
  if (it.category !== 'song' && it.date && !new RegExp(`^${year}-\\d{2}-\\d{2}$`).test(it.date)) bad.push(`${at}: 날짜는 ${year}-MM-DD 형식이어야 합니다`);
  const key = `${it.category}|${it.text || (it.cover ? it.title + it.cover : it.link || it.image)}`;
  if (seen.has(key)) bad.push(`${at}: ${seen.get(key)}번째와 중복입니다`);
  seen.set(key, i + 1);
});
console.log(bad.length ? bad.join('\n') : `이상 없음. 부문 ${categories.length}개, 추가 콘텐츠 ${items.length}개`);
process.exitCode = bad.length ? 1 : 0;
