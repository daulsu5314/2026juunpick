# 2026 with JUUN

원본 디자인 `JUUNI_2026_JJUULIEN_HANEUL.html`에 자료 연동과 이미지 저장을 붙인 정적 사이트입니다. 빌드 과정이 없습니다.

## 미리보기

Node 18 이상에서 `npm run dev`를 실행하고 http://localhost:3000 을 엽니다. `index.html`을 더블클릭해서 열면 동작하지 않습니다.

## Vercel 배포

1. 이 폴더에서 `npx vercel --prod` 를 실행하거나, GitHub 저장소로 올려 Vercel에서 가져옵니다.
2. Framework Preset은 **Other**, Build Command와 Output Directory는 비워 둡니다.
3. 주소가 정해지면 `index.html`의 `og:image`를 `https://내주소/og.png` 전체 주소로 바꿉니다. X, 카카오톡 링크 미리보기에 필요합니다.

## 자료가 들어오는 곳

| 부문 | 자료 |
| --- | --- |
| 최애 셀카, 최애 남찍사 | JUUN.ZIP의 2026년 사진 전체. 게시물 속 사진을 한 장씩 모두 보여 줌 |
| 최애 개인 릴스 | JUUN.ZIP의 2026년 쇼츠 중 SOLO |
| 최애 유닛&단체 릴스 | JUUN.ZIP의 2026년 쇼츠 중 UNIT, GROUP |
| 최애 직캠, 자컨, 비하인드, 노래 | `data/extra.json` |
| 최애 위버스 댓글 | `data/comments.json` (위버스 댓글 탭 전체), 방문자 직접 입력 |

- JUUN.ZIP에 새 콘텐츠를 올리면 이 사이트에도 바로 나타납니다.
- 두 사진 부문을 나누려면 `data/categories.json`의 `match`에 `"not": ["해시태그"]`를 더합니다.
- 영상에 `자컨`, `비하인드` 해시태그를 달면 해당 부문에도 나타납니다.

## 콘텐츠 추가

`data/extra.json`의 `items`에 한 줄을 더합니다.

```json
{ "category": "fancam", "title": "RUDE! 직캠", "date": "2026-03-07", "source": "채널 이름", "link": "https://www.youtube.com/watch?v=영상ID", "hashtags": ["RUDE!"] }
{ "category": "reels-solo", "title": "릴스 제목", "date": "2026-05-01", "source": "인스타그램", "link": "https://www.instagram.com/reel/...", "image": "/img/reels-01.jpg" }
```

- `group`은 선택창의 묶음 제목입니다. 순서는 `data/categories.json`의 `groups`를 따릅니다.
- 위버스 댓글 갱신: 위버스 댓글 탭을 전체 복사해 txt로 저장하고 `python3 scripts/comments.py 복사한글.txt 2026`을 실행합니다. 한 개만 더할 때는 `data/extra.json`에 `{ "category": "message", "title": "", "text": "주은이 댓글", "ask": "팬 글", "date": "2026-03-16", "source": "위버스", "link": "출처 주소", "hashtags": [] }`
- 노래는 `"cover"`에 표지로 쓸 유튜브 영상 ID를 넣습니다. 예: `{ "category": "song", "title": "RUDE!", "date": "2026-02-20", "source": "싱글 RUDE!", "link": "https://...", "cover": "F7sGJVUrkjQ", "hashtags": ["RUDE!"] }`
- 릴스는 인스타그램이 외부에서 썸네일을 쓰는 것을 막으므로 이미지 파일을 `img/`에 넣어야 합니다.
- `npm run check`: 중복 링크와 잘못된 날짜를 찾습니다.
- `npm run dates`: 날짜가 빈 유튜브 영상의 게시일을 채웁니다. 날짜가 없으면 월별 필터에 나오지 않습니다.

## 창 옮기기와 지우기

방문자가 옮긴 위치와 지운 창은 그 기기에 저장되고, 저장 이미지에도 그대로 나옵니다. 가로와 세로 화면의 위치는 따로 기억합니다.
지운 창의 부문은 개수에서 빠지고, 고른 내용은 남아 있어 창을 다시 열면 돌아옵니다.

## 위버스 라이브

`data/extra.json`의 `"category": "live"` 항목입니다. 썸네일은 유튜브 영상 ID(`cover`), 원본 보기는 `link`를 씁니다.
위버스에만 있는 라이브는 캡처 파일을 `assets/live/` 같은 폴더에 넣고 `cover` 대신 `image`로 적으면 모든 방문자에게 보입니다.

```json
{ "category": "live", "title": "라이브 제목", "date": "2026-12-03", "source": "위버스 라이브", "type": "video", "image": "assets/live/1203.jpg", "link": "https://weverse.io/hearts2hearts/live/..." }
```

방문자도 선택창의 "목록에 없는 위버스 라이브 넣기"에서 자기 캡처로 넣을 수 있습니다.

## 부문 추가·삭제

`data/categories.json`에서 항목을 지우거나 `"hidden": true`를 넣으면 그 칸이 사라집니다.
항목을 더하면 새 창이 생깁니다. 위치는 `"frame": [왼쪽, 위, 너비, 높이]`(화면 대비 %)로 정합니다. 기존 창의 위치는 `css/desktop.css`의 `.screen:not(.tall) .창이름`(가로 16:9)과 `.tall .창이름`(세로 4:5)에서 바꿉니다.

## 이미지 저장과 CORS

- **PNG로 저장**: 바로 내려받고 만든 이미지도 보여 줍니다. PC는 가로(3200px), 모바일은 세로 4:5(1600 × 2000).
- **공유하기**: 세로·가로를 고른 뒤 저장하거나 공유합니다.
- 불러오지 못한 사진은 빈칸으로 두고 저장하며, 어떤 부문인지 알려 줍니다.

JUUN.ZIP과 유튜브 썸네일 서버는 `Access-Control-Allow-Origin: *`를 보내므로 중계 없이 바로 받아 저장합니다.
JUUN.ZIP의 설정이 바뀌어 막히면 `vercel.json`의 `/zip`, `/yt` 중계 경로로 자동 재시도합니다.

## 파일

- `css/desktop.css` 바탕화면 디자인, `css/ui.css` 선택창과 모바일 목록
- `js/desktop.js` 창 옮기기·지우기·작업 표시줄, `js/pet.js` 쭈일리언과 하늘이, `js/slots.js` 창에 사진 넣기
- `js/data.js` 자료 연동, `js/picker.js` 선택창, `js/crop.js` 위치 조정, `js/store.js` 자동 저장
- `js/export.js`, `js/paint.js` 화면을 PNG로 저장
- 글꼴은 굴림이고, 굴림이 없는 기기에서는 백묵 굴림을 씁니다. 제목만 Pretendard(OFL)입니다. 백묵 바탕, 백묵 돋음, 백묵 굴림, 백묵 헤드라인은 김정환의 등록상표입니다.

## 더블클릭으로 바로 열리는 버전

`python3 scripts/standalone.py "쭈니결산 바로열기.html"`로 한 파일 버전을 다시 만들 수 있습니다(esbuild 필요).
사이트와 같은 목록이 모두 들어 있고, 사진은 인터넷에 연결되어 있을 때 불러옵니다.
