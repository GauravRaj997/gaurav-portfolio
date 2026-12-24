// The four projects. Each arrives in its own way, because of what it is, and each opens to show its own rule.
import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { gate } from '~/mechanisms/medread';
import { generateSchedule } from '~/mechanisms/winter-arc';
import { deciding } from '../deciding';
import { all, clamp, make, one } from '../dom';
import { drawings } from '../drawings';
import type { Mode } from '../mode';
import { scoring } from '../scoring';
import { arrivals, glide, topOf, travel } from '../scroll';
import type { Scene } from '../setup';
import { EASE, TIME } from '../tokens';
import { xray } from '../xray';

const hideHeader = (open: boolean) => { if (open) document.documentElement.classList.add('down'); };
const lean = (host: HTMLElement) => (a: number) => { host.style.setProperty('--a', a.toFixed(4)); };
/** An unpinned plate moves the page when it opens, by the least that shows the whole plate and its control. */
const reframe = (host: HTMLElement, above: number, still: boolean) => (open: boolean) => {
  hideHeader(open);
  if (!open) return;
  const b = one('.bed', host).getBoundingClientRect(), room = innerHeight - b.height - 70, low = Math.max(8, Math.min(above, room));
  const by = b.top - clamp(b.top, low, Math.max(low, room));
  if (Math.abs(by) >= 3) glide(scrollY + by, still);
};
/** Movement tied to the scroll. A finger's scroll is smoothed a little; a wheel's already is. */
const drive = ({ tall }: Mode, trigger: string, start: string, end: string) =>
  gsap.timeline({ defaults: { ease: EASE.scrub }, scrollTrigger: { trigger, start, end, scrub: tall ? .4 : true, invalidateOnRefresh: true } });
/** While it turns into place, the keyboard's focus skips to the end of it. */
const settlesWith = (selector: string, { scrollTrigger }: gsap.core.Timeline) => { if (scrollTrigger) arrivals.push({ element: one(selector), trigger: scrollTrigger }); };
const wipe = (targets: string, trigger: string, ease: string = EASE.arrive) => gsap.from(targets, { clipPath: 'inset(-10% 100% -10% 0%)', duration: TIME.heading, stagger: .12, ease, scrollTrigger: { trigger, start: 'top 80%' } });

/** Pinned: three finished screens arrive as one block, already lit, turn to face you and slide apart. */
export const igri: Scene = ({ mode, signal }) => {
  const { tall, short, still, flat } = mode, pin = one('.igri-pin'), deck = one('.deck'), rear = all('.fwd');
  const x = xray(pin, {
    plates: tall ? [drawings.igriLogicTall, drawings.igriDataTall] : [drawings.igriLogic, drawings.igriData], still, signal, turn: tall ? 68 : 64,
    place: (a) => { deck.style.setProperty('--a', a.toFixed(4)); },
    onChange: (open) => { hideHeader(open); for (const b of rear) { b.toggleAttribute('inert', open); b.setAttribute('aria-pressed', 'false'); } },
    onReveal: (plate) => { if (!plate) gsap.delayedCall(still ? 0 : .7, () => { live.nudge(); }); },
  });
  const live = scoring(pin, x, { tall, still, signal });
  for (const b of rear) b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; for (const r of rear) r.setAttribute('aria-pressed', String(r === b && on)); }, { signal });
  for (const b of all('[data-expose]')) b.addEventListener('click', () => {
    history.pushState(null, '', '#igri');
    const settled = arrivals.find(({ element }) => element.matches('.igri-track'))?.trigger;
    travel(() => (settled && !flat ? settled.end + 4 : topOf(pin)), () => { x.set(true, { plate: Number(b.dataset['expose']) }); });
  }, { signal });
  if (still) return;

  wipe('.igri h2, .igri .lead', '.igri-copy');
  if (short) return;
  const turn = one('.deck-turn'), gap = tall ? 60 : 150, width = () => innerWidth * (tall ? .62 : .5);
  const gathered = { // one stack over the deck's pivot
    x: (_: number, el: HTMLElement) => turn.clientWidth * .5 - (el.offsetLeft + el.offsetWidth / 2),
    y: (_: number, el: HTMLElement) => turn.clientHeight * (tall ? .56 : .54) - (el.offsetTop + el.offsetHeight / 2),
    scale: (_: number, el: HTMLElement) => width() / el.offsetWidth,
  };
  const t = drive(mode, '.igri-track', 'top 88%', tall ? 'top -34%' : 'top -46%');
  t.fromTo(turn, { rotationX: tall ? 40 : 46, rotationZ: tall ? -16 : -24 }, { rotationX: 0, rotationZ: 0, duration: 1, ease: EASE.turn }, 0);
  for (const [plate, side] of [['.p-board', 1], ['.p-results', 0], ['.p-log', -1]] as const) t.fromTo(plate, { ...gathered, z: side * gap }, { x: 0, y: 0, scale: 1, z: 0, duration: 1, ease: EASE.separate }, 0);
  t.fromTo('.igri figcaption, .igri .lift', { opacity: 0 }, { opacity: 1, duration: .16 }, .84);
  settlesWith('.igri-track', t);
  drive(mode, '.igri-track', 'top bottom', 'bottom bottom').fromTo('.igri .beam', { x: () => -innerWidth * .5 }, { x: () => innerWidth * 1.3 });
};

