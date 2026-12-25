// The homepage's object: one canvas that stands in the hero, comes apart in the layers chapter, and lies in the footer.
// Scenes say what is going on (how far apart, how far scrolled, where the light is); this file turns that into a pose.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { MachinedObject, ObjectState } from '~/object';
import type { Point } from '~/object/engrave';
import { all, clamp, lerp, one, pick, smooth } from './dom';
import type { Mode } from './mode';
import type { Scene } from './setup';

type Pose = Pick<ObjectState, 'az' | 'el' | 'span' | 'x' | 'y' | 'light' | 'lay' | 'bench'>;
type Hero = Omit<Pose, 'span' | 'x' | 'y'>;
interface PoseSet { hero: Hero; open: Pose; foot: Pose }
const HERO: Hero = { az: -.44, el: .1, light: .5, lay: 0, bench: 1 };
const POSES: Record<'wide' | 'tall', PoseSet> = {
  wide: { hero: HERO, open: { az: .74, el: .2, span: 6.3, x: .61, y: .365, light: -.06, lay: 0, bench: 1 }, foot: { az: -.34, el: .05, span: 2.15, x: .5, y: 1.17, light: .55, lay: 0, bench: 0 } },
  tall: { hero: HERO, open: { az: .62, el: .46, span: 11.5, x: .5, y: .46, light: .1, lay: 1, bench: 0 }, foot: { az: -.34, el: .05, span: 3.9, x: .5, y: 1.05, light: .55, lay: 0, bench: 0 } },
};
const KEYS = ['az', 'el', 'span', 'x', 'y', 'light', 'lay', 'bench'] as const;
/** Where in the layers chapter each plate gets its turn. */
export const STEPS = [.04, .28, .52, .76] as const;
/** Pixel ratio is capped: 2 costs about twelve frames a second on the desktop. */
const RATIO = { wide: 1.5, tall: 1.75 } as const;
const PLATE_INDEX = [0, 1, 2, 3] as const;
// Where the four plates sit in open.webp (rendered 1500 by 900), for when there is no live object to ask.
const STILL_ANCHORS: readonly Point[] = [[468, 602], [732, 578], [895, 548], [1049, 514]];

const root = document.documentElement, layersPin = one('.layers-pin'), layers = one('#layers'), slotBox = one('.slot'), canvas = one<HTMLCanvasElement>('.set canvas');
export const labels = all('.plates li'), leaders = all<SVGPolylineElement>('.leaders polyline');

/** Written by the scenes, read once a frame. */
export const progress = { enter: 0, open: 0, onStage: true, inFooter: false, footer: 0 };
/** Manual separation, on a spring, 0 to 1. */
export const spring = { x: 0, v: 0, to: 0 };
/** One saved result on its way through the plates. `on` is how much of the journey's pose is in. */
export const ride = { trip: -1, rest: 0, rank: 0, on: 0, plate: 0 };
const tilt = { x: { x: 0, v: 0, to: 0 }, y: { x: 0, v: 0, to: 0 } };

let mode: Mode = { tall: false, short: false, still: false, flat: false, smooth: false };
let object: MachinedObject | null = null, loading = false, born = 0;
let host: HTMLElement | null = null, frame = 0, lastKey = '', active = -1, layersTop = 0;
let anchors: [x: number, y: number, w: number][] | null = null; // where each caption's rule starts; fixed inside the pin, so read once per layout
const slot = { span: 5, x: .5, y: .5 }; // hero pose, read from the space the type leaves for it
const shape = () => (mode.tall ? 'tall' : 'wide');

function measure() {
  anchors = null;
  layersTop = layers.offsetTop;
  const b = slotBox.getBoundingClientRect();
  Object.assign(slot, { span: 2.79 * innerHeight / b.height, x: b.left / innerWidth, y: (b.top + scrollY + b.height / 2) / innerHeight });
}

