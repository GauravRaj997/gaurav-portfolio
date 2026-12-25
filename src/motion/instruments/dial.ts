// The dial. One set of four times; the dial, the phone's list and the typed times are three views of it.
import { gsap } from 'gsap';
import { anchors, angle, type Day, dayFrom, type Handle, limits, minuteAt, move, spread, write } from '~/mechanisms/day';
import { type Anchors, generateSchedule } from '~/mechanisms/winter-arc';
import { all, lerp, maybe, one, pick } from '../dom';
import type { Scene } from '../setup';
import { EASE, TIME } from '../tokens';

const NAMES: Record<Handle, string> = { wakeTime: 'Wake up', leaveHomeTime: 'Leave home', returnHomeTime: 'Back home', bedTime: 'Sleep' };
/** The app writes times this way. */
const clock = (min: number) => { const [h = 0, m = 0] = write(min).split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const STEP = 5, GAP = 5.6;

/** Kept while the visitor stays, also when a turned tablet starts the scene again. */
let kept: Day | null = null;

export const dial: Scene = ({ mode: { still }, signal }) => {
  const tool = maybe('.arc-tool');
  if (!tool) return;
  const face = one('.dial', tool), pucks = all('.puck', face), form = one<HTMLFormElement>('.times', tool), inputs = all<HTMLInputElement>('input', form);
  const bands = all<SVGCircleElement>('.band', face), items = all<SVGGElement>('.item', face), rows = all('.plan li', tool), hubTime = one('.hub-time', face), hubName = one('.hub-name', face), said = one('.vh[role=status]', tool), note = one('.kept', form);
  const typed = (): Anchors => { const at = (name: Handle) => inputs.find((i) => i.name === name)?.value ?? ''; return { wakeTime: at('wakeTime'), leaveHomeTime: at('leaveHomeTime'), returnHomeTime: at('returnHomeTime'), bedTime: at('bedTime') }; };
  const fresh = kept === null;
  let day: Day = kept ?? dayFrom(typed()), held: Handle = 'wakeTime';
  /** What is drawn. It catches up with `day`; a dragged handle is always exactly under the finger. `open` unrolls the day when it first comes into view. */
  const shown = { ...day, open: 1 };

  const draw = () => {
    const from = shown.wakeTime, at = (m: number) => lerp(from, m, shown.open), d = { wakeTime: from, leaveHomeTime: at(shown.leaveHomeTime), returnHomeTime: at(shown.returnHomeTime), bedTime: at(shown.bedTime) };
    pucks.forEach((puck) => { puck.style.setProperty('--at', `${angle(d[puck.dataset['name'] as Handle]).toFixed(2)}deg`); });
    ([[from, d.leaveHomeTime], [d.leaveHomeTime, d.returnHomeTime], [d.returnHomeTime, d.bedTime]] as const).forEach(([a, b], i) => { bands[i]?.setAttribute('stroke-dasharray', `${Math.max(0, b - a).toFixed(1)} 1440`); bands[i]?.setAttribute('stroke-dashoffset', (-a).toFixed(1)); });
    const plan = generateSchedule(anchors({ wakeTime: Math.round(from), leaveHomeTime: Math.round(shown.leaveHomeTime), returnHomeTime: Math.round(shown.returnHomeTime), bedTime: Math.round(shown.bedTime) }));
    const minutes = plan.map((p) => at(p.min < Math.round(from) ? p.min + 1440 : p.min)), places = spread(minutes.map(angle), GAP * shown.open);
    plan.forEach((p, i) => {
      const item = items.find((n) => n.dataset['id'] === p.id), row = rows.find((n) => n.dataset['id'] === p.id);
      if (!item || !row) return;
      const a = pick(places, i), left = ((a % 360) + 360) % 360 > 180, text = one<SVGTextElement>('text', item);
      one('circle', item).setAttribute('transform', `rotate(${angle(pick(minutes, i)).toFixed(2)} 500 500)`);
      text.setAttribute('transform', `rotate(${(left ? a + 90 : a - 90).toFixed(2)} 500 500)`); text.setAttribute('x', left ? '129' : '871'); text.setAttribute('text-anchor', left ? 'start' : 'end');
      text.style.opacity = String(Math.max(0, shown.open * 2.5 - 1.5));
      const time = clock(p.min), node = one('time', row);
      if (node.textContent !== time) node.textContent = time;
    });
    hubTime.textContent = write(shown[held]); hubName.textContent = NAMES[held];
  };
  const set = (next: Day, { at = 0, typing = false } = {}) => {
    const before = new Map(generateSchedule(anchors(day)).map((p) => [p.id, p.time]));
    day = kept = next;
    const plan = generateSchedule(anchors(day)), moved = plan.filter((p) => before.get(p.id) !== p.time);
    for (const row of rows) row.classList.toggle('moved', moved.some((p) => p.id === row.dataset['id']));
    for (const puck of pucks) { const name = puck.dataset['name'] as Handle, [min, max] = limits(day, name); puck.ariaValueNow = String(day[name]); puck.ariaValueMin = String(min); puck.ariaValueMax = String(max); puck.ariaValueText = write(day[name]); }
    if (!typing) for (const input of inputs) input.value = write(day[input.name as Handle]);
    gsap.killTweensOf(shown);
    if (still || at === 0) { Object.assign(shown, day, { open: 1 }); draw(); } else gsap.to(shown, { ...day, open: 1, duration: at, ease: EASE.arrive, onUpdate: draw });
    // Once, after the handle has come to rest: a screen reader should not be read every five minutes of a drag.
    clearTimeout(saying); saying = window.setTimeout(() => { if (moved.length) said.textContent = `${NAMES[held]} ${write(day[held])}. ${moved.length} of ${plan.length} times moved.`; }, 700);
  };
  let saying = 0;
  const take = (name: Handle) => { held = name; tool.dataset['held'] = name; for (const p of pucks) p.classList.toggle('last', p.dataset['name'] === name); draw(); };

  for (const puck of pucks) {
    const name = puck.dataset['name'] as Handle;
    let grabbed = false;
    const follow = (e: PointerEvent) => {
      const b = face.getBoundingClientRect(), degrees = Math.atan2(e.clientX - b.left - b.width / 2, b.top + b.height / 2 - e.clientY) * 180 / Math.PI;
      const to = Math.round(minuteAt(degrees, day[name]) / STEP) * STEP, next = move(day, name, to);
      if (next[name] !== day[name]) set(next);
      puck.classList.toggle('stop', Math.abs(next[name] - to) > 20); // against its neighbour: it pushes back
    };
    // The handles lie where a thumb scrolls. So a finger has to rest on one for a moment, or pull it sideways; a swipe up or down stays a swipe.
    let resting = 0;
    const grab = (id: number) => { clearTimeout(resting); grabbed = true; puck.setPointerCapture(id); gsap.killTweensOf(shown); shown.open = 1; take(name); puck.classList.add('held'); };
    puck.addEventListener('pointerdown', (e) => { if (e.button) return; if (e.pointerType === 'mouse') grab(e.pointerId); else resting = window.setTimeout(grab, 140, e.pointerId); }, { signal });
    puck.addEventListener('pointermove', (e) => { if (!grabbed && e.pointerType !== 'mouse' && Math.abs(e.movementX) > 2 && Math.abs(e.movementX) > Math.abs(e.movementY)) grab(e.pointerId); if (grabbed) follow(e); }, { signal });
    puck.addEventListener('touchmove', (e) => { if (grabbed) e.preventDefault(); }, { signal, passive: false });
    for (const type of ['pointerup', 'pointercancel'] as const) puck.addEventListener(type, () => { clearTimeout(resting); grabbed = false; puck.classList.remove('held', 'stop'); }, { signal });
    puck.addEventListener('contextmenu', (e) => { if (grabbed) e.preventDefault(); }, { signal });
    puck.addEventListener('focus', () => { take(name); }, { signal });
    puck.addEventListener('keydown', (e) => {
      const by = { ArrowRight: 15, ArrowUp: 15, ArrowLeft: -15, ArrowDown: -15, PageUp: 60, PageDown: -60 }[e.key], [min, max] = limits(day, name);
      const to = by === undefined ? { Home: min, End: max }[e.key] : day[name] + by;
      if (to === undefined) return;
      e.preventDefault(); take(name); set(move(day, name, to), { at: TIME.settle });
    }, { signal });
  }
  form.addEventListener('input', (e) => {
    if (!form.checkValidity() || !(e.target instanceof HTMLInputElement)) return; // half a time is not a time yet
    const name = e.target.name as Handle; take(name);
    set(move(day, name, minuteAt(angle(dayFrom(typed())[name]), day[name])), { at: TIME.settle, typing: true });
  }, { signal });
  form.addEventListener('change', (e) => {
    const field = e.target instanceof HTMLInputElement ? e.target : null, asked = field?.value;
    for (const input of inputs) input.value = write(day[input.name as Handle]);
    note.textContent = field && asked && asked !== field.value ? `${NAMES[field.name as Handle]} stays at ${field.value}. The four times keep their order around the day.` : '';
  }, { signal });
  form.addEventListener('submit', (e) => { e.preventDefault(); }, { signal });

  take('wakeTime'); set(day);
  // The day unrolls from the moment you wake: all four handles start there, and everything between takes its place.
  if (still || !fresh) return;
  shown.open = 0; draw();
  gsap.timeline({ scrollTrigger: { trigger: face, start: 'top 62%' } }).to(shown, { open: 1, duration: TIME.travel * 1.3, ease: EASE.separate, onUpdate: draw }, 0)
    .from('.plan li', { clipPath: 'inset(0 0 100% 0)', y: -10, duration: TIME.reveal, stagger: .055, ease: EASE.arrive, clearProps: 'all' }, .15);
};
