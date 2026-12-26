// The opening chapter. Scrolling is the only clock: it gives one number, poses.ts turns that into a frame, and this file puts the frame on the
// page: the object on the canvas, the product's own HTML under the glass, and the words beside it. The canvas ends the page as well, in the footer.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { facing, matrixFor, type Quad } from '~/lib/homography';
import type { MachinedObject } from '~/object';
import { BLOCK, CORE, inset } from '~/object/outline';
import type { Point } from '~/object/engrave';
import { SCREEN } from '~/object/state';
import { SplitText } from 'gsap/SplitText';
import { board } from './board';
import { all, canDraw, lerp, one } from './dom';
import { type Box, closingPose, awake, editable, lampUp, named, poseAt, present, SCENE, sceneAt, type Slots, studioLight, type Touch, windowsFor } from './poses';
import { chapter as whereabouts } from './place';
import { jump, placeOf, stopTravel, topOf, travel, travelTo } from './scroll';
import type { Scene } from './setup';
import { EASE, TIME } from './tokens';

/** Pixel ratio is capped: above this nobody sees the difference and the graphics card does twice the work. */
const RATIO = { wide: 1.6, tall: 2 } as const;
const root = document.documentElement;
/** Loaded once per visit, also when the layout changes while it is on its way. */
let object: MachinedObject | null = null, loading: Promise<void> | null = null;
/** What the visitor adds to the pose. Springs, so that letting go looks like letting go. */
const touch: Touch = { pull: 0, tiltX: 0, tiltY: 0, loose: 0, glance: 0 };
/** One saved result on its way through the plates. */
const trip = { leg: -1, rest: 0 };
/** How far the light has crossed the front plate, 0 to 1. */
let lit = 0;
/** The last bolt of the page: it is turned home when everything else is, and comes out again when somebody scrolls back up. */
let seat = 0;
/** The plus on the form moves once, when the screen comes on: this can be used. */
let invited = false;
let lost = 0, glanced = false;
/** The scene to come back to after the layout changed: a new window size or a turned tablet moves every distance. */
let kept: number | null = null;
/** Lowered for good when this machine cannot keep up. */
let ratio: number | null = null;

/** No graphics card, or it was taken away: the chapter becomes an ordinary page, with the stills and the same working product. */
function withoutObject() {
  const { hash } = location, reading = document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('.igri, .hero, .layers, [data-nav]');
  one('.stage .set').append(one('.set canvas')); // out of the footer, so that its still shows again
  root.classList.add('nogl', 'flat'); gsap.matchMediaRefresh();
  if (scrollY > 40) (reading ?? placeOf(hash.slice(1))?.target)?.scrollIntoView();
}

const clipFrom = (outline: readonly Point[]) => `polygon(${outline.map(([x, y]) => `${((x / SCREEN.width + .5) * 100).toFixed(2)}% ${((.5 - y / SCREEN.height) * 100).toFixed(2)}%`).join()})`;
/** Asleep the page may only show through the glass in the letter; awake it fills the plate. */
const GLASS = inset(CORE, .02), WHOLE = inset(BLOCK, .082), CLIP = { glass: clipFrom(GLASS), screen: clipFrom(WHOLE) };
/** On the way: through the glass, and where the light has already passed (the same line as in glass() of materials.ts). Otherwise it shines through every gap in the letter. */
function clipAt(wake: number, w: number, h: number): string {
  const ahead = ([x, y]: Point) => wake * 4.5 - 2.1 - (x * .9 - y * .42), lit: Point[] = [];
  WHOLE.forEach((p, i) => {
    const q = WHOLE[(i + 1) % WHOLE.length] ?? p, a = ahead(p), b = ahead(q);
    if (a > 0) lit.push(p);
    if (a > 0 !== b > 0) lit.push([p[0] + (q[0] - p[0]) * a / (a - b), p[1] + (q[1] - p[1]) * a / (a - b)]);
  });
  const path = (o: readonly Point[]) => (o.length ? `M${o.map(([x, y]) => `${((x / SCREEN.width + .5) * w).toFixed(1)} ${((.5 - y / SCREEN.height) * h).toFixed(1)}`).join('L')}Z` : '');
  return `path('${path(GLASS)}${path(lit)}')`;
}

