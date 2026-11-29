// Minimal static server for game/ used by the Playwright tools (node tools/static-server.mjs [port]).
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
export function serve(port = 8123) {
  const root = resolve(fileURLToPath(new URL('../game', import.meta.url)));
  const server = createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
    const f = resolve(join(root, normalize(p)));
    if (!f.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    try { statSync(f); } catch { res.writeHead(404).end('nf'); return; }
    res.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' }); createReadStream(f).pipe(res);
  });
  return new Promise((ok) => server.listen(port, () => ok(server)));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { await serve(Number(process.argv[2]) || 8123); console.log('serving'); }
