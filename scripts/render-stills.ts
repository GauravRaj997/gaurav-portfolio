// Renders the object's fallback pictures from the same code that draws it live. Run after any change in src/object:
//   node scripts/render-stills.ts
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { createServer } from 'vite';

/** name, CSS width and height (drawn at 2x), width of the file, phone model, scene, height of the letter in the picture. Poses come from src/motion/poses.ts, so a still is the live object's own frame. */
const STILLS = [
  ['letter', 1200, 900, 2000, false, 0, .6],
  ['letter-clear', 1200, 900, 2000, false, 0, .6], // the same with clear glass, for a product to stand behind it
  ['letter-evening', 1200, 900, 2400, false, -1, .6], // the last frame of the homepage
  ['apart', 1500, 820, 2400, false, 1, .5],
  ['apart-tall', 420, 560, 840, true, 1, .46],
] as const;
/** One plate each, lying down, all from the same frame: laid over each other they are the closed stack. */
const SINGLE = ['face', 'logic', 'data', 'base'] as const, NAMES = { face: 'interface', logic: 'logic', data: 'data', base: 'delivery' } as const;

const PARTS = ['blank', 'picture', 'zone', 'rules', 'decision', 'door', 'photo', 'queue', 'reader', 'gate', 'copy', 'person'] as const;

