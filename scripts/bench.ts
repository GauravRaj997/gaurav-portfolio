// Look-development: draws the object in given states on one sheet, on the page's own ground.  node scripts/bench.ts <out.jpg> '<json: [{...state, w?, h?, at?: scene of src/motion/poses.ts}]>'
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { createServer } from 'vite';
const [out = 'review/bench/sheet.jpg', list = '[{}]', cols = '2', ground = '#1d1c1a'] = process.argv.slice(2);
const states = JSON.parse(list) as Record<string, unknown>[];
const server = await createServer({ configFile: false, server: { port: 4397, hmr: false }, resolve: { alias: { '~': new URL('../src', import.meta.url).pathname } }, logLevel: 'error', plugins: [{ name: 'bench', configureServer: (s) => { s.middlewares.use('/bench', (_, res) => { res.setHeader('content-type', 'text/html'); res.end('<!doctype html><style>body{margin:0}canvas{display:block}</style><canvas></canvas>'); }); } }] });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
try {
  const w = Number(states[0]?.['w'] ?? 900), h = Number(states[0]?.['h'] ?? 720), tab = await browser.newPage({ viewport: { width: w, height: h } });
  tab.on('pageerror', (e) => { console.error(e.message); }); tab.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.error(m.text().slice(0, 600)); });
  await tab.goto('http://localhost:4397/bench');
  const urls = await tab.evaluate(async ({ states, w, h, study, tone }) => {
    const path = '/src/object/index.ts', from = '/src/motion/poses.ts', { mount, CLOSED } = await import(/* @vite-ignore */ path), { poseAt } = await import(/* @vite-ignore */ from), box = { x: .5, y: .5, h: .5 }, canvas = document.querySelector('canvas');
    if (!canvas) throw new Error('No canvas');
    const { LOOKS: looks } = await import(/* @vite-ignore */ '/src/object/materials.ts' as string); const object = await mount(canvas, { phone: Boolean(states[0]?.['phone']), look: { ...looks[study], ...(tone ? { tone } : {}) } }); object.resize(w, h, 2); await object.ready();
    const start = structuredClone(object.state);
    const shots = states.map(({ parts, at, ...s }) => { Object.assign(object.state, structuredClone(start), { parts: { ...CLOSED, ...(parts as object) } }, at === undefined ? {} : poseAt(at, { letter: box, apart: box, screen: box, together: box }, { pull: 0, tiltX: 0, tiltY: 0, loose: 0, glance: 0 }, states[0]?.['phone'] ? 'tall' : 'wide'), s); object.render(); object.render(); return canvas.toDataURL('image/png'); });
    console.log(JSON.stringify(object.cost())); return { shots, cost: object.cost() };
  }, { states, w, h, study: process.env['STUDY'] ?? 'studio', tone: Number(process.env['TONE'] ?? 0) });
  console.log(urls.cost);
  if (ground === 'none') { for (const [i, u] of urls.shots.entries()) await sharp(Buffer.from((u as string).slice((u as string).indexOf(',') + 1), 'base64')).webp({ quality: 90 }).toFile(out.replace(/\.\w+$/, `-${i}.webp`)); process.exitCode = 0; }
  else {
  const n = Number(cols), tiles = await Promise.all(urls.shots.map(async (u: string, i: number) => ({ input: await sharp(Buffer.from(u.slice(u.indexOf(',') + 1), 'base64')).flatten({ background: ground }).resize(w).toBuffer(), left: (i % n) * (w + 6), top: Math.floor(i / n) * (h + 6) })));
  await sharp({ create: { width: Math.min(n, tiles.length) * (w + 6) - 6, height: Math.ceil(tiles.length / n) * (h + 6) - 6, channels: 3, background: '#666' } }).composite(tiles).jpeg({ quality: 90 }).toFile(out); }
} finally { await browser.close(); await server.close(); }