/** The name is set, then the sentence under it. The letter is there from the first paint, so nobody waits for any of this. */
function entrance() {
  if (scrollY > 40 || entered || root.classList.contains('arrived')) return;
  entered = true;
  // The masks are as tight as the letters' boxes, and Clash Display reaches past those: they go when the name stands.
  const name = SplitText.create('.hero h1', { type: 'words,chars', mask: 'words', aria: 'auto' });
  gsap.from(name.chars, { yPercent: 108, duration: TIME.heading, stagger: .022, ease: EASE.arrive, onComplete: () => { name.revert(); } });
  gsap.from('.who > *', { y: 26, clipPath: 'inset(0 0 100% 0)', duration: TIME.reveal, stagger: .09, delay: .45, ease: EASE.arrive, clearProps: 'clipPath,transform' });
}
let entered = false;

export const stage: Scene = ({ mode, signal }) => {
  const chapter = one('#stage'), pin = one('.pin', chapter), set = one('.set', pin), canvas = one<HTMLCanvasElement>('.set canvas'), under = one('.behind', chapter), page = one('.page', under), dusk = one('.dusk', pin), dawn = one('.dawn', pin);
  const shape = mode.tall ? 'tall' : 'wide', scenes = all('[data-scene]', chapter).map((node) => ({ node, scene: Number(node.dataset['scene']) })), hero = one('.hero', pin), names = all('.layers li', chapter);
  const slot = { letter: one('.slot-letter', pin), apart: one('.slot-apart', pin), screen: one('.slot-screen', pin), together: one('.slot-together', pin) };
  const entry = one('.entry', chapter), entryHome = one('.page', chapter), why = one('.why', chapter);
  // On a phone, or in a low window, the organiser's form does not fit on the plate. It sits under the thumb, or under the plate.
  if (mode.tall || mode.short) one('.entry-host', chapter).append(entry); else entryHome.append(entry);
  // There the answer belongs beside the button that asked for it.
  if (mode.short || (mode.tall && !mode.flat)) entry.prepend(why); else one('.p-logic .sum', chapter).after(why);

  let slots: Slots, screen = { x: 0, y: 0, w: 1, h: 1 }, top = 0, window_ = 1, target = 0, shown = 0, last = '', near = true, inFooter = false, footer = 0;
  const measure = () => {
    const b = pin.getBoundingClientRect(), w = b.width, h = b.height;
    const box = (node: Element): Box => { const r = node.getBoundingClientRect(); return { x: (r.left - b.left + r.width / 2) / w, y: (r.top - b.top + r.height / 2) / h, h: r.height / h }; };
    const s = slot.screen.getBoundingClientRect(), tall = Math.round(s.height), wide = Math.round(tall * SCREEN.width / SCREEN.height);
    // Whole pixels, so the page inside the plate is as sharp as the page outside it.
    screen = { x: Math.round(s.left - b.left + (s.width - wide) / 2), y: Math.round(s.top - b.top), w: wide, h: tall };
    slots = { letter: box(slot.letter), apart: box(slot.apart), together: box(slot.together), screen: { x: (screen.x + wide / 2) / w, y: (screen.y + tall / 2) / h, h: tall / h } };
    under.style.width = `${wide}px`; under.style.height = `${tall}px`;
    top = chapter.getBoundingClientRect().top + scrollY; window_ = h; last = '';
  };
  const inChapter = () => scrollY > top + 8 && scrollY < top + chapter.offsetHeight - innerHeight * .9;
  const read = () => { target = sceneAt((scrollY - top) / window_, shape); };
  /** Goes to a scene by scrolling there. Any wheel, touch or key takes the scroll back at once. */
  const goTo = (s: number, seconds: number, then?: () => void) => { travelTo(() => top + windowsFor(s, shape) * window_, seconds, then); };

  /* ----- the product: works with or without the object ----- */
  let run: gsap.core.Timeline | undefined;
  board({ still: mode.still, signal }, {
    onChange: () => { if (!mode.flat && shown < SCENE.logic - .4) goTo(SCENE.logic, 1.1); },
    onRefuse: () => { if (!mode.flat && shown < SCENE.logic - .4) goTo(SCENE.logic, 1.1); if (object && !mode.flat) flash(2.6, () => undefined); },
    onSave: (write) => { if (object && !mode.flat) flash(4.999, write); else write(); },
  });
  /** The light starts at the row, runs through the rule, and only an accepted save reaches the rows of the data plate. */
  function flash(until: number, then: () => void) {
    run?.progress(1).kill(); stopTravel(); // the last save must not carry the reader off while this one is being answered
    run = gsap.timeline({ onComplete: () => { trip.leg = -1; } }).set(trip, { leg: 1.6, rest: .9 });
    if (shown < SCENE.logic - .4 || shown > SCENE.logic + .4) { goTo(SCENE.logic, .9); run.to({}, { duration: TIME.reveal }); }
    run.to(trip, { leg: Math.min(until, 2.999), duration: TIME.heading, ease: EASE.run });
    if (until > 3) run.call(() => { goTo(SCENE.data, 1.2); }).to(trip, { leg: 4, duration: TIME.reveal, ease: EASE.turn }).call(then).to(trip, { leg: until, duration: TIME.heading, ease: EASE.run });
    else run.call(then);
    run.to(trip, { rest: 0, duration: TIME.settle });
  }
  signal.addEventListener('abort', () => { run?.kill(); trip.leg = -1; trip.rest = 0; }, { once: true });

  // For src/motion/place.ts: which scene the reader is in, and how to get to it in this layout.
  const spots = [{ node: hero, scene: 0 }, ...scenes].map(({ node, scene }) => ({ node: scene === SCENE.product ? one('.igri', chapter) : node, scene }));
  whereabouts.at = () => {
    const box = chapter.getBoundingClientRect(), middle = innerHeight / 2; if (box.top > middle || box.bottom < middle) return null;
    if (!mode.flat) return Math.min(SCENE.together, Math.round(target));
    return spots.findLast(({ node }) => node.getBoundingClientRect().top <= middle)?.scene ?? 0;
  };
  whereabouts.go = (scene) => { if (mode.flat) jump(topOf(spots.find((x) => x.scene === scene)?.node ?? chapter) - (scene > 0 ? 70 : 0)); /* under the header */ else { start(); jump(top + windowsFor(scene, shape) * window_); read(); shown = target; last = ''; } };

  if (mode.flat) {
    one('.open-up', pin).addEventListener('click', () => { travel(() => topOf(one('.igri', chapter))); }, { signal });
    if (kept !== null && kept > 1.5) requestAnimationFrame(() => { jump(topOf(one('.igri', chapter))); });
    kept = null;
    return;
  }

  /* ----- one frame ----- */
  const edge = parseFloat(getComputedStyle(one('.layers h2', pin)).left);
  function place(s: number) {
    if (!object) return;
    const corners: Quad = ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([x, y]) => object?.project('glass', x * SCREEN.width / 2, y * SCREEN.height / 2, 0) ?? [0, 0]) as unknown as Quad;
    const atRest = object.state.wake > .999, seen = facing(corners) > 1, matrix = atRest ? `translate(${screen.x}px, ${screen.y}px)` : matrixFor(screen.w, screen.h, corners);
    under.style.transform = matrix ?? 'none'; under.style.visibility = seen && matrix ? 'visible' : 'hidden';
    const { wake } = object.state;
    page.style.clipPath = wake <= 0 ? CLIP.glass : wake >= .999 ? CLIP.screen : clipAt(wake, screen.w, screen.h);
    under.classList.toggle('ready', atRest);
    // Each name hangs from its own plate.
    if (s > .3 && s < 1.7) names.forEach((li, i) => {
      const part = (['face', 'logic', 'data', 'base'] as const)[i];
      if (!part || !object) return;
      const [x, y] = mode.tall ? [edge, object.project(part, -1.2, 0, 0)[1]] as const : object.project(part, 0, 1.3, -.1);
      li.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; 
    });
  }
  function words(s: number) {
    hero.classList.toggle('gone', !present(s, SCENE.letter));
    for (const { node, scene } of scenes) node.classList.toggle('gone', !present(s, scene));
    for (const li of names) li.classList.toggle('gone', !named(s, shape));
    // The form stays while there is something to change: from the product to its data.
    entry.classList.toggle('gone', !editable(s));
    const light = studioLight(s);
    dawn.style.opacity = lampUp(s).toFixed(3); dusk.style.opacity = (1 - light).toFixed(3); root.classList.toggle('dim', light < .5 && scrollY < top + chapter.offsetHeight - 60);
  }
  const pose = () => {
    if (!object) return;
    if (inFooter) Object.assign(object.state, closingPose(footer, foot, touch, shape, seat), { trip: -1, rest: 0 });
    else Object.assign(object.state, poseAt(shown, slots, touch, shape), { trip: trip.leg, rest: trip.rest, wake: lit * lit * (3 - 2 * lit) * .5 + lit * .5 });
  };

  /* ----- pull, tilt, follow ----- */
  const aim = { pull: 0, tiltX: 0, tiltY: 0 };
  const speed = { pull: 0, tiltX: 0, tiltY: 0 };
  const spring = (k: 'pull' | 'tiltX' | 'tiltY', stiff: number, damp: number, dt: number) => { speed[k] += ((aim[k] - touch[k]) * stiff - speed[k] * damp) * dt; touch[k] += speed[k] * dt; if (Math.abs(speed[k]) + Math.abs(aim[k] - touch[k]) < .0004) { touch[k] = aim[k]; speed[k] = 0; } };
  const footSet = one('.foot-set'), footSlot = one('.foot-slot');
  let foot: Box = { x: .5, y: .5, h: .5 };
  /* Judged by the frames it draws: a machine that is late most of the time gets fewer pixels, once and for good. */
  let drawn = 0, late = 0;
  const pace = (ms: number) => {
    drawn++; if (ms > 25) late++;
    if (drawn < 45) return;
    if (late > 27 && sharpness() > 1) { ratio = Math.max(1, sharpness() * .72); moveInto(inFooter ? footSet : set); }
    drawn = late = 0;
  };
  /** Never below 1.5 where the machine can do it: on a plain screen one sample per pixel leaves steps on the slanted edges. */
  const sharpness = () => ratio ?? Math.min(Math.max(devicePixelRatio, 1.5), RATIO[shape]);
  const tick = (_t: number, ms: number) => {
    if (document.hidden || !(near || inFooter)) return;
    const dt = Math.min(ms, 40) / 1000;
    spring('pull', 120, 14, dt); spring('tiltX', 26, 8, dt); spring('tiltY', 26, 8, dt);
    // The scene follows the scroll with a little weight. The scroll itself is never touched.
    shown += (target - shown) * (1 - Math.exp(-dt * (mode.tall ? 16 : 11))); if (Math.abs(target - shown) < .0006) shown = target;
    const on = awake(shown) ? 1 : 0; lit = on > lit ? Math.min(1, lit + dt / TIME.wake) : Math.max(on, lit - dt / TIME.reveal);
    if (lit === 1 && !invited) { invited = true; entry.classList.add('invite'); }
    const seated = inFooter && footer > .94 ? 1 : 0; if (inFooter) seat = seated ? Math.min(1, seat + dt / TIME.lock) : Math.max(0, seat - dt / TIME.settle);
    const free = inFooter || shown < 1.7 || shown > 4.05; // a screen that is being read does not follow the pointer
    const key = [inFooter ? footer : shown, touch.pull, free ? touch.tiltX : 0, free ? touch.tiltY : 0, touch.loose, touch.glance, trip.leg, trip.rest, lit, inFooter ? seat : 0].map((n) => n.toFixed(4)).join();
    if (key === last) return; // nothing moved: nothing is drawn
    last = key;
    if (!inFooter) words(shown);
    if (!object || lost) return;
    pose(); object.render(); pace(ms);
    if (!inFooter) place(shown);
  };

  const moveInto = (host: HTMLElement) => {
    if (!object) return;
    if (canvas.parentElement !== host) host.append(canvas);
    const w = host.clientWidth, h = host.clientHeight;
    object.resize(w, h, sharpness()); last = '';
    pose(); object.render(); if (!inFooter) place(shown);
  };
  const start = () => {
    measure();
    if (kept !== null) { const s = kept; kept = null; jump(top + windowsFor(s, shape) * window_ - (s > 0 ? .04 * window_ : 0)); }
    read(); shown = target; lit = awake(shown) ? 1 : 0; words(shown); if (object) moveInto(inFooter ? footSet : set);
  };
  const measureFoot = () => { const b = footSet.getBoundingClientRect(), r = footSlot.getBoundingClientRect(); foot = { x: (r.left - b.left + r.width / 2) / b.width, y: (r.top - b.top + r.height / 2) / b.height, h: r.height / b.height }; };

  const bring = async () => {
    if (object || root.classList.contains('nogl')) return;
    if (!canDraw()) { withoutObject(); return; }
    try {
      const { mount } = await import('~/object');
      const o = await mount(canvas, { phone: mode.tall });
      o.resize(set.clientWidth, set.clientHeight, sharpness());
      Object.assign(o.state, poseAt(shown, slots, touch, shape));
      await o.ready(); o.render();
      object = o;
      // The browser may take the graphics card away at any time. The still and the plain page stand in for the rest of the visit.
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost++; withoutObject(); });
      if (import.meta.env.DEV || location.search.includes('probe')) Object.assign(window, { probe: { object: o, trip, clock: gsap.globalTimeline, state: () => ({ shown, target }) } });
    } catch (e) {
      if (import.meta.env.DEV) console.warn(e);
      withoutObject();
    }
  };
  const live = () => {
    if (!object || lost || signal.aborted) return;
    moveInto(inFooter ? footSet : set); root.classList.add('gl');
    // Not quite closed when it takes over from the still; it seats itself, and that is the hint that it opens.
    if (shown < .05 && !inFooter && !glanced) {
      gsap.timeline().to(touch, { glance: 1.05, duration: TIME.heading, ease: EASE.run }).to(touch, { glance: 0, duration: TIME.heading, ease: EASE.run })
        .to(touch, { loose: 1, duration: TIME.settle, ease: EASE.settle }, .35).to(touch, { loose: 0, duration: TIME.settle, ease: EASE.close }, .9);
    }
    glanced = true;
    ScrollTrigger.refresh();
  };

  ScrollTrigger.create({ trigger: chapter, start: 'top bottom', end: 'bottom top', onToggle: (t) => { near = t.isActive; last = ''; }, onRefresh: (t) => { near = t.isActive; } }); // a page opened further down never toggles it
  ScrollTrigger.create({
    trigger: '.foot', start: 'top bottom', end: 'bottom bottom', // Not onToggle: a jump from above straight to the end (the End key, a restored place) never makes the trigger active.
    onUpdate: (t) => { footer = t.progress; const now = footer > 0; if (now === inFooter) return; inFooter = now; if (now) measureFoot(); moveInto(now ? footSet : set); },
  });
  addEventListener('scroll', read, { passive: true, signal });
  let w = innerWidth;
  // On a phone the browser's own bar comes and goes while scrolling; only a new width is a new layout.
  addEventListener('resize', () => { if (mode.tall && innerWidth === w) return; w = innerWidth; if (inChapter()) kept = target; measureFoot(); start(); }, { signal });
  ScrollTrigger.addEventListener('refresh', start);
  gsap.ticker.add(tick);

  if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', (e) => { aim.tiltX = e.clientX / innerWidth * 2 - 1; aim.tiltY = e.clientY / innerHeight * 2 - 1; }, { passive: true, signal });
  /** Apart at once, long enough to read the four names, then on to the product. */
  const openUp = () => {
    const from = scrollY, at = (s: number) => top + windowsFor(s, shape) * window_, rest = (at(SCENE.apart) - from) / (at(SCENE.product) - from);
    if (rest <= 0 || rest >= 1) { goTo(SCENE.product, 1.6); return; }
    travelTo(() => at(SCENE.product), 4.1, undefined, (t) => (t < .31 ? rest * (1 - (1 - t / .31) ** 2.4) : t < .52 ? rest : lerp(rest, 1, gsap.parseEase(EASE.travel)((t - .52) / .48))));
  };
  const grab = one('.grab', pin);
  let from: number | null = null, moved = 0;
  grab.addEventListener('pointerdown', (e) => { if (e.button) return; from = e.clientX; moved = 0; grab.setPointerCapture(e.pointerId); }, { signal });
  grab.addEventListener('pointermove', (e) => { if (from === null) return; moved = Math.abs(e.clientX - from); aim.pull = 1 - Math.exp(-moved / (mode.tall ? 110 : 190)); }, { signal }); // the further it goes, the harder it pulls
  const drop = (e: PointerEvent) => {
    if (from === null) return;
    from = null; const far = aim.pull > .55 || (e.type === 'pointerup' && moved < 6); aim.pull = 0;
    if (far) openUp();
  };
  grab.addEventListener('pointerup', drop, { signal }); grab.addEventListener('pointercancel', drop, { signal });
  one('.open-up', pin).addEventListener('click', openUp, { signal });
  // Text that is not showing can still take the keyboard's focus; then the page goes to where it shows.
  chapter.addEventListener('focusin', ({ target: t }) => {
    if (!(t instanceof HTMLElement) || !t.matches(':focus-visible')) return;
    const scene = t.closest('.hero') ? 0 : t.closest('.behind, .entry') ? (shown > 1.95 && shown < 4.1 ? null : SCENE.product) : Number(t.closest<HTMLElement>('[data-scene]')?.dataset['scene'] ?? NaN);
    if (scene === null || Number.isNaN(scene) || Math.abs(shown - scene) < .06) return;
    stopTravel(); scrollTo(0, top + windowsFor(scene, shape) * window_);
  }, { signal });

  start(); measureFoot(); entrance();
  loading ??= new Promise<void>((next) => { if ('requestIdleCallback' in window) requestIdleCallback(() => { next(); }, { timeout: 900 }); else setTimeout(next, 120); }).then(bring);
  void loading.then(live);

  signal.addEventListener('abort', () => {
    if (inChapter()) kept = target;
    set.append(canvas); // it may be in the footer
    gsap.ticker.remove(tick); ScrollTrigger.removeEventListener('refresh', start); root.classList.remove('dim', 'gl');
    under.style.cssText = ''; page.style.clipPath = ''; dusk.style.opacity = dawn.style.opacity = '';
    for (const node of [hero, entry, ...names, ...scenes.map((x) => x.node)]) { node.classList.remove('gone'); node.style.transform = ''; }
    aim.pull = 0; touch.pull = 0;
  }, { once: true });
};