/** The phones start as one deck and are dealt out sideways. Depth sets their speed afterwards. */
export const winterArc: Scene = ({ mode, signal }) => {
  const { tall, still } = mode, day = one<HTMLFormElement>('.day'), out = one('.day-out'), middle = one('.phone.mid');
  // The app's own schedule rule. A half-typed time is ignored, so there is always a whole day to show.
  const draw = () => {
    if (!day.checkValidity()) return;
    const typed = new FormData(day), at = (name: string) => { const v = typed.get(name); return typeof v === 'string' ? v : ''; };
    out.replaceChildren(...generateSchedule({ wakeTime: at('wakeTime'), leaveHomeTime: at('leaveHomeTime'), returnHomeTime: at('returnHomeTime'), bedTime: at('bedTime') }).map(({ time, label }) => {
      const li = make('li'); li.append(make('b', '', time), label); return li;
    }));
  };
  day.addEventListener('input', draw, { signal }); day.addEventListener('submit', (e) => { e.preventDefault(); }, { signal }); draw();
  xray(middle, { plates: [drawings.winterArc], side: 'left', still, signal, place: lean(middle), onChange: reframe(middle, 12, still) });
  if (still) return;

  const row = one('.row-turn'), phones = all('.phone', row).filter((p) => p.offsetWidth), centre = (phones.length - 1) / 2;
  const fan = drive(mode, '.row', 'top 92%', tall ? 'top 28%' : 'top 22%');
  settlesWith('.phone.mid', fan);
  fan.fromTo(row, { rotationX: 48, rotationZ: -30 }, { rotationX: 0, rotationZ: 0, ease: EASE.separate, duration: 1 }, 0);
  phones.forEach((p, i) => {
    fan.fromTo(p, { x: () => row.clientWidth / 2 - (p.offsetLeft + p.offsetWidth / 2), y: () => row.clientHeight / 2 - (p.offsetTop + p.offsetHeight / 2), z: (centre - i) * (tall ? 60 : 90) }, { x: 0, y: 0, z: 0, ease: EASE.separate, duration: 1 }, 0);
    const nearness = parseFloat(getComputedStyle(p).getPropertyValue('--k')) - 1;
    if (p !== middle) drive(mode, '.row', 'top 20%', 'bottom top').fromTo(p, { yPercent: 0 }, { yPercent: nearness * -46 }, 0);
  });
  gsap.from(SplitText.create('.arc h2', { type: 'chars', mask: 'chars' }).chars, { yPercent: 105, rotationX: -80, transformOrigin: '50% 100%', duration: TIME.heading, stagger: .04, ease: EASE.arrive, scrollTrigger: { trigger: '.arc h2', start: 'top 82%' } });
};