/** The part of the frame that holds a plate. The same for all four, or they would no longer stack. */
const PLATE_BOX = { left: 300, top: 160, width: 1220, height: 970 };
const page = '<!doctype html><style>body{margin:0}canvas{display:block}</style><canvas></canvas>';
const server = await createServer({
  configFile: false, server: { port: 4399 }, resolve: { alias: { '~': new URL('../src', import.meta.url).pathname } }, logLevel: 'error',
  plugins: [{ name: 'bench', configureServer: (s) => { s.middlewares.use('/bench', (_, res) => { res.setHeader('content-type', 'text/html'); res.end(page); }); } }],
});
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
try {
  const only = process.argv[2] ?? ''; // part of a name, to render just those
  const draw = async (name: string, width: number, height: number, out: number, phone: boolean, scene: number, h: number, single?: string) => {
    if (!name.includes(only)) return;
    const tab = await browser.newPage({ viewport: { width, height } });
    await tab.goto('http://localhost:4399/bench');
    const url = await tab.evaluate(async ({ width, height, phone, scene, h, single, clear }) => {
      const at = '/src/object/index.ts', from = '/src/motion/poses.ts', { mount, CLOSED } = await import(/* @vite-ignore */ at), { poseAt, closingPose } = await import(/* @vite-ignore */ from), canvas = document.querySelector('canvas');
      if (!canvas) throw new Error('No canvas');
      const object = await mount(canvas, { phone }), box = { x: .5, y: .5, h };
      object.resize(width, height, 2);
      Object.assign(object.state, scene < 0 ? closingPose(1, box, { pull: 0, tiltX: 0, tiltY: 0, loose: 0, glance: 0 }, 'wide') : poseAt(scene, { letter: box, apart: box, screen: box, together: box }, { pull: 0, tiltX: 0, tiltY: 0, loose: 0, glance: 0 }, phone ? 'tall' : 'wide'), { sleep: clear ? .1 : 1 });
      if (single) Object.assign(object.state, { az: .62, el: .5, span: 3.1, light: -.8, lay: 1, bench: 0, parts: Object.fromEntries(Object.entries(CLOSED).map(([part, place]) => [part, part === single ? place : [0, 0, -300, 0, 0, 0]])) });
      await object.ready(); object.render(); object.render();
      return canvas.toDataURL('image/png');
    }, { width, height, phone, scene, h, single, clear: name.endsWith('-clear') });
    const picture = sharp(await sharp(Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')).resize(out).toBuffer());
    if (single) picture.extract(PLATE_BOX);
    await picture.webp({ quality: 82, alphaQuality: 80 }).toFile(`src/assets/stills/${name}.webp`);
    await tab.close();
  };
  for (const [name, width, height, out, phone, scene, h] of STILLS) await draw(name, width, height, out, phone, scene, h);
  for (const part of SINGLE) await draw(`plate-${NAMES[part]}`, 1000, 640, 1800, false, 0, .6, part);
  // The finished frame with its glass clear, for the page without a live object: cut to 1.38 to each side, 1.465 up and 1.74 down of the display's middle. stage.css lays it round the board.
  for (const [name, shape] of [['frame', 'wide'], ['frame-tall', 'tall']] as const) {
    if (!name.includes(only)) continue;
    const tab = await browser.newPage({ viewport: { width: 1000, height: 1000 } }); await tab.goto('http://localhost:4399/bench');
    const { url, a, z } = await tab.evaluate(async (shape) => {
      const at = '/src/object/index.ts', from = '/src/motion/poses.ts', { mount, CLOSED } = await import(/* @vite-ignore */ at), { poseAt, SCENE } = await import(/* @vite-ignore */ from), canvas = document.querySelector('canvas');
      if (!canvas) throw new Error('No canvas');
      const object = await mount(canvas, { phone: shape === 'tall' }), box = { x: .5, y: .5, h: .6 }, away = [0, 0, -300, 0, 0, 0]; object.resize(1000, 1000, 2);
      Object.assign(object.state, poseAt(SCENE.product, { letter: box, apart: box, screen: box, together: box }, { pull: 0, tiltX: 0, tiltY: 0, loose: 0, glance: 0 }, shape), { wake: 1, bench: 0, parts: { ...CLOSED, logic: away, data: away, base: away } });
      await object.ready(); object.render(); object.render(); return { url: canvas.toDataURL('image/png'), a: object.project('face', -1.38, 1.465, 0) as [number, number], z: object.project('face', 1.38, -1.74, 0) as [number, number] };
    }, shape);
    await sharp(Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')).extract({ left: Math.round(a[0] * 2), top: Math.round(a[1] * 2), width: Math.round((z[0] - a[0]) * 2), height: Math.round((z[1] - a[1]) * 2) }).webp({ quality: 84, alphaQuality: 90 }).toFile(`src/assets/stills/${name}.webp`); await tab.close();
  }
  // GateGard's yard, before its model has loaded: the same frame the model starts with, for a wide window and for a phone.
  for (const [name, width, height, out, phone] of [['yard', 1100, 748, 1700, false], ['yard-tall', 390, 415, 860, true]] as const) {
    if (!name.includes(only)) continue;
    const tab = await browser.newPage({ viewport: { width, height } }); await tab.goto('http://localhost:4399/bench');
    await tab.addStyleTag({ url: 'https://api.fontshare.com/v2/css?f[]=general-sans@500&display=block' }).catch(() => undefined);
    const url = await tab.evaluate(async ({ width, height, phone }) => {
      await document.fonts.load('500 96px "General Sans"').catch(() => undefined);
      const { mountYard } = await import(/* @vite-ignore */ '/src/object/yard.ts' as string), motion = await import(/* @vite-ignore */ '/src/motion/yard.ts' as string), { VIEW } = await import(/* @vite-ignore */ '/src/motion/yard.ts' as string), canvas = document.querySelector('canvas');
      if (!canvas) throw new Error('No canvas');
      const yard = await mountYard(canvas, { phone }), w = motion.world(), view = VIEW[phone ? 'tall' : 'wide']; motion.send(w, 'bicycle', 'walkway', false); motion.settle(w);
      yard.resize(width, height, 2); Object.assign(yard.state, { az: view.az, el: view.el, span: view.span, y: view.y, at: view.at('walkway'), zone: 'walkway', verdict: 'shut', glow: 1, look: [w.pieces.bicycle.x, w.pieces.bicycle.z] }); await yard.ready(); yard.render(w); yard.render(w);
      return canvas.toDataURL('image/png');
    }, { width, height, phone });
    await sharp(Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')).resize(out).webp({ quality: 80, alphaQuality: 80 }).toFile(`src/assets/stills/${name}.webp`); await tab.close();
  }
  // Brushed metal for the plates on the case studies: long streaks of two lengths, in grey. The page gives it its colour and its light.
  if ('grain'.includes(only)) {
    const streaks = (long: number, sigma: number) => sharp({ create: { width: long, height: 700, channels: 3, background: '#808080', noise: { type: 'gaussian', mean: 128, sigma } } }).greyscale().resize(1400, 700, { fit: 'fill', kernel: 'cubic' }).png().toBuffer();
    await sharp(await sharp(await streaks(7, 13)).composite([{ input: await streaks(60, 22), blend: 'soft-light' }]).png().toBuffer()).greyscale().webp({ quality: 58 }).toFile('src/assets/stills/grain.webp');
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
    const drawn = sharp(Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
    await (name === 'blank' ? drawn.extract({ left: 200, top: 384, width: 870, height: 530 }) : drawn.resize(900)).webp({ quality: name === 'blank' ? 86 : 80, alphaQuality: 70 }).toFile(`src/assets/stills/part-${name}.webp`);
    await tab.close();
  }
} finally { await browser.close(); await server.close(); }
