// 零依赖静态服务：项目根在 /，临时挂载页在 /__harness/，同源以便 ES 模块互引。
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, normalize, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(process.argv[2] || fileURLToPath(new URL('../game/', import.meta.url)));
const harnessRoot = resolve(process.argv[3] || fileURLToPath(new URL('./', import.meta.url)));
const port = Number(process.argv[4] || 8899);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
};

const server = createServer(async (req, res) => {
  try {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let root, rel;
    if (urlPath.startsWith('/__harness/')) {
      root = harnessRoot;
      rel = urlPath.slice('/__harness/'.length);
    } else {
      root = projectRoot;
      rel = urlPath.slice(1);
    }
    const file = normalize(join(root, rel || 'index.html'));
    if (!file.startsWith(root + sep)) { res.writeHead(403); return res.end('forbidden'); }
    const data = await readFile(file);
    res.writeHead(200, {
      'Content-Type': MIME[extname(file).toLowerCase()] || 'application/octet-stream',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
    });
    res.end(data);
  } catch (e) {
    res.writeHead(404);
    res.end('not found: ' + e.message);
  }
});
server.listen(port, '127.0.0.1', () => console.log('serving on ' + server.address().port));
