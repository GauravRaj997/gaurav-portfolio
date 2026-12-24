// The X-ray: a product built like the monogram. The screenshot is the interface plate; under it, same size and in register,
// sit a copper logic plate and a blued-steel data plate.
import { gsap } from 'gsap';
import { all, clamp, make, maybe, one, pick } from './dom';
import type { Drawing } from './drawings';
import { EASE, TIME } from './tokens';

const NS = 'http://www.w3.org/2000/svg';
const path = (d: string, look: string, unit = false) => {
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', d); p.setAttribute('class', look); if (unit) p.setAttribute('pathLength', '1');
  return p;
};

function buildPlate(d: Drawing): HTMLElement {
  const plate = make('div', `under ${d.metal}`);
  plate.tabIndex = -1; plate.setAttribute('role', 'group'); plate.setAttribute('aria-label', d.name);
  const layer = (...paths: SVGPathElement[]) => {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${d.w} ${d.h}`); svg.setAttribute('aria-hidden', 'true');
    svg.append(...paths); plate.append(svg);
  };
  // Every cut is drawn twice: its shadowed wall, and its lit wall a pixel lower. Runs go over the pads, pockets under.
  const pockets = d.pockets.map(([x, y, w, h]) => `M${x} ${y}h${w}v${h}h${-w}z`).join(''), runs = d.runs.join('');
  layer(path(pockets, 'cut-lit'), path(pockets, 'cut'));
  for (const { at: [x, y, w, h], lines, look, size } of d.cells) {
    const c = make('div', `cell ${look}`);
    Object.assign(c.style, { left: `${x / d.w * 100}%`, top: `${y / d.h * 100}%`, width: `${w / d.w * 100}%`, height: `${h / d.h * 100}%` });
    c.style.setProperty('--s', `${size / d.w * 100}cqw`);
    lines.forEach((t, i) => { c.append(make(lines.length > 1 && !i ? 'strong' : 'span', '', t)); });
    plate.append(c);
  }
  layer(path(runs, 'groove-lit'), path(runs, 'groove'), ...d.runs.map((r) => path(r, 'run', true)));
  plate.append(make('i', 'pass-light'));
  return plate;
}

export interface XrayOptions {
  plates: readonly Drawing[];
  still: boolean;
  signal: AbortSignal;
  /** 'top': plates rise and lie back above the exposed one. 'left': the screen stands off to the left. */
  side?: 'top' | 'left';
  /** How far the screen leans, in degrees. */
  turn?: number;
  /** Called with 0 to 1 as it opens, for whatever moves aside. */
  place?: (open: number) => void;
  onChange?: (open: boolean) => void;
  onReveal?: (plate: number) => void;
}
export interface Xray {
  readonly open: boolean;
  readonly plates: readonly HTMLElement[];
  set(open: boolean, options?: { plate?: number; focus?: boolean }): void;
  /** Sends a light from Save through the plates; `then` runs when it reaches the data. `stopped`: refused, it goes no further than the rule. */
  light(then: (() => void) | null, stopped?: boolean): gsap.core.Timeline;
}

/** host holds .bed > .lid (the screen) and .lift (the tab you pull). Its controls are the .xbar inside it, or the one named by data-bar. */
export function xray(host: HTMLElement, { plates, still, signal, side = 'top', turn = 74, place, onChange, onReveal }: XrayOptions): Xray {
  const lid = one('.lid', host), lift = one('.lift', host), bar = maybe('.xbar', host) ?? one(host.dataset['bar'] ?? '.xbar'), bed = one('.bed', host), shut = one('.shut', bar);
  const unders = plates.map(buildPlate), top = side === 'top', logic = pick(unders, 0), data = unders[1];
  bed.prepend(...unders.slice().reverse()); // data at the bottom, logic directly under the screen
  const s = { a: 0, b: 0 }; // how far the screen is lifted, and the logic plate after it
  let open = false, shown = 0, drag: readonly [number, number] | null = null, moved = false;
  const on = <E extends keyof HTMLElementEventMap>(node: HTMLElement, type: E, fn: (e: HTMLElementEventMap[E]) => void) => { node.addEventListener(type, fn, { signal }); };

  const pose = (node: HTMLElement, t: number, level: number, depth: number) => {
    // The free edge lifts first, then the weight follows.
    const tip = Math.pow(clamp(t), .75) + Math.max(0, t - 1), go = t * t * (3 - 2 * t);
    const h = bed.offsetHeight, size = top ? h : bed.offsetWidth;
    const angle = tip * (top ? turn : 58), rad = angle * Math.PI / 180, far = size * go * (top ? 1.035 : 1.05);
    // Held clear of the plate below: whatever part of the leaning screen is still over it stays in front of it.
    // When the next plate comes up as well, the screen steps forward to let it in underneath.
    const z = depth - level * 40 + Math.sin(clamp(level) * Math.PI) * h * .6 + Math.sin(rad) * Math.min(size, Math.max(0, size - far) / Math.cos(rad));
    node.style.transform = top
      ? `translate3d(0, ${-far - level * h * .085}px, ${z}px) rotateX(${angle}deg)`
      : `translate3d(${-far}px, ${-h * .02 * go}px, ${z}px) rotateY(${-angle}deg)`;
  };
  const draw = () => {
    const live = s.a > .0005;
    host.classList.toggle('lifting', live);
    logic.style.visibility = live ? 'visible' : 'hidden';
    if (data) data.style.visibility = live && s.b > .0005 ? 'visible' : 'hidden';
    if (live || lid.style.transform) pose(lid, s.a, s.b, 2);
    if (data) pose(logic, s.b, 0, 1);
    place?.(s.a);
  };
  const settleOn = (n: number) => {
    shown = n;
    for (const b of all('[data-plate]', bar)) b.setAttribute('aria-pressed', String(Number(b.dataset['plate']) === n));
    for (const c of all('[data-for]', bar)) c.hidden = Number(c.dataset['for']) !== n;
    unders.forEach((u, i) => u.toggleAttribute('inert', i !== n));
  };
  /** A light crosses the exposed plate while the runs fill, from the source to the region it feeds. */
  const reveal = () => {
    const u = pick(unders, shown), runs = all<SVGPathElement>('.run', u);
    onReveal?.(shown);
    if (still) { gsap.set(runs, { strokeDashoffset: 0 }); return; }
    gsap.fromTo(runs, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: TIME.light, stagger: .08, ease: EASE.separate, delay: .3, overwrite: true });
    gsap.fromTo(one('.pass-light', u), { xPercent: -140 }, { xPercent: 420, duration: TIME.glance, ease: EASE.separate, delay: .15, overwrite: true });
  };
  const set: Xray['set'] = (next, { plate = 0, focus = true } = {}) => {
    const was = open;
    open = next;
    lift.setAttribute('aria-expanded', String(open));
    host.classList.toggle('open', open); bar.classList.toggle('up', open);
    bar.toggleAttribute('inert', !open); lift.toggleAttribute('inert', open);
    onChange?.(open);
    if (open) { settleOn(Math.min(plate, unders.length - 1)); reveal(); }
    const to = { a: open ? 1 : 0, b: open ? shown : 0 };
    if (still) { gsap.killTweensOf(s); Object.assign(s, to); draw(); }
    // It seats with a little give when it opens, and drops back with its own weight.
    else gsap.to(s, { ...to, duration: open ? TIME.plate : TIME.reveal, ease: open ? EASE.seat : EASE.drop, onUpdate: draw, onComplete: draw, overwrite: true });
    const front = pick(unders, shown);
    if (open) front.style.visibility = 'visible'; // draw() gets there a frame later; a hidden plate cannot take the focus
    // A plate with controls takes the focus itself, so the next Tab is its first control and the way back comes after them.
    if (focus && was !== open) (!open ? lift : maybe('button', front) ? front : shut).focus({ preventScroll: true });
  };

  // Only a mouse pulls. Under a finger the tab and the screen are taps, so that a swipe always scrolls the page.
  for (const handle of lid.dataset['grab'] === undefined ? [lift] : [lift, lid]) {
    on(handle, 'pointerdown', (e) => {
      if (open || e.button || e.pointerType !== 'mouse') return;
      drag = [e.clientX, e.clientY]; moved = false; handle.setPointerCapture(e.pointerId); gsap.killTweensOf(s);
    });
    on(handle, 'pointermove', (e) => {
      if (!drag) return;
      const up = drag[1] - e.clientY, d = top ? up : Math.max(drag[0] - e.clientX, up);
      if (Math.abs(d) > 5 && !moved) { moved = true; settleOn(0); }
      if (!moved) return;
      s.a = 1 - Math.exp(-1.35 * Math.max(0, d) / (top ? Math.min(bed.offsetHeight * .5, innerHeight * .36) : bed.offsetWidth * .7)); // heavier the higher it goes
      draw();
    });
    const drop = () => { if (!drag) return; drag = null; if (moved) set(s.a > .5); };
    on(handle, 'pointerup', drop); on(handle, 'pointercancel', drop);
  }
  on(lift, 'click', () => { if (moved) moved = false; else set(true); });
  // A click or tap on the screen itself lifts it too. A drag or a swipe is not a click, and neither is moving the light.
  let at: readonly [number, number] = [0, 0];
  on(lid, 'pointerdown', (e) => { at = [e.clientX, e.clientY]; });
  on(lid, 'click', (e) => { if (!open && lift.offsetParent && Math.hypot(e.clientX - at[0], e.clientY - at[1]) < 6) set(true); });
  on(shut, 'click', () => { set(false); });
  for (const b of all('[data-plate]', bar)) on(b, 'click', () => {
    const n = Number(b.dataset['plate']);
    if (n === shown) return;
    settleOn(n); reveal();
    if (still) { s.b = n; draw(); } else gsap.to(s, { a: 1, b: n, duration: TIME.light, ease: n ? EASE.seat : EASE.drop, onUpdate: draw, overwrite: true });
  });
  for (const node of [host, bar]) on(node, 'keydown', (e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); set(false); } });

  bar.toggleAttribute('inert', true); lift.setAttribute('aria-expanded', 'false');
  settleOn(0); draw();

  signal.addEventListener('abort', () => {
    gsap.killTweensOf(s); unders.forEach((u) => { u.remove(); });
    lid.style.transform = ''; host.classList.remove('open', 'lifting'); bar.classList.remove('up'); lift.toggleAttribute('inert', false); lift.removeAttribute('aria-expanded'); place?.(0);
  }, { once: true });

  /** The journey from the layers chapter, in one second: Save, the rule, the plate tips to show the data taking the result, and up into the screen. */
  const light: Xray['light'] = (then, stopped = false) => {
    const tl = gsap.timeline(), way = all<SVGPathElement>('.run', logic).map((r) => r.getAttribute('d') ?? '');
    const hot = (u: HTMLElement, d: string, t: number) => {
      const p = path(d, 'hot', true); one('svg:last-of-type', u).append(p);
      tl.fromTo(p, { strokeDashoffset: .3 }, { strokeDashoffset: -1, duration: .42, ease: EASE.turn, onComplete: () => { p.remove(); } }, t);
    };
    hot(logic, (top && way.length > 2 ? way[3] : way[0]) ?? '', 0);
    if (stopped) return tl;
    tl.to(s, { b: .34, duration: .3, ease: EASE.settle, onUpdate: draw }, .22).to(s, { b: 0, duration: .3, ease: EASE.close, onUpdate: draw }, .52);
    if (data) all<SVGPathElement>('.run', data).forEach((r, i) => { hot(data, r.getAttribute('d') ?? '', .3 + (i % 2) * .06); });
    if (way[2]) hot(logic, way[2], .62);
    tl.call(() => then?.(), undefined, .74).fromTo(lid, { '--glow': 1 }, { '--glow': 0, duration: .6, ease: EASE.settle, immediateRender: false }, .78);
    return tl;
  };
  return { set, light, plates: unders, get open() { return open; } };
}