function pose({ state: s }: MachinedObject) {
  const set = POSES[shape()], { tall } = mode;
  s.trip = ride.trip; s.rest = ride.rest; s.rank = ride.rank;
  if (progress.inFooter) {
    Object.assign(s, set.foot); s.trip = -1; s.rank = 0; s.explode = 0; s.lift = [0, 0, 0, 0];
    if (mode.short) { s.span *= 1.7; s.y = 1.03; } // low screens: smaller, so it stays clear of the links
    s.az += tilt.x.x * .1; s.el += tilt.y.x * .05; s.light += (progress.footer - .5) * .9;
    return;
  }
  // One column (tall): the object leaves with the hero and comes back with its own chapter, so no text ever crosses it.
  // Wide: it stays put while the page moves past, and turns towards its open pose on the way.
  const p = progress.open, gone = scrollY / innerHeight, due = Math.max(0, layersTop - scrollY) / innerHeight;
  const t = mode.flat ? 0 : tall ? +(gone > .7) : smooth(progress.enter);
  // Narrow desktops: back away so the open object keeps its place beside the heading. Low windows and short phones: smaller and higher, clear of the captions.
  const wide = tall ? 1 : Math.max(1, 1.5 * innerHeight / innerWidth), short = Math.max(0, (tall ? 820 : 800) / innerHeight - 1);
  const from: Pose = { ...set.hero, ...slot }, to: Pose = { ...set.open, span: set.open.span * wide * (1 + short), y: set.open.y - (tall ? .18 : .12) * short };
  if (tall) { from.y -= gone; to.y += due; }
  for (const k of KEYS) s[k] = lerp(from[k], to[k], t);
  const pulled = spring.x * (1 - t);
  s.explode = Math.max(pulled * .62, ride.on * (tall ? 1 : 1.25), t * (tall ? .34 * clamp(1 - due) : .34) + .66 * smooth(clamp(p / .3)));
  s.az += -.36 * pulled + tilt.x.x * lerp(.17, .06, t) + (p - .4) * (tall ? .5 : .34) * t;
  s.el += tilt.y.x * lerp(.07, .03, t) + .08 * pulled;
  s.span *= (1 + .34 * pulled) * (1 + (tall ? 0 : .16) * ride.on);
  s.y -= (tall ? 0 : .02) * ride.on; s.x -= (tall ? 0 : .03) * pulled;
  s.light += (.5 - p) * .5 * t + Math.sin((performance.now() - born) / 2600) * .09;
  // Each plate rises as its text arrives and sinks as the next takes over, so the scroll is always moving something.
  // On a journey the plates are level again while the light is between two of them, so their holes line up.
  for (const i of PLATE_INDEX) {
    const reading = 1 - Math.abs(p - STEPS[i] - .11) / .19, riding = 1 - Math.min(Math.abs(ride.plate - i), i ? 9 : 4 - ride.plate) * 2.2;
    s.lift[i] = t * (tall ? .16 : .26 + .16 * ride.on) * smooth(clamp(lerp(reading, riding, ride.on)));
  }
}

function moveInto(next: HTMLElement) {
  if (!object) return;
  if (host !== next) { host?.classList.remove('live'); next.append(canvas); host = next; }
  next.classList.add('live'); measure();
  object.resize(next.clientWidth, next.clientHeight, Math.min(devicePixelRatio, RATIO[shape()]));
  frame = 0; pose(object); object.render(); // resizing empties the canvas; never show it empty
}

/** A line from each plate to its caption. */
function drawLeaders() {
  const { tall } = mode;
  if (!anchors) {
    const box = layersPin.getBoundingClientRect();
    anchors = labels.map((li) => { const r = li.getBoundingClientRect(); return [r.left - box.left, r.top - box.top - (tall ? 0 : 16), r.width]; });
  }
  const [size, top] = innerHeight < 760 ? [.8, .01] : [1, -.04]; // the picture's height and place in the window, as in layers.css
  const pictured = (i: number): Point => { const [x, y] = pick(STILL_ANCHORS, i); return [innerWidth * .6 + (x - 750) / 900 * size * innerHeight, (y / 900 * size + top) * innerHeight]; };
  for (const i of PLATE_INDEX) {
    const [lx, ly, w] = pick(anchors, i), [x, y] = !object || mode.still ? pictured(i) : tall ? object.project(i, -1.2, -.9) : object.project(i, [-.2, .5, .7, .8][i] ?? 0, -1.28, .08);
    const points = tall ? [[x, y], [lx, y + Math.abs(x - lx) * .5], [lx, ly]] : [[x, y], [x, ly], [lx, ly], [lx + w * .92, ly]];
    pick(leaders, i).setAttribute('points', points.map((p) => p.map((n) => n.toFixed(1)).join()).join(' '));
  }
}

/** Which caption is being read. `again` redraws even if it has not changed. */
export function focusPlate(p: number, again = false) {
  const n = STEPS.findLastIndex((at) => p >= at);
  if (n === active && !again) return;
  active = n;
  if (!object && !mode.tall) drawLeaders();
  for (const set of [labels, leaders]) set.forEach((node, i) => { node.classList.toggle('on', i <= n); node.classList.toggle('now', i === n); });
}

