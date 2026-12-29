import { gsap } from 'gsap';
import { EdgesGeometry, LineBasicMaterial, LineSegments, type Material, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry } from 'three';
import { board } from '~/motion/board';
import { all, one, pick } from '~/motion/dom';
import { opened, surface } from '~/motion/machine';
import { type Box, poseAt, type Slots } from '~/motion/poses';
import { TIME } from '~/motion/tokens';
import { type MachinedObject, mount } from '~/object';
import { BODIES, type Body, type Concept, DISPLAY, frameAt, NAMES, PHASES } from '~/object/mechanism';

/** Seconds of the engineering layers closing up, before the machine starts. */
const LEAD = 1.2, LENGTH = LEAD + TIME.wake;
const LABEL: Record<Body, string> = { topLeft: 'Top left corner', top: 'Top rail', topRight: 'Top right corner', left: 'Left rail', bottomLeft: 'Bottom left corner', bottom: 'Bottom rail', bottomRight: 'Bottom right corner', right: 'Right block', arm: 'Inner arm' };
const TINT = [0xe07a5f, 0xf2cc8f, 0x81b29a, 0x6d9dc5, 0xc58fd1, 0xe9c46a, 0x7bc8c0, 0xd98880, 0x9aa5d8];
const room = one('.v-room'), stage = one('.v-stage'), page = one('.page'), under = one('.behind'), scrub = one<HTMLInputElement>('.v-scrub input'), names = one('.v-names'), entry = one('.entry'), side = one('.v-side');
const query = new URLSearchParams(location.search), touch = { pull: 0, tiltX: 0, tiltY: 0, loose: 0, glance: 0 }, pulse = { v: 0 };
let shape: 'wide' | 'tall' = 'wide', concept: Concept = 'chassis', object: MachinedObject | null = null, at = 0, way = 0, speed = 1, slots: Slots, rest = { x: 0, y: 0, w: 1, h: 1 }, lay = surface(under, page), dressed: (() => void) | null = null, building = 0;

const inspect = () => new Set(all<HTMLInputElement>('[name=inspect]:checked').map((i) => i.value));
function measure() {
  const w = room.clientWidth, h = room.clientHeight, tall = shape === 'tall', d = DISPLAY[concept], unit = tall ? Math.min(w * .93 / 2.75, h * .47 / 3.1) : h * .84 / 3.15;
  const size = lay.size(unit * d.h * 2), cx = tall ? w / 2 : w * .345, cy = tall ? h * .24 : h * .468;
  rest = { ...size, x: Math.round(cx - size.w / 2), y: Math.round(cy - size.h / 2) };
  const centre = { x: (rest.x + size.w / 2) / w, y: (rest.y + size.h / 2) / h }, box = (x: number, y: number, k: number): Box => ({ x, y, h: k });
  slots = { letter: box(.5, .5, .6), apart: tall ? box(.6, .5, .5) : box(.52, .55, .56), screen: { ...centre, h: size.h / d.h * 1.22 / h }, together: box(.5, .5, .5) };
  under.style.width = `${String(size.w)}px`; under.style.height = `${String(size.h)}px`;
  object?.resize(w, h, Math.min(2, Math.max(1.5, devicePixelRatio)));
}
const progress = () => Math.max(0, (at - LEAD) / TIME.wake);
function draw() {
  const m = Math.min(1, progress()), s = at < LEAD ? 1 + .66 * at / LEAD : 1.97;
  if (object) {
    const base = poseAt(at < LEAD ? s : 1.7, slots, touch, shape);
    Object.assign(object.state, base, opened(base, m, shape, concept), { trip: -1, rest: 0, pulse: pulse.v });
    object.render(); lay.lay(object, rest);
    names.hidden = !inspect().has('names');
    if (!names.hidden) [...names.children].forEach((n, i) => {
      const name = NAMES[i]; if (!name || !(n instanceof HTMLElement) || !object) return;
      const o = object.inspect.bodies[name].position, { outer, inner } = BODIES[name], pts = [...outer, ...inner], x = pts.reduce((t, p) => t + p[0], 0) / pts.length, y = pts.reduce((t, p) => t + p[1], 0) / pts.length, [px, py] = object.project('face', x + o.x, y + o.y, o.z);
      n.style.left = `${px.toFixed(0)}px`; n.style.top = `${py.toFixed(0)}px`;
    });
  }
  scrub.value = String(Math.round(at / LENGTH * 1000));
  const phase = PHASES.findLast(([, from]) => m >= from) ?? PHASES[0];
  one('.v-phase').textContent = at < LEAD ? 'Layers close' : phase[0]; one('.v-at').textContent = `${(m * 100).toFixed(0)} %, ${at.toFixed(2)} s`;
  side.classList.toggle('on', m >= 1); room.classList.toggle('usable', m >= 1);
}
let frames = 0, since = performance.now();
gsap.ticker.add((_t, ms) => {
  if (way) { at = Math.min(LENGTH, Math.max(0, at + way * speed * Math.min(ms, 50) / 1000 * (way < 0 ? 1.5 : 1))); if (at === 0 || at === LENGTH) way = 0; draw(); frames++; } else if (pulse.v > 0) draw();
  const now = performance.now(); if (now - since > 500) { one('.v-fps').textContent = way ? `${String(Math.round(frames * 1000 / (now - since)))} fps, ${String(object?.cost().calls ?? 0)} draw calls` : ''; frames = 0; since = now; }
});

