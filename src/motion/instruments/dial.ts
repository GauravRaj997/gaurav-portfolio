// The dial. One set of four times; the dial, the phone's list and the typed times are three views of it.
import { gsap } from 'gsap';
import { anchors, angle, type Day, dayFrom, type Handle, HANDLES, inDay, limits, minuteAt, move, read, spread, typedTo, write } from '~/mechanisms/day';
import { type Anchors, generateSchedule } from '~/mechanisms/winter-arc';
import { all, maybe, one, pick } from '../dom';
import type { Scene } from '../setup';
import { EASE, TIME } from '../tokens';

const NAMES: Record<Handle, string> = { wakeTime: 'Wake up', leaveHomeTime: 'Leave home', returnHomeTime: 'Back home', bedTime: 'Sleep' };
/** The app writes times this way. */
const clock = (min: number) => { const [h = 0, m = 0] = write(min).split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const STEP = 5, GAP = 5.6;
/** How far something moved: in words on the dial, and as short as a clock in the list. */
const short = (min: number) => { const m = Math.abs(min); return `${min > 0 ? '+' : '\u2212'}${String(Math.floor(m / 60))}:${String(m % 60).padStart(2, '0')}`; };
const by = (min: number) => { const m = Math.abs(min), h = Math.floor(m / 60); return [h ? `${String(h)} h` : '', m % 60 ? `${String(m % 60)} min` : ''].filter(Boolean).join(' '); };

/** Kept while the visitor stays, also when a turned tablet starts the scene again. */
let kept: Day | null = null;

export const dial: Scene = ({ mode: { still }, signal }) => {
  const tool = maybe('.arc-tool');
  if (!tool) return;
  const face = one('.dial', tool), pucks = all('.puck', face), form = one<HTMLFormElement>('.times', tool), inputs = all<HTMLInputElement>('input', form);
  const bands = all<SVGCircleElement>('.band', face), items = all<SVGGElement>('.item', face), rows = all('.plan li', tool), hubTime = one('.hub-time', face), hubName = one('.hub-name', face), hubShift = one('.hub-shift', face), said = one('.vh[role=status]', tool), note = one('.kept', form);
  const typed = (): Anchors => { const at = (name: Handle) => inputs.find((i) => i.name === name)?.value ?? ''; return { wakeTime: at('wakeTime'), leaveHomeTime: at('leaveHomeTime'), returnHomeTime: at('returnHomeTime'), bedTime: at('bedTime') }; };
  const fresh = kept === null;
  let day: Day = kept ?? dayFrom(typed()), held: Handle = 'wakeTime', /** The day as it was when this handle was taken: what changed is counted from there. */ base = day, stuck = '';
  /** What is drawn. It catches up with `day`; a dragged handle is always exactly under the finger. `run`: up to which minute the day has been told, when it first comes into view. */
  const ALL = 9999, shown = { ...day, run: ALL };

  const draw = () => {
    const from = shown.wakeTime, at = (m: number) => Math.min(m, shown.run), telling = shown.run < ALL, d = { wakeTime: from, leaveHomeTime: at(shown.leaveHomeTime), returnHomeTime: at(shown.returnHomeTime), bedTime: at(shown.bedTime) };
    pucks.forEach((puck) => { puck.style.setProperty('--at', `${angle(d[puck.dataset['name'] as Handle]).toFixed(2)}deg`); });
    ([[from, d.leaveHomeTime], [d.leaveHomeTime, d.returnHomeTime], [d.returnHomeTime, d.bedTime]] as const).forEach(([a, b], i) => { bands[i]?.setAttribute('stroke-dasharray', `${Math.max(0, b - a).toFixed(1)} 1440`); bands[i]?.setAttribute('stroke-dashoffset', (-a).toFixed(1)); });
    const plan = generateSchedule(anchors({ wakeTime: Math.round(from), leaveHomeTime: Math.round(shown.leaveHomeTime), returnHomeTime: Math.round(shown.returnHomeTime), bedTime: Math.round(shown.bedTime) }));
    const minutes = plan.map((p) => inDay(p.min, Math.round(from))), places = spread(minutes.map(angle), GAP); let latest = '';
    plan.forEach((p, i) => {
      const item = items.find((n) => n.dataset['id'] === p.id), row = rows.find((n) => n.dataset['id'] === p.id);
      if (!item || !row) return;
      const a = pick(places, i), left = ((a % 360) + 360) % 360 > 180, text = one<SVGTextElement>('text', item);
      one('circle', item).setAttribute('transform', `rotate(${angle(pick(minutes, i)).toFixed(2)} 500 500)`);
      text.setAttribute('transform', `rotate(${(left ? a + 90 : a - 90).toFixed(2)} 500 500)`); text.setAttribute('x', left ? '129' : '871'); text.setAttribute('text-anchor', left ? 'start' : 'end');
      const told = pick(minutes, i) <= shown.run; item.classList.toggle('told', told); row.classList.toggle('told', told); if (told) latest = p.label;
      const time = clock(p.min), node = one('time', row);
      if (node.textContent !== time) node.textContent = time;
    });
    hubTime.textContent = write(telling ? shown.run : shown[held]); hubName.textContent = telling ? latest : NAMES[held];
    const gone = day[held] - base[held]; hubShift.textContent = telling ? '' : stuck || (gone ? `${by(gone)} ${gone > 0 ? 'later' : 'earlier'}` : '');
  };
  const set = (next: Day, { at = 0, typing = false } = {}) => {
    const before = new Map(generateSchedule(anchors(base)).map((p) => [p.id, p.min]));
    day = kept = next; tool.classList.remove('telling');
    const plan = generateSchedule(anchors(day)), moved = plan.filter((p) => before.get(p.id) !== p.min);
    for (const row of rows) {
      const now = moved.find((p) => p.id === row.dataset['id']), far = now ? ((now.min - (before.get(now.id) ?? 0) + 2160) % 1440) - 720 : 0;
      row.classList.toggle('moved', far !== 0); one('em', row).textContent = far ? short(far) : '';
    }
    for (const puck of pucks) { const name = puck.dataset['name'] as Handle, [min, max] = limits(day, name); puck.ariaValueNow = String(day[name]); puck.ariaValueMin = String(min); puck.ariaValueMax = String(max); puck.ariaValueText = write(day[name]); }
    if (!typing) for (const input of inputs) input.value = write(day[input.name as Handle]);
    gsap.killTweensOf(shown);
    if (still || at === 0) { Object.assign(shown, day, { run: ALL }); draw(); } else gsap.to(Object.assign(shown, { run: ALL }), { ...day, duration: at, ease: EASE.arrive, onUpdate: draw });
    // Once, after the handle has come to rest: a screen reader should not be read every five minutes of a drag.
    clearTimeout(saying); saying = window.setTimeout(() => { if (moved.length) said.textContent = `${NAMES[held]} ${write(day[held])}. ${stuck ? `${stuck}. ` : ''}${moved.length} of ${plan.length} times moved.`; }, 700);
  };
  let saying = 0;
  const take = (name: Handle, fromHere = name !== held) => { if (fromHere) { base = day; stuck = ''; } held = name; tool.dataset['held'] = name; for (const p of pucks) p.classList.toggle('last', p.dataset['name'] === name); draw(); };

  for (const puck of pucks) {
    const name = puck.dataset['name'] as Handle;
    let grabbed = false;
    const follow = (e: PointerEvent) => {
      const b = face.getBoundingClientRect(), degrees = Math.atan2(e.clientX - b.left - b.width / 2, b.top + b.height / 2 - e.clientY) * 180 / Math.PI;
      const to = Math.round(minuteAt(degrees, day[name]) / STEP) * STEP, next = move(day, name, to);
      const against = Math.abs(next[name] - to) > 20; stuck = against ? stopsAt(name, to > next[name]) : '';
      if (next[name] !== day[name]) set(next); else draw();
      puck.classList.toggle('stop', against); // against its neighbour: it pushes back, and says which one it is
    };
    // The handles lie where a thumb scrolls. So a finger has to rest on one for a moment, or pull it sideways; a swipe up or down stays a swipe.
    let resting = 0;
    const grab = (id: number) => { clearTimeout(resting); grabbed = true; puck.setPointerCapture(id); gsap.killTweensOf(shown); shown.run = ALL; tool.classList.remove('telling'); take(name, true); puck.classList.add('held'); };
    puck.addEventListener('pointerdown', (e) => { if (e.button) return; if (e.pointerType === 'mouse') grab(e.pointerId); else resting = window.setTimeout(grab, 140, e.pointerId); }, { signal });
    puck.addEventListener('pointermove', (e) => { if (!grabbed && e.pointerType !== 'mouse' && Math.abs(e.movementX) > 2 && Math.abs(e.movementX) > Math.abs(e.movementY)) grab(e.pointerId); if (grabbed) follow(e); }, { signal });
    puck.addEventListener('touchmove', (e) => { if (grabbed) e.preventDefault(); }, { signal, passive: false });
    for (const type of ['pointerup', 'pointercancel'] as const) puck.addEventListener(type, () => { clearTimeout(resting); grabbed = false; puck.classList.remove('held', 'stop'); if (stuck) { stuck = ''; draw(); } }, { signal });
    puck.addEventListener('contextmenu', (e) => { if (grabbed) e.preventDefault(); }, { signal });
    puck.addEventListener('focus', () => { take(name); }, { signal });
    puck.addEventListener('keydown', (e) => {
      const by = { ArrowRight: 15, ArrowUp: 15, ArrowLeft: -15, ArrowDown: -15, PageUp: 60, PageDown: -60 }[e.key], [min, max] = limits(day, name);
      const to = by === undefined ? { Home: min, End: max }[e.key] : day[name] + by;
      if (to === undefined) return;
      e.preventDefault(); take(name); const next = move(day, name, to); stuck = next[name] === to ? '' : stopsAt(name, to > next[name]); set(next, { at: TIME.settle });
    }, { signal });
  }
  form.addEventListener('input', (e) => {
    if (!form.checkValidity() || !(e.target instanceof HTMLInputElement)) return; // half a time is not a time yet
    const name = e.target.name as Handle, next = typedTo(day, name, read(e.target.value)); take(name);
    if (next) set(next, { at: TIME.settle, typing: true }); // otherwise nothing moves, and leaving the field says why
  }, { signal });
  // Not on `change`: a time is typed in parts, and Chrome calls each part a change while the reader is still in the field.
  form.addEventListener('focusout', (e) => {
    const field = e.target instanceof HTMLInputElement ? e.target : null, asked = field?.value;
    for (const input of inputs) input.value = write(day[input.name as Handle]);
    note.textContent = field && asked && asked !== field.value ? `${NAMES[field.name as Handle]} stays at ${field.value}. The four times keep their order around the day.` : '';
  }, { signal });
  form.addEventListener('submit', (e) => { e.preventDefault(); }, { signal });

  /** Which of the four is in the way. */
  const stopsAt = (name: Handle, later: boolean) => { const i = HANDLES.indexOf(name) + (later ? 1 : -1); return `Stops at ${NAMES[pick(HANDLES, (i + HANDLES.length) % HANDLES.length)]}`; };
  take('wakeTime', true); set(day);
  // The day is told once, from waking to sleep: the light runs round the dial, leaves a handle at each of the four times, and what it passes is written in the list.
  if (still || !fresh) return;
  shown.run = day.wakeTime; tool.classList.add('telling'); draw();
  gsap.to(shown, { run: day.bedTime, duration: TIME.day, ease: EASE.turn, onUpdate: draw, onComplete: () => { shown.run = ALL; tool.classList.remove('telling'); take('bedTime'); }, scrollTrigger: { trigger: face, start: 'top 62%' } });
  // Whoever reaches for it does not wait for the end: the first touch puts every handle in its place.
  tool.addEventListener('pointerdown', () => { if (shown.run === ALL) return; gsap.killTweensOf(shown); shown.run = ALL; tool.classList.remove('telling'); take('bedTime'); draw(); }, { signal, capture: true });
};
