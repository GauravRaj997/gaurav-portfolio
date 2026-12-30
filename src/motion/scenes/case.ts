// A project's own page. Each opens in its own way; the parts they share are told once.
import { gsap } from 'gsap';
import { all, maybe, one, pick } from '../dom';
import { byLine, drive, lightCut, wipe } from '../reveal';
import type { Scene } from '../setup';
import { EASE, TIME } from '../tokens';

let entered = false;
export const opening: Scene = ({ mode: { still, tall } }) => {
  if (still) return;
  // Nothing plays twice, and nothing plays when the screen has just travelled here from another page, or the visitor is further down.
  const skip = entered || scrollY > 40 || document.documentElement.classList.contains('arrived');
  entered = true;
  const rim = maybe('.rim'), arrive = maybe('.arrive'), phone = maybe('.opening .plan-phone'), t = gsap.timeline({ defaults: { ease: EASE.arrive, duration: TIME.heading } });
  // The gate carries the name. It opens on the page.
  if (arrive) t.set(arrive, { autoAlpha: 1 }).to('.arrive .half', { xPercent: (i: number) => (i ? 101 : -101), duration: TIME.heading, ease: EASE.drop }, .2).set(arrive, { autoAlpha: 0 });
  else {
    t.from('.opening h1', { clipPath: 'inset(-10% 100% -20% 0%)' }, 0);
    if (rim) {
      gsap.set(rim, { transformPerspective: 1600, transformOrigin: '50% 100%' }); // set, not tweened: a perspective on its way to nothing throws the board across the page
      t.from(rim, { y: () => innerHeight * .16, rotationX: 22 }, .05).from('.slab', { xPercent: tall ? 0 : -34, stagger: .12 }, .5)
        // The rows take their places from the last to the first, as standings are read out.
        .from('.rim .bd tbody tr', { yPercent: 60, autoAlpha: 0, stagger: { each: .09, from: 'end' }, duration: TIME.settle, clearProps: 'all' }, .35);
    }
    if (phone) t.from(phone, { yPercent: 24, rotation: 5 }, .1);
  }
  if (skip) t.progress(1);
};

export const problem: Scene = ({ mode }) => {
  if (mode.still || !maybe('.problem')) return;
  byLine('.problem', { yPercent: 102 });
  const picture = maybe('.the-problem .frame');
  if (picture) drive(mode, picture, 'top bottom', 'top 45%').fromTo(picture, { yPercent: 14 }, { yPercent: 0 });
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

/** Pictures are cut in by the light, from the side their text is on. Phones are stood up one after the other. */
export const pictures: Scene = ({ mode }) => {
  if (mode.still) return;
  for (const shot of all('.picture .frame:not(.phone) .shot')) if (!shot.closest('.the-problem')) lightCut(shot, { trigger: shot, fromRight: Boolean(shot.closest('.back')) });
  if (!mode.tall && maybe('.phones')) all('.phones .picture').forEach((p, i) => { drive(mode, '.phones', 'top bottom', 'top 24%').fromTo(p, { y: () => innerHeight * (.12 + i * .1), rotation: 3 + i * 1.5 }, { y: 0, rotation: 0, ease: EASE.settle }); });
  for (const h of all('.loud h2, .tell h2, .twin h2, .pair h2')) wipe(h, h);
  for (const li of all('.five li')) gsap.from(one('h3', li), { clipPath: 'inset(-10% 100% -20% 0%)', duration: TIME.heading, ease: EASE.wipe, scrollTrigger: { trigger: li, start: 'top 84%' } });
};

/** A ledger: the line is ruled first, then the cost is entered at the end of it. */
export const chose: Scene = ({ mode: { still } }) => {
  if (still) return;
  for (const row of all('.ledger li')) {
    const t = gsap.timeline({ scrollTrigger: { trigger: row, start: 'top 84%' } }).fromTo(row, { '--ruled': 0 }, { '--ruled': 1, duration: TIME.heading, ease: EASE.drop }, 0);
    const cost = maybe('.cost', row);
    if (cost) t.from(cost, { clipPath: 'inset(0% 0% 100% 0%)', y: -14, duration: TIME.reveal, ease: EASE.arrive }, .45);
  }
};

/** Each check is ticked as it is reached. The limits stay still. */
export const proof: Scene = ({ mode: { still } }) => {
  if (still) return;
  for (const item of all('.checked li')) gsap.fromTo(item, { '--tick': 0 }, { '--tick': 1, duration: TIME.reveal, ease: EASE.drop, scrollTrigger: { trigger: item, start: 'top 78%' } });
  };

export const onward: Scene = ({ mode }) => {
  if (!mode.still) drive(mode, '.onward', 'top bottom', 'top 20%').fromTo('.next-cover', { yPercent: 34 }, { yPercent: 0 });
};
