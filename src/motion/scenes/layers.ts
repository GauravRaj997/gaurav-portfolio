// The layers chapter: scrolling separates the plates, and "Follow one click" sends one saved result through them.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { one, pick, relabel } from '../dom';
import { hasSmoothWheel, jump, topOf, travel } from '../scroll';
import type { Scene } from '../setup';
import { focusPlate, labels, leaders, progress, ride, STEPS } from '../stage';
import { EASE, TIME } from '../tokens';

/** What happens when a result is saved. Facts checked against the project; the wording is plain on purpose. */
interface Hop {
  plate: 0 | 1 | 2 | 3; text: string;
  /** Where the light is on the object's route when the stop begins its gap, lands and ends. */
  route: readonly [gap: number, land: number, end: number];
  /** Seconds for the gap, the run and the rest. A caption stays for a little over three, most of it with the light waiting at its plate. */
  time: readonly [gap: number, run: number, rest: number];
}
const HOPS: readonly Hop[] = [
  { plate: 0, text: 'In IGRI, an admin saves a match result.', route: [0, 0, .999], time: [0, .9, 1.9] },
  { plate: 1, text: 'Two teams on one place? Nothing is saved.', route: [1, 2, 2.999], time: [.35, 1.5, 1.4] },
  { plate: 2, text: 'Saved all or nothing, and logged. The ranking comes from the results.', route: [3, 4, 4.999], time: [.35, 1.5, 1.4] },
  { plate: 3, text: 'The site\u2019s pages are refreshed.', route: [5, 6, 6.999], time: [.35, 1.4, 1.2] },
  { plate: 0, text: 'The next visitor sees the new ranking.', route: [7, 8, 8.999], time: [.6, .9, 2.2] },
];
const LAST = HOPS.length - 1;

const journey: Scene = ({ mode: { flat, still }, signal }) => {
  const chapter = one('#layers'), go = one('.trip .go'), back = one('.trip [data-hop="-1"]'), next = one('.trip [data-hop="1"]'), tryIt = one('.trip [data-expose]'), said = one('.trip-say');
  const lines = labels.map((li) => one('.hop', li));
  let hop = -1, auto = false, from = 0, run: gsap.core.Timeline | undefined;

  const show = (n: number) => {
    // A button that is about to go must not take the keyboard's place on the page with it.
    if (n < 0 && [back, next].some((b) => b === document.activeElement)) go.focus({ preventScroll: true });
    hop = n;
    const on = n >= 0, plate = HOPS[n]?.plate;
    chapter.classList.toggle('tripping', on);
    lines.forEach((p, i) => {
      const last = HOPS.findLast((h, k) => h.plate === i && k <= n);
      p.hidden = !last; if (last) p.textContent = last.text;
      for (const node of [pick(labels, i), pick(leaders, i)]) { node.classList.toggle('been', Boolean(last)); node.classList.toggle('here', i === plate); }
    });
    back.hidden = next.hidden = !on;
    // Not disabled: a button that goes dead under the keyboard drops the focus.
    back.setAttribute('aria-disabled', String(n <= 0)); next.setAttribute('aria-disabled', String(n >= LAST));
    tryIt.hidden = !(flat && n === LAST);
    relabel(go, on ? 'From the start' : 'Follow one click');
  };
  /** The light goes out and every plate has its own text back, at once. After a whole journey the visitor is offered a turn. */
  const end = (whole = false) => {
    if (hop < 0) return;
    run?.kill(); gsap.killTweensOf(ride);
    gsap.to(ride, { on: 0, rest: 0, rank: whole ? 1 : 0, duration: flat ? 0 : TIME.settle, onComplete: () => { ride.trip = -1; } });
    show(-1); if (!still) focusPlate(progress.open, true);
    if (whole) { tryIt.hidden = false; relabel(go, 'Play it again'); } else said.textContent = '';
  };
  /** Runs stop n and, while `auto`, carries on to the last one. Without a live object the captions still take their turns. */
  const play = (n: number) => {
    const { plate, text, route: [gap, land, stop], time: [cross, along, rest] } = pick(HOPS, n);
    run?.kill(); gsap.killTweensOf(ride);
    if (flat) { show(n); said.textContent = `${one('h3', pick(labels, plate)).textContent}. ${text}`; return; } // plain steps, no light
    ride.trip = gap; if (n < LAST) ride.rank = 0;
    gsap.to(ride, { on: 1, rest: .9, duration: TIME.settle, ease: EASE.settle });
    if (!n) { ride.plate = 0; show(0); }
    run = gsap.timeline()
      .to(ride, { trip: land, plate: n, duration: cross, ease: EASE.turn }) // plate 4 is the interface again
      .call(() => { if (hop !== n) show(n); })
      .to(ride, { trip: stop, duration: along, ease: EASE.run });
    if (n === LAST) run.to(ride, { rank: 1, duration: TIME.reveal, ease: EASE.drop }, '-=.15');
    run.call(() => { if (n === LAST) end(true); else if (auto) play(n + 1); }, undefined, `+=${rest}`);
  };
  const start = () => { from = scrollY; auto = true; said.textContent = HOPS.map((h) => h.text).join(' '); play(0); };

  go.addEventListener('click', () => {
    // The button shows before the chapter has settled, when the plates are still together and the captions are off screen.
    const room = chapter.offsetHeight - innerHeight, at = () => topOf(chapter) + .34 * room;
    if (flat || (scrollY >= at() - .04 * room && scrollY <= topOf(chapter) + room)) { start(); return; }
    if (hasSmoothWheel()) { travel(at, start); return; }
    scrollTo({ top: at(), behavior: 'smooth' });
    setTimeout(start, 900); // ponytail: fixed wait, use scrollend once every target browser has it
  }, { signal });
  // Next skips ahead and the journey carries on; Back stops it, and from there Next goes one stop at a time.
  for (const [button, by] of [[back, -1], [next, 1]] as const) button.addEventListener('click', () => {
    const n = hop + by, stop = HOPS[n];
    if (!stop) return;
    if (by < 0) auto = false;
    from = scrollY; show(n); said.textContent = stop.text; play(n);
  }, { signal });
  // Scrolling is never held. Once the visitor moves on, the chapter carries on as before.
  addEventListener('scroll', () => { if (hop >= 0 && Math.abs(scrollY - from) > (flat ? innerHeight * 1.2 : 60)) end(); }, { passive: true, signal });
  signal.addEventListener('abort', () => { run?.kill(); gsap.killTweensOf(ride); show(-1); tryIt.hidden = true; Object.assign(ride, { trip: -1, rest: 0, rank: 0, on: 0, plate: 0 }); }, { once: true });
};

export const layers: Scene = (context) => {
  const { mode: { flat, still }, signal } = context;
  journey(context);
  if (still) return;
  ScrollTrigger.create({ trigger: '#layers', start: 'top top', end: 'bottom bottom', onUpdate: (t) => { progress.open = t.progress; focusPlate(t.progress); } });
  // The captions are uncovered by scrolling, so a caption that takes the focus moves the page to its own place.
  if (!flat) one('.plates').addEventListener('focusin', ({ target }) => {
    const li = target instanceof HTMLElement && target.matches(':focus-visible') ? target.closest('li') : null, step = STEPS[li ? labels.indexOf(li) : -1], pin = one('#layers');
    if (step !== undefined) jump(topOf(pin) + (step + .1) * (pin.offsetHeight - innerHeight));
  }, { signal });
};
