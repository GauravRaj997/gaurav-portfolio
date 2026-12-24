// node concepts/serve.mjs  -> http://localhost:4180 (this machine only)
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';

const root = import.meta.dirname;
const port = 4180;
// URL prefix -> folder. Everything else is served from concepts/.
const mounts = {
  '/vendor/': join(root, 'node_modules'),
  '/shots/': join(root, '..', 'assets', 'shots'),
  '/board/': join(root, '..', 'docs', 'reference-board'),
  '/captures/': join(root, '..', 'docs', 'v2-captures'),
};
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.woff2': 'font/woff2',
};

createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://x');
    let path = decodeURIComponent(pathname);
    const mount = Object.keys(mounts).find((m) => path.startsWith(m));
    const base = mount ? mounts[mount] : root;
    if (mount) path = path.slice(mount.length - 1);
    let file = normalize(join(base, path));
    if (file !== base && !file.startsWith(base + sep)) throw new Error('outside root');
    let info = await stat(file);
    if (info.isDirectory()) {
      if (!pathname.endsWith('/')) return res.writeHead(301, { location: pathname + '/' }).end();
      file = join(file, 'index.html');
      info = await stat(file);
    }
    const head = { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store', 'accept-ranges': 'bytes' };
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? ''); // video needs byte ranges
    if (range) {
      const start = Number(range[1]);
      const end = Math.min(range[2] ? Number(range[2]) : info.size - 1, info.size - 1);
      if (start > end) return res.writeHead(416, { 'content-range': `bytes */${info.size}` }).end();
      res.writeHead(206, { ...head, 'content-range': `bytes ${start}-${end}/${info.size}`, 'content-length': end - start + 1 });
      return createReadStream(file, { start, end }).pipe(res);
    }
    res.writeHead(200, { ...head, 'content-length': info.size });
    createReadStream(file).pipe(res);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
  }
}).listen(port, 'localhost', () => console.log(`Concepts on http://localhost:${port}`));
