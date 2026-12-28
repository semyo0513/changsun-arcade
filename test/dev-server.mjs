// 개발용 정적 서버: node test/dev-server.mjs 8790
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createRequire } from 'node:module';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.argv[2]) || 8790;
// 점수 서버: gas/Code.gs 를 모의 환경에서 실행한다. 서버를 끄면 점수도 사라진다.
const gas = createRequire(import.meta.url)('./gas-mock.cjs')();
gas.ctx.setup();
const seed = (g, list) => list.forEach(([n, s, m, ago]) => gas.sheets['점수'].rows.push(['seed', '', Date.now() - (ago || 0) * 86400000, g, n, m || '', s]));
seed('modu-crosswalk', [['느긋한 거북이', 41, '일반인'], ['빠른 수달', 38, '어린이'], ['초록 고래', 17, '휠체어'], ['별빛', 12, '지팡이 노약자', 9]]);
seed('meteor-dodge', [['빠른 수달', 1230], ['은하수', 2480, '', 30], ['감자', 760], ['초록 고래', 540]]);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png' };
http.createServer(async (req, res) => {
  try {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p === '/api') {
      let body = ''; for await (const c of req) body += c;
      const out = req.method === 'POST' ? gas.post(body) : gas.get(Object.fromEntries(new URL(req.url, 'http://x').searchParams));
      res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(out));
    }
    const f = path.join(root, p.endsWith('/') ? p + 'index.html' : p);
    if (!f.startsWith(root + path.sep)) throw 0;
    const body = await readFile(f);
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end('not found'); }
}).listen(port, '127.0.0.1', () => console.log('http://localhost:' + port));
