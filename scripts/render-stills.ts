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
  // One plate each, lying down, all from the same frame: laid over each other they are the closed stack. The rest is moved out of the picture.
  ...(['interface', 'logic', 'data', 'delivery'] as const).map((plate, i) => [`plate-${plate}`, 1000, 640, 1800, false, {
    ...HERO, az: .62, el: .5, span: 3.1, y: .5, light: .25, lay: 1, bench: 0, explode: 0, lift: [0, 1, 2, 3, 4].map((n) => (n === i ? 0 : 100)),
  }] as const),
] as const;

const PARTS = ['picture', 'zone', 'rules', 'decision', 'door', 'photo', 'queue', 'reader', 'gate', 'copy', 'person'] as const;

/** The part of the frame that holds a plate. The same for all four, or they would no longer stack. */
const PLATE_BOX = { left: 300, top: 160, width: 1220, height: 970 };
const page = '<!doctype html><style>body{margin:0}canvas{display:block}</style><canvas></canvas>';
const server = await createServer({
  configFile: false, server: { port: 4399 }, logLevel: 'error',
  plugins: [{ name: 'bench', configureServer: (s) => { s.middlewares.use('/bench', (_, res) => { res.setHeader('content-type', 'text/html'); res.end(page); }); } }],
});
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
try {
  const only = process.argv[2] ?? ''; // part of a name, to render just those
  for (const [name, width, height, out, phone, state] of STILLS) {
    if (!name.includes(only)) continue;
    const tab = await browser.newPage({ viewport: { width, height } });
    await tab.goto('http://localhost:4399/bench');
    const url = await tab.evaluate(async ({ width, height, phone, state }) => {
      const path = '/src/object/index.ts', { mount } = await import(/* @vite-ignore */ path), canvas = document.querySelector('canvas');
      if (!canvas) throw new Error('No canvas');
      const object = await mount(canvas, { phone });
      object.resize(width, height, 2); Object.assign(object.state, state); await object.ready(); object.render(); object.render();
      return canvas.toDataURL('image/png');
    }, { width, height, phone, state });
    const picture = sharp(await sharp(Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')).resize(out).toBuffer());
    if (name.startsWith('plate-')) picture.extract(PLATE_BOX);
    await picture.webp({ quality: 80, alphaQuality: 70 }).toFile(`src/assets/stills/${name}.webp`);
    await tab.close();
  }
  // The stations of the two project diagrams, from scripts/parts.ts. A picture is 4.8 units square; case.css counts in those units.
  for (const name of PARTS) {
    if (!`part-${name}`.includes(only)) continue;
    const tab = await browser.newPage({ viewport: { width: 600, height: 600 } });
    tab.on('pageerror', (e) => { console.error(e); });
    await tab.goto('http://localhost:4399/bench');
    const url = await tab.evaluate(async (name) => {
      const path = '/scripts/parts.ts', { drawPart } = await import(/* @vite-ignore */ path), canvas = document.querySelector('canvas');
      if (!canvas) throw new Error('No canvas');
      await drawPart(canvas, name, 600, 4.8);
      return canvas.toDataURL('image/png');
    }, name);
    await sharp(Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')).resize(900).webp({ quality: 80, alphaQuality: 70 }).toFile(`src/assets/stills/part-${name}.webp`);
    await tab.close();
  }
} finally { await browser.close(); await server.close(); }