/** It is a gate, so it opens like one: a steel shutter runs up into its housing, and behind it is what the camera sees. */
export const gateGard: Scene = ({ mode, signal }) => {
  const { tall, still } = mode, host = one('.guard-gate');
  deciding(xray(host, {
    plates: tall ? [drawings.guardLogicTall, drawings.guardDataTall] : [drawings.guardLogic, drawings.guardData], side: tall ? 'left' : 'top', turn: 68, still, signal,
    place: lean(host), onChange: reframe(host, tall ? 12 : 150, still),
  }));
  if (still) return;
  const open = drive(mode, '.guard-gate', 'top 84%', 'top 30%');
  settlesWith('.guard-gate', open);
  open.fromTo('.shutter b', { yPercent: 0 }, { yPercent: -101, duration: 1, ease: EASE.turn }, 0)
    .fromTo('.guard .spill', { opacity: 0 }, { opacity: 1, duration: .8 }, .1)
    .fromTo('.guard .lift', { opacity: 0 }, { opacity: 1, duration: .14 }, .86);
  wipe('.guard h2, .guard .lead', '.guard h2');
};

/** Kept while the visitor stays, also when the layout changes: from then on the light is theirs and scrolling leaves it alone. */
let lightHeld = false;

/** Two plates close onto each other, then the light crosses and turns the dark screen light. */
export const medRead: Scene = ({ mode, signal }) => {
  const { tall, still } = mode, pass = one('.pass'), light = one<HTMLInputElement>('#pass'), phone = one('.med-phone');
  light.addEventListener('input', () => { lightHeld = true; pass.style.setProperty('--cut', `${light.value}%`); }, { signal });
  xray(pass, { plates: [drawings.medread], still, signal, turn: 68, place: lean(pass), onChange: reframe(pass, 110, still) });
  xray(phone, { plates: [drawings.medreadTall], side: 'left', still, signal, place: lean(phone), onChange: reframe(phone, 12, still) });

  // MedRead's own review rule.
  const conf = one<HTMLInputElement>('#conf'), said = one('.verdict'), sample = one('.gate-text').textContent;
  const judge = () => {
    one('#conf-out').textContent = `${conf.value}%`;
    const text = gate(sample, Number(conf.value) / 100).stop === null ? 'Clear enough. The typed copy is released.' : 'Too unclear. It goes to a person first.';
    if (said.textContent !== text) said.textContent = text; // announced only when it changes
  };
  conf.addEventListener('input', judge, { signal }); one('.gate').addEventListener('submit', (e) => { e.preventDefault(); }, { signal }); judge();
  if (still) return;

  const close = drive(mode, '.pass', 'top 96%', 'top 30%'), apart = tall ? 70 : 190;
  settlesWith('.pass', close);
  close.fromTo('.pass-turn', { rotationX: 46, rotationZ: 16, scale: .74 }, { rotationX: 0, rotationZ: 0, scale: 1, ease: EASE.separate }, 0)
    .fromTo('.before', { z: -apart }, { z: 0, ease: EASE.close }, 0).fromTo('.after, .pass-bar', { z: apart }, { z: 0, ease: EASE.close }, 0);
  const cut = { v: 0 };
  if (!lightHeld) pass.style.setProperty('--cut', '0%');
  drive(mode, '.pass', 'top 50%', 'bottom 62%').fromTo(cut, { v: 0 }, { v: 88, onUpdate: () => { if (lightHeld) return; pass.style.setProperty('--cut', `${cut.v.toFixed(2)}%`); light.value = String(cut.v); } });
  if (!tall) drive(mode, '.pass', 'top 40%', 'bottom top').fromTo('.med-phone', { y: () => innerHeight * .24 }, { y: 0 });
  wipe('.med h2', '.med h2', EASE.wipe);
};
