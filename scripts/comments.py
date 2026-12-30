"""위버스 댓글 탭을 전체 복사한 글을 data/comments.json으로 바꾸기: python3 scripts/comments.py 복사한글.txt 2026"""
import json, re, sys
from pathlib import Path
L = open(sys.argv[1], encoding='utf8').read().replace('\r', '').split('\n')
year = sys.argv[2]
D = re.compile(r'^(\d\d)\. (\d\d)\. (\d\d:\d\d)$')
skip = re.compile(r'^(원문 보기|번역 보기)(?: \(.+\))?$')
hits = [i for i, l in enumerate(L) if D.match(l.strip())]
clean = lambda ls: '\n'.join(l.rstrip() for l in ls if not skip.match(l.strip())).strip()
me = {L[i - 1].strip() for i in hits}  # 아티스트의 현재 닉네임
out, seen = [], set()
ask = [l for l in L[:hits[0] - 1]]
for n, i in enumerate(hits):
    end = hits[n + 1] - 1 if n + 1 < len(hits) else len(L)
    body = L[i + 1:end]
    while body and not body[0].strip(): body.pop(0)
    k = next((j for j, l in enumerate(body) if not l.strip()), len(body))
    text, rest = clean(body[:k]), body[k:]
    fan = [l for l in ask if l.strip() and not skip.match(l.strip())]
    q = '\n'.join(l.strip() for l in fan[1:]).strip()  # 첫 줄은 팬 닉네임이라 넣지 않습니다.
    q = re.sub(r'https?://\S+', '(링크)', q)
    if len(q) > 160: q = q[:160].rstrip() + '…'
    m = D.match(L[i].strip())
    row = [f'{year}-{m[1]}-{m[2]}', m[3], text, q]
    if text and tuple(row) not in seen:
        seen.add(tuple(row)); out.append(row)
    ask = rest
p = Path(__file__).resolve().parent.parent / 'data/comments.json'
p.write_text('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in out) + '\n]\n')
print(f'{len(hits)}개 중 {len(out)}개 저장, 닉네임 {me}')