/** Development only: colours, edges and the plane of the display. Undone before anything else is shown. */
function dress() {
  dressed?.(); dressed = null; const on = inspect(), o = object; if (!o) return;
  const undo: (() => void)[] = [];
  if (on.has('tint') || on.has('edges')) NAMES.forEach((name, i) => { o.inspect.bodies[name].traverse((m) => {
    if (!(m instanceof Mesh)) return; const mesh = m as Mesh;
    if (on.has('tint')) { const was = mesh.material, paint = new MeshStandardMaterial({ color: pick(TINT, i), metalness: .2, roughness: .6 }); mesh.material = paint; undo.push(() => { mesh.material = was; paint.dispose(); }); }
    if (on.has('edges')) { const lines = new LineSegments(new EdgesGeometry(mesh.geometry, 30), new LineBasicMaterial({ color: pick(TINT, i) })); lines.userData['added'] = true; mesh.add(lines); undo.push(() => { mesh.remove(lines); lines.geometry.dispose(); }); }
  }); });
  if (on.has('wire')) o.inspect.scene.traverse((m) => { if (m instanceof Mesh) for (const x of [m.material].flat() as Material[]) if ('wireframe' in x) { x.wireframe = true; undo.push(() => { x.wireframe = false; }); } });
  if (on.has('plane')) { const d = DISPLAY[concept], p = new Mesh(new PlaneGeometry(d.w * 2, d.h * 2), new MeshBasicMaterial({ color: 0x35d0ff, wireframe: true })); p.renderOrder = 9; const g = o.inspect.bodies.left.parent; g?.add(p); const follow = () => { p.position.z = frameAt(Math.min(1, progress()), concept).display + .004; }; gsap.ticker.add(follow); undo.push(() => { g?.remove(p); gsap.ticker.remove(follow); }); }
  dressed = () => { undo.forEach((f) => { f(); }); };
}
async function build() {
  const mine = ++building, old = one<HTMLCanvasElement>('canvas', room), canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true');
  dressed?.(); dressed = null; object?.inspect.renderer.dispose(); object?.inspect.renderer.forceContextLoss(); object = null; old.replaceWith(canvas);
  stage.dataset['shape'] = shape; (shape === 'tall' ? one('.entry-host') : page).append(entry); lay.clear(); lay = surface(under, page, concept);
  const made = await mount(canvas, { phone: shape === 'tall', concept }); if (mine !== building) { made.inspect.renderer.forceContextLoss(); return; }
  object = made; measure(); draw(); await made.ready(); dress(); draw(); document.documentElement.classList.add('ready');
}

names.replaceChildren(...NAMES.map((n) => { const s = document.createElement('span'); s.textContent = LABEL[n]; return s; }));
for (const li of all('.v-marks li')) li.style.left = `${((LEAD + Number(li.dataset['at']) * TIME.wake) / LENGTH * 98.6).toFixed(2)}%`;
const go = (t: number) => { way = 0; at = Math.min(LENGTH, Math.max(0, t)); draw(); }, stops = [0, ...PHASES.map(([, m]) => LEAD + m * TIME.wake)];
const DO: Record<string, () => void> = {
  play: () => { if (at >= LENGTH) at = 0; way = 1; }, pause: () => { way = 0; }, replay: () => { at = 0; way = 1; }, reverse: () => { if (at <= 0) at = LENGTH; way = -1; }, reset: () => { go(0); },
  back: () => { go(stops.findLast((s) => s < at - .01) ?? 0); }, next: () => { go(stops.find((s) => s > at + .01) ?? LENGTH); },
  together: () => { for (const v of all<HTMLVideoElement>('.v-three video')) { v.currentTime = 0; void v.play(); } },
};
for (const b of all('[data-do]')) b.addEventListener('click', () => { DO[b.dataset['do'] ?? '']?.(); });
scrub.addEventListener('input', () => { go(Number(scrub.value) / 1000 * LENGTH); });
for (const i of all<HTMLInputElement>('[name=speed]')) i.addEventListener('change', () => { speed = Number(i.value); });
for (const i of all<HTMLInputElement>('[name=shape]')) i.addEventListener('change', () => { shape = i.value as typeof shape; void build(); });
for (const i of all<HTMLInputElement>('[name=concept]')) i.addEventListener('change', () => { concept = i.value as Concept; void build(); });
for (const i of all<HTMLInputElement>('[name=inspect]')) i.addEventListener('change', () => { dress(); draw(); });
addEventListener('resize', () => { measure(); draw(); });
const beat = (then?: () => void) => { gsap.timeline().to(pulse, { v: 1.1, duration: .35, ease: 'power2.out' }).call(() => { then?.(); }).to(pulse, { v: 0, duration: .9, ease: 'power2.inOut' }); };
board({ still: false, signal: new AbortController().signal }, { onChange: () => { beat(); }, onRefuse: () => { beat(); }, onSave: (write) => { beat(write); } });
for (const [name, set] of [['shape', (v: string) => { shape = v as typeof shape; }], ['concept', (v: string) => { concept = v as Concept; }]] as const) { const v = query.get(name), i = v && document.querySelector<HTMLInputElement>(`[name=${name}][value=${v}]`); if (i) { i.checked = true; set(v); } }
/** For the capture scripts. */
Object.assign(window, { viewer: { m: (m: number) => { go(LEAD + m * TIME.wake); }, seconds: go, length: LENGTH, lead: LEAD, object: () => object } });
void build();
