// The reading glass. Scrolling moves it down the page until the visitor takes it; from then on it is theirs.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { gate } from '~/mechanisms/medread';
import { all, clamp, keepOnScroll, lerp, maybe, one, pick } from '../dom';
import { drive } from '../reveal';
import type { Scene } from '../setup';
import { EASE, TIME } from '../tokens';

/** Kept while the visitor stays, also when a turned tablet starts the scene again. */
const seen = { sure: 82, taken: false };

export const loupe: Scene = ({ mode, signal }) => {
  const reader = maybe('.reader');
  if (!reader) return;
  const { still, tall } = mode, sheet = one('.sheet', reader), glass = one('.glass', sheet), handle = one('.loupe', sheet), written = all('.paper .line', sheet), rows = all('.copy li', reader);
  /** Where the middle of the glass is, in shares of the sheet; and where it is going. */
  const at = { x: .4, y: .3 }, to = { x: .4, y: .3 }, speed = { x: 0, y: 0 };
  let size = { w: 1, h: 1, r: 1 }, near = false, line = -1;
  const measure = () => { size = { w: sheet.clientWidth, h: sheet.clientHeight, r: handle.offsetWidth / 2 }; };
  const middle = (i: number) => { const l = pick(written, i); return (l.offsetTop + l.offsetHeight / 2) / size.h; };

  const show = (i: number) => {
    if (i === line) return;
    line = i;
    written.forEach((l, n) => { l.classList.toggle('now', n === i); });
    rows.forEach((row, n) => { row.classList.toggle('now', n === i); if (n <= i) row.classList.add('read'); });
    handle.ariaValueNow = String(i + 1); handle.ariaValueText = `Line ${i + 1}. ${pick(rows, i).innerText.split('\n').map((s) => s.trim().replace(/\.$/, '')).filter(Boolean).join('. ')}.`;
  };
  const draw = () => {
    const x = at.x * size.w, y = at.y * size.h;
    handle.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    glass.style.setProperty('--x', `${x.toFixed(1)}px`); glass.style.setProperty('--y', `${y.toFixed(1)}px`);
    const nearest = written.reduce((best, _, i) => (Math.abs(middle(i) - at.y) < Math.abs(middle(best) - at.y) ? i : best), 0);
    if (at.y > middle(0) - .06) show(nearest);
    thread();
  };
  /** From the end of the written line, under the sheet's edge, to the row it became. One bend, cut at the site's angle. */
  const wire = one('.trace path', reader);
  const thread = () => {
    if (tall || line < 0) return;
    const o = one('.trace', reader).getBoundingClientRect(), a = pick(written, line).getBoundingClientRect(), b = pick(rows, line).getBoundingClientRect(), c = one('.copy', reader).getBoundingClientRect();
    const y0 = a.top + a.height * .62 - o.top, y1 = b.top + 27 - o.top, x1 = c.left - o.left + 2, lean = Math.min(Math.abs(y1 - y0), 44), x = x1 - 26;
    wire.setAttribute('d', `M${(a.right - o.left).toFixed(1)} ${y0.toFixed(1)}H${(x - lean).toFixed(1)}L${x.toFixed(1)} ${(y0 + Math.sign(y1 - y0) * lean).toFixed(1)}V${y1.toFixed(1)}H${x1.toFixed(1)}`);
  };
  const aim = (x: number, y: number) => { to.x = clamp(x, .08, .84); to.y = clamp(y, .08, .94); };
  const take = () => { seen.taken = true; };
  // Taking the glass is not a condition for reading the copy: it fills in as soon as it is on screen.
  if (!still) rows.forEach((row) => { ScrollTrigger.create({ trigger: row, start: 'top 82%', once: true, onEnter: () => { row.classList.add('read'); } }); });

  /* The glass has weight: it follows the hand and settles. */
  const tick = (_t: number, ms: number) => {
    if (!near) return;
    const dt = Math.min(ms, 40) / 1000;
    let moving = 0;
    for (const k of ['x', 'y'] as const) { speed[k] += ((to[k] - at[k]) * 260 - speed[k] * 27) * dt; at[k] += speed[k] * dt; moving += Math.abs(speed[k]) + Math.abs(to[k] - at[k]); }
    if (moving > .0004) draw();
  };
  const spot = (e: PointerEvent) => { const b = sheet.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height] as const; };
  const go = (i: number) => { take(); aim(.46, middle(i)); if (still) { Object.assign(at, to); draw(); } };
  // A mouse carries the glass; a finger has to pick it up, because a finger on the page scrolls it.
  sheet.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || still) return; take(); aim(...spot(e)); }, { signal });
  let grabbed = false;
  // Only the grip: the ring is as wide as a thumb's whole way up the page, and a swipe that starts there has to scroll.
  one('.grip', handle).addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; grabbed = true; take(); handle.setPointerCapture(e.pointerId); }, { signal });
  // Held a little above the finger, or the hand would cover what it magnifies.
  handle.addEventListener('pointermove', (e) => { if (!grabbed) return; const [x, y] = spot(e); aim(x, y - 28 / size.h); if (still) { Object.assign(at, to); draw(); } }, { signal });
  for (const type of ['pointerup', 'pointercancel'] as const) handle.addEventListener(type, () => { grabbed = false; }, { signal });
  handle.addEventListener('keydown', (e) => {
    const next = { ArrowDown: line + 1, ArrowRight: line + 1, ArrowUp: line - 1, ArrowLeft: line - 1, Home: 0, End: rows.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault(); go(clamp(next, 0, rows.length - 1));
  }, { signal });
  rows.forEach((row, i) => { row.addEventListener('click', () => { go(i); }, { signal }); });

  /* ----- how sure the reader is, and who looks ----- */
  const form = one<HTMLFormElement>('.certain', reader), conf = one<HTMLInputElement>('input', form), out = one('output', form), copy = one('.copy', reader), said = one('[role=status]', form), text = one('.paper', sheet).textContent;
  const judge = () => {
    seen.sure = Number(conf.value);
    const clear = gate(text, seen.sure / 100).stop === null, state = clear ? 'clear' : 'held';
    out.textContent = conf.ariaValueText = `${seen.sure}%`; one('.badge', copy).textContent = `${seen.sure}% page confidence`;
    sheet.style.setProperty('--blur', `${(Math.max(0, 88 - seen.sure) * .052).toFixed(2)}px`);
    if (copy.dataset['state'] === state && said.textContent) return;
    copy.dataset['state'] = state;
    one('.verdict b', copy).textContent = clear ? 'The page is clear enough.' : 'The page is not clear enough.';
    one('.verdict span', copy).textContent = clear ? 'The typed copy is released. One name found no match, so it stands as it was read.' : 'Under 75%, a person looks first and there is no download.';
    said.textContent = one('.verdict', copy).textContent; thread(); // another verdict can be a line longer
  };
  conf.value = String(seen.sure); keepOnScroll(conf, signal);
  form.addEventListener('input', judge, { signal }); form.addEventListener('submit', (e) => { e.preventDefault(); }, { signal });
  measure(); judge();

  const resized = new ResizeObserver(() => { measure(); if (still) { aim(.46, middle(Math.max(0, line))); Object.assign(at, to); } draw(); });
  resized.observe(sheet); resized.observe(one('.copy', reader)); signal.addEventListener('abort', () => { resized.disconnect(); }, { once: true });
  if (still) { rows.forEach((r) => { r.classList.add('read'); }); aim(.46, middle(0)); Object.assign(at, to); draw(); return; }
  const watch = new IntersectionObserver(([e]) => { near = Boolean(e?.isIntersecting); });
  watch.observe(sheet);
  gsap.ticker.add(tick);
  signal.addEventListener('abort', () => { watch.disconnect(); gsap.ticker.remove(tick); }, { once: true });
  // Down the three lines while the sheet goes by.
  const pass = { t: 0 };
  drive(mode, sheet, tall ? 'top 60%' : 'top 45%', tall ? 'bottom 92%' : 'bottom 100%').fromTo(pass, { t: 0 }, { t: 1, onUpdate: () => {
    if (seen.taken) return;
    aim(lerp(.34, .62, (pass.t * 3) % 1), lerp(middle(0) - .02, middle(2), Math.min(1, pass.t * 1.12)));
  } });
  gsap.from(sheet, { rotation: tall ? 2 : 5, y: () => innerHeight * .16, duration: TIME.heading, ease: EASE.arrive, onUpdate: thread, scrollTrigger: { trigger: reader, start: 'top 82%' } });
  // It comes into focus as it is put down.
  gsap.fromTo(sheet, { '--far': '3px' }, { '--far': '0px', duration: TIME.heading, ease: EASE.settle, scrollTrigger: { trigger: reader, start: 'top 70%' } });
  aim(.34, middle(0) - .02); Object.assign(at, to); draw();
};
