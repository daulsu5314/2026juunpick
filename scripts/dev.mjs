// 로컬 미리보기 서버. vercel.json의 rewrites를 그대로 읽어 같은 경로로 중계합니다.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT) || 3000;
const { rewrites } = JSON.parse(await readFile(path.join(root, 'vercel.json'), 'utf8'));
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };

http.createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://localhost');
    for (const r of rewrites) {
      const prefix = r.source.replace(':path*', '');
      if (pathname.startsWith(prefix)) {
        const up = await fetch(r.destination.replace(':path*', pathname.slice(prefix.length)));
        res.writeHead(up.status, { 'content-type': up.headers.get('content-type') || 'application/octet-stream' });
        return res.end(Buffer.from(await up.arrayBuffer()));
      }
    }
    const file = path.join(root, pathname === '/' ? 'index.html' : decodeURIComponent(pathname));
    if (!file.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); }
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch (e) {
    res.writeHead(e.code === 'ENOENT' || e.code === 'EISDIR' ? 404 : 502);
    res.end(String(e.message));
  }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