const settle = (o: { x: number; v: number; to: number }, stiffness: number, damping: number, dt: number) => { o.v += ((o.to - o.x) * stiffness - o.v * damping) * dt; o.x += o.v * dt; };
function tick(_time: number, ms: number) {
  if (!object || document.hidden || !(progress.onStage || progress.inFooter)) return;
  const dt = Math.min(ms, 34) / 1000;
  settle(spring, 130, 13, dt); settle(tilt.x, 22, 7, dt); settle(tilt.y, 22, 7, dt);
  const key = [mode.tall && !progress.inFooter ? Math.floor(scrollY) : 0, progress.enter, progress.open, progress.footer, spring.x, ride.trip, ride.rest, ride.on, ride.rank, tilt.x.x, tilt.y.x].map((n) => n.toFixed(3)).join();
  // Nothing moving but the slow light: half rate is enough. In the footer the light follows scroll, so there is nothing to draw.
  if (key === lastKey && frame > 3 && (progress.inFooter || frame++ % 2)) return;
  lastKey = key; frame++;
  pose(object); object.render();
  if (!progress.inFooter && progress.enter > .9) drawLeaders();
}

/** Downloads the object and swaps it in for the still, which it matches. Safe to call again after a layout change. */
export async function bringObject(): Promise<void> {
  if (object || loading || mode.still || root.classList.contains('nogl')) return;
  loading = true;
  try {
    const { mount } = await import('~/object'), o = await mount(canvas, { phone: mode.tall });
    canvas.addEventListener('webglcontextlost', () => { object = null; host?.classList.remove('live'); root.classList.remove('gl'); root.classList.add('nogl'); }, { once: true });
    const set = one(progress.inFooter ? '.foot-set' : '.stage .set');
    measure(); o.resize(set.clientWidth, set.clientHeight, Math.min(devicePixelRatio, RATIO[shape()]));
    pose(o); await o.ready(); o.render(); // the shadow map and shaders are warm before anyone sees it
    object = o; born = performance.now();
    if (mode.still) return; // the setting changed while it was being built; it waits
    moveInto(set);
    root.classList.add('gl');
    if (mode.tall && scrollY < 40) spring.v = 2.6; // it gives a little by itself, once: a hint that it comes apart
    ScrollTrigger.refresh();
  } catch {
    root.classList.add('nogl'); // the rendered stills stay in place, and hero.css puts away the controls that would pull nothing
  } finally { loading = false; }
}

export const stage: Scene = ({ mode: now, signal }) => {
  mode = now; active = -1; anchors = null;
  for (const l of leaders) l.setAttribute('pathLength', '1');
  if (mode.still) {
    host?.classList.remove('live'); root.classList.remove('gl');
    const draw = () => { anchors = null; if (!mode.tall && innerHeight > 559) drawLeaders(); };
    for (const node of [...leaders, ...labels]) node.classList.add('on');
    draw(); addEventListener('resize', draw, { signal });
    return;
  }
  const stageSet = one('.stage .set'), footSet = one('.foot-set');
  if (object) root.classList.add('gl');
  ScrollTrigger.create({ trigger: '.stage', start: 'top bottom', end: 'bottom top', onToggle: (t) => { progress.onStage = t.isActive; } });
  ScrollTrigger.create({
    trigger: '.foot', start: 'top bottom', end: 'bottom bottom', onUpdate: (t) => { progress.footer = t.progress; },
    onToggle: (t) => { progress.inFooter = t.isActive || t.progress === 1; moveInto(progress.inFooter ? footSet : stageSet); },
  });
  gsap.ticker.add(tick);
  let w = innerWidth;
  // On a phone the browser's own bar comes and goes while scrolling; only a new width is a new layout.
  addEventListener('resize', () => { measure(); if (host && (innerWidth !== w || !mode.tall)) moveInto(host); w = innerWidth; }, { signal });
  if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', (e) => { tilt.x.to = e.clientX / innerWidth * 2 - 1; tilt.y.to = e.clientY / innerHeight * 2 - 1; }, { passive: true, signal });
  measure(); if (object) moveInto(host ?? stageSet);
  signal.addEventListener('abort', () => { gsap.ticker.remove(tick); for (const node of [...labels, ...leaders]) node.classList.remove('on', 'now'); }, { once: true });
};
