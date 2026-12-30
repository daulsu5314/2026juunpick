"""더블클릭으로 바로 열리는 한 파일 버전 만들기: python3 scripts/standalone.py 출력.html (esbuild 필요)"""
import base64, json, re, subprocess, sys
from pathlib import Path
root = Path(__file__).resolve().parent.parent
b64 = lambda p, m: f'data:{m};base64,' + base64.b64encode((root / p).read_bytes()).decode()
png = {p.stem: b64(p, 'image/png') for p in (root / 'assets').glob('*.png')}
esbuild = sys.argv[2] if len(sys.argv) > 2 else 'esbuild'
js = subprocess.run([esbuild, str(root / 'js/main.js'), '--bundle', '--format=esm', '--charset=utf8'], capture_output=True, text=True, check=True).stdout
js = re.sub(r'`assets/\$\{(.+?)\}\.png`', r'JJUNI_LOCAL.png[\1]', js)
js = re.sub(r'["\']assets/(\w+)\.png["\']', r'JJUNI_LOCAL.png["\1"]', js)
assert 'assets/' not in js
config = json.loads((root / 'data/categories.json').read_text())
for c in config['categories']:
    c.pop('match', None)
    c['add'] = [a for a in c.get('add', []) if a != 'youtube']
items = [dict(id=f"song:{x['title']}", type='video', title=x['title'], date=x['date'], source=x.get('source', ''), link=x.get('link', ''), yt='', images=[], text='', tags=[], vertical=False, thumb='', scope='', songs=[], schedule='', category='song')
         for x in json.loads((root / 'data/extra.json').read_text())['items'] if x['category'] == 'song']
css = ''.join((root / 'css' / f).read_text() for f in ('fonts.css', 'desktop.css', 'ui.css'))
css = re.sub(r'url\(["\']?\.\./(fonts/[^)"\']+)["\']?\)', lambda m: f'url({b64(m[1], "font/woff2")})', css)
css = re.sub(r'url\(["\']?\.\./assets/(\w+)\.png["\']?\)', lambda m: f'url({png[m[1]]})', css)
h = (root / 'index.html').read_text()
h = re.sub(r'<p id="local-note".*?</script>\n', '', h, flags=re.S)
h = re.sub(r'<meta (?:property="og|name="twitter)[^>]*>\n', '', h)
h = re.sub(r'<link rel="stylesheet"[^>]*>\n', '', h)
h = re.sub(r'<script type="module"[^>]*></script>', '', h)
h = re.sub(r'"assets/(\w+)\.png"', lambda m: f'"{png[m[1]]}"', h)
data = json.dumps(dict(png=png, config=config, items=items), ensure_ascii=False).replace('</', '<\\/')
h = h.replace('</head>', f'<style>{css}</style>\n</head>')
h = h.replace('</body>', f'<script>globalThis.JJUNI_LOCAL = {data};</script>\n<script type="module">{js.replace("</script", "<\\/script")}</script>\n</body>')
Path(sys.argv[1]).write_text(h)
