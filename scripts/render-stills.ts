// Renders the object's fallback pictures from the same code that draws it live. Run after any change in src/object:
//   node scripts/render-stills.ts
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { createServer } from 'vite';

const HERO = { az: -.44, el: .1, span: 5.4, light: .5 };
/** name, CSS width and height (drawn at 2x), width of the file, phone model, state. The hero must match the live object's first pose. */
const STILLS = [
  ['hero', 1200, 900, 2040, false, HERO],
  ['hero-rim', 1200, 900, 2040, false, { ...HERO, light: -.62, key: .012, gain: .75, paint: .03 }],
  ['hero-apart', 1200, 900, 2040, false, { ...HERO, explode: .62, az: -.8, el: .18, span: 7.2 }],
  ['open', 1500, 900, 2550, false, { ...HERO, az: .836, el: .2, span: 6, y: .4, light: -.06, explode: 1 }],
  ['open-phone', 420, 560, 840, true, { ...HERO, az: .62, el: .46, span: 7, y: .535, light: .1, lay: 1, bench: 0, explode: 1 }],
] as const;

const page = '<!doctype html><style>body{margin:0}canvas{display:block}</style><canvas></canvas>';
const server = await createServer({
  configFile: false, server: { port: 4399 }, logLevel: 'error',
  plugins: [{ name: 'bench', configureServer: (s) => { s.middlewares.use('/bench', (_, res) => { res.setHeader('content-type', 'text/html'); res.end(page); }); } }],
});
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
try {
  for (const [name, width, height, out, phone, state] of STILLS) {
    const tab = await browser.newPage({ viewport: { width, height } });
    await tab.goto('http://localhost:4399/bench');
    const url = await tab.evaluate(async ({ width, height, phone, state }) => {
      const path = '/src/object/index.ts', { mount } = await import(/* @vite-ignore */ path), canvas = document.querySelector('canvas');
      if (!canvas) throw new Error('No canvas');
      const object = await mount(canvas, { phone });
      object.resize(width, height, 2); Object.assign(object.state, state); await object.ready(); object.render(); object.render();
      return canvas.toDataURL('image/png');
    }, { width, height, phone, state });
    await sharp(Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')).resize(out).webp({ quality: 80, alphaQuality: 70 }).toFile(`src/assets/stills/${name}.webp`);
    await tab.close();
  }
} finally { await browser.close(); await server.close(); }
