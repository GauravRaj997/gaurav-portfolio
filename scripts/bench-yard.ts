// Look-development for GateGard's yard.  node scripts/bench-yard.ts <out.jpg> '<json: [{…state, send?: [piece, zone, pass], w?, h?, phone?}]>' [columns] [ground]
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { createServer } from 'vite';
const [out = 'review/bench/yard.jpg', list = '[{}]', cols = '2', ground = '#1f242b'] = process.argv.slice(2), states = JSON.parse(list) as Record<string, unknown>[];
const server = await createServer({ configFile: false, server: { port: 4397, hmr: false }, resolve: { alias: { '~': new URL('../src', import.meta.url).pathname } }, logLevel: 'error', plugins: [{ name: 'bench', configureServer: (s) => { s.middlewares.use('/bench', (_, res) => { res.setHeader('content-type', 'text/html'); res.end('<!doctype html><style>body{margin:0}canvas{display:block}</style><canvas></canvas>'); }); } }] });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
try {
  const w = Number(states[0]?.['w'] ?? 1100), h = Number(states[0]?.['h'] ?? 720), tab = await browser.newPage({ viewport: { width: w, height: h } });
  tab.on('pageerror', (e) => { console.error(e.message); }); tab.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.error(m.text().slice(0, 600)); });
  await tab.goto('http://localhost:4397/bench');
  const urls = await tab.evaluate(async ({ states, w, h }) => {
    const { mountYard } = await import(/* @vite-ignore */ '/src/object/yard.ts' as string), motion = await import(/* @vite-ignore */ '/src/motion/yard.ts' as string), canvas = document.querySelector('canvas');
    if (!canvas) throw new Error('No canvas');
    const yard = await mountYard(canvas, { phone: Boolean(states[0]?.['phone']) }); yard.resize(w, h, 2); await yard.ready(); const start = structuredClone(yard.state);
    return states.map(({ send, ...s }) => { const world = motion.world(); if (send) { const [p, z, pass] = send as [string, string, boolean]; motion.send(world, p, z, pass); motion.settle(world); } Object.assign(yard.state, structuredClone(start), s); yard.render(world); yard.render(world); return canvas.toDataURL('image/png'); });
  }, { states, w, h });
  const n = Number(cols), tiles = await Promise.all(urls.map(async (u: string, i: number) => ({ input: await sharp(Buffer.from(u.slice(u.indexOf(',') + 1), 'base64')).flatten({ background: ground }).resize(w).toBuffer(), left: (i % n) * (w + 6), top: Math.floor(i / n) * (h + 6) })));
  await sharp({ create: { width: Math.min(n, tiles.length) * (w + 6) - 6, height: Math.ceil(tiles.length / n) * (h + 6) - 6, channels: 3, background: '#666' } }).composite(tiles).jpeg({ quality: 90 }).toFile(out);
} finally { await browser.close(); await server.close(); }
