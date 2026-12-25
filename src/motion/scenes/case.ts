// A project's own page, from top to bottom: opened, taken apart, explained, checked.
import { gsap } from 'gsap';
import { all, maybe, one, pick } from '../dom';
import { liveDay, liveReview, openGateGard, openIgri, openMedRead, openMedReadPhone, openWinterArc, passLight } from '../products';
import { byLine, drive, lightCut, wipe } from '../reveal';
import type { Scene } from '../setup';
import { EASE, TIME } from '../tokens';

let entered = false;
export const opening: Scene = (context) => {
  const { mode: { still, tall }, signal } = context, host = (selector: string) => maybe(`.opening ${selector}`);
  const board = host('.board'), phone = host('.phone.mid'), gate = host('.guard-gate'), pass = host('.pass'), passPhone = host('.med-phone');
  if (board) openIgri(board, context);
  if (phone) openWinterArc(phone, context);
  if (gate) openGateGard(gate, context, { side: 'left' }); // a gate swings: and there is no room above it here
  const moveLight = pass ? passLight(signal) : undefined;
  if (pass) openMedRead(pass, context);
  if (passPhone) openMedReadPhone(passPhone, context);
  if (still) return;
  // Nothing plays twice, and nothing plays when the screen has just travelled here from another page, or the visitor is further down.
  const skip = entered || scrollY > 40 || document.documentElement.classList.contains('arrived');
  entered = true;
  const light = { v: 0 }, intro = gsap.timeline({ defaults: { ease: EASE.arrive, duration: TIME.heading } })
    .from('.opening h1', { clipPath: 'inset(-10% 100% -20% 0%)' }, 0).from('.op-pitch', { clipPath: 'inset(-10% 100% -10% 0%)' }, .15);
  if (board) intro.from(board, { y: () => innerHeight * .2, rotationX: 24, transformPerspective: 1600, transformOrigin: '50% 100%' }, .1);
  if (phone) intro.from('.opening .phone', { y: () => innerHeight * .3, rotationZ: tall ? -8 : -14, stagger: .1 }, .1);
  if (gate) intro.fromTo('.shutter b', { yPercent: 0 }, { yPercent: -101, duration: TIME.travel, ease: EASE.drop }, .25);
  if (moveLight) intro.fromTo(light, { v: 0 }, { v: 62, duration: TIME.travel, ease: EASE.separate, onUpdate: () => { moveLight(light.v); } }, .2);
  if (skip) intro.progress(1);
};

export const why: Scene = ({ mode }) => {
  if (mode.still) return;
  byLine('.problem', { yPercent: 102 });
  // What he made slides out from under the problem, like the next plate down.
  const picture = maybe('.why .frame');
  if (picture) drive(mode, picture, 'top bottom', 'top 45%').fromTo(picture, { yPercent: 18 }, { yPercent: 0 });
};

/** The closed stack is dealt downwards, and each plate brings its text. */
export const built: Scene = ({ mode }) => {
  if (mode.still) return;
  const stack = maybe('.stack');
  if (!stack) return;
  const rows = all('li', stack), top = (row: HTMLElement) => row.offsetTop + one('.stack-plate', row).offsetTop, lead = pick(rows, 0);
  const open = drive(mode, stack, 'top 82%', mode.tall ? 'top 30%' : 'top 22%');
  rows.forEach((row, i) => {
    const plate = one('.stack-plate', row), text = one('.stack-text', row);
    open.fromTo(plate, { y: () => top(lead) - top(row) }, { y: 0, duration: 1, ease: EASE.separate }, 0)
      .fromTo(text, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: .4 }, .3 + i * .1);
  });
};

/** A light runs along the channel. Each station is dark until it arrives, and is set down as it does. */
export const way: Scene = ({ mode }) => {
  if (mode.still) return;
  const line = maybe('.way');
  if (!line) return;
  const stations = all('li', line), runs = all('.run', line), list = one('ol', line), wide = runs.some((r) => r.checkVisibility());
  const t = drive(mode, line, wide ? 'top 62%' : 'top 74%', wide ? 'top 3%' : 'bottom 72%');
  if (wide) {
    t.fromTo(runs.filter((r) => !r.matches('.exit')), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1 }, 0);
    const exit = runs.filter((r) => r.matches('.exit'));
    if (exit.length) t.fromTo(exit, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: .25 }, .75);
  } else t.fromTo(list, { '--lit': 0 }, { '--lit': 1, duration: 1 }, 0);
  stations.forEach((station, i) => {
    const at = Math.min(i, wide ? 4 : stations.length - 1) / (wide ? 4 : stations.length - 1);
    t.fromTo(one('.way-part', station), { y: -26 }, { y: 0, duration: .16, ease: EASE.separate }, Math.max(0, at - .1))
      .fromTo(one('.bright', station), { opacity: 0 }, { opacity: 1, duration: .16 }, Math.max(0, at - .1))
      .fromTo(one('.way-text', station), { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: .16 }, Math.max(0, at - .06));
  });
};

/** Each picture is cut in by the light, from the side its text is on. */
export const hard: Scene = ({ mode: { still }, signal }) => {
  if (maybe('.day')) liveDay(signal);
  if (maybe('.gate')) liveReview(signal);
  if (still) return;
  all('.story').forEach((story) => {
    wipe(one('h3', story), story);
    const picture = maybe('.picture .shot', story);
    if (picture) lightCut(picture, { trigger: one('.picture', story), fromRight: story.matches(':nth-of-type(even)') });
  });
};

/** A ledger: the line is ruled first, then the cost is entered at the end of it. */
export const chose: Scene = ({ mode: { still } }) => {
  if (still) return;
  for (const row of all('.chose li')) {
    const t = gsap.timeline({ scrollTrigger: { trigger: row, start: 'top 84%' } }).fromTo(row, { '--ruled': 0 }, { '--ruled': 1, duration: TIME.heading, ease: EASE.drop }, 0);
    const cost = maybe('.cost', row);
    if (cost) t.from(cost, { clipPath: 'inset(0% 0% 100% 0%)', y: -14, duration: TIME.reveal, ease: EASE.arrive }, .45);
  }
};

/** Each check is ticked as it is reached. The limits stay still. */
export const proof: Scene = ({ mode: { still } }) => {
  if (still) return;
  for (const item of all('.checked li')) gsap.fromTo(item, { '--tick': 0 }, { '--tick': 1, duration: TIME.reveal, ease: EASE.drop, scrollTrigger: { trigger: item, start: 'top 78%' } });
  for (const picture of all('.proof .picture .shot')) lightCut(picture);
};

export const onward: Scene = ({ mode }) => {
  if (!mode.still) drive(mode, '.onward', 'top bottom', 'top 20%').fromTo('.next-cover', { yPercent: 34 }, { yPercent: 0 });
};
