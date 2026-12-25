// The four projects on the homepage. Each arrives in its own way, because of what it is.
import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { all, one } from '../dom';
import { liveDay, liveReview, openGateGard, openMedRead, openMedReadPhone, openWinterArc, passLight } from '../products';
import { drive, settlesWith, wipe } from '../reveal';
import type { Scene } from '../setup';
import { EASE, TIME } from '../tokens';

/** The phones start as one deck and are dealt out sideways. Depth sets their speed afterwards. */
export const winterArc: Scene = (context) => {
  const { mode, signal } = context, { tall, still } = mode, middle = one('.phone.mid');
  liveDay(signal); openWinterArc(middle, context);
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
export const gateGard: Scene = (context) => {
  const { mode } = context;
  openGateGard(one('.guard-gate'), context);
  if (mode.still) return;
  const open = drive(mode, '.guard-gate', 'top 84%', 'top 30%');
  settlesWith('.guard-gate', open);
  open.fromTo('.shutter b', { yPercent: 0 }, { yPercent: -101, duration: 1, ease: EASE.turn }, 0)
    .fromTo('.guard .spill', { opacity: 0 }, { opacity: 1, duration: .8 }, .1)
    .fromTo('.guard .lift', { opacity: 0 }, { opacity: 1, duration: .14 }, .86);
  wipe('.guard h2, .guard .lead', '.guard h2');
};

/** Two plates close onto each other, then the light crosses and turns the dark screen light. */
export const medRead: Scene = (context) => {
  const { mode, signal } = context, { tall, still } = mode, moveLight = passLight(signal);
  openMedRead(one('.pass'), context); openMedReadPhone(one('.med-phone'), context); liveReview(signal);
  if (still) return;

  const close = drive(mode, '.pass', 'top 96%', 'top 30%'), apart = tall ? 70 : 190;
  settlesWith('.pass', close);
  close.fromTo('.pass-turn', { rotationX: 46, rotationZ: 16, scale: .74 }, { rotationX: 0, rotationZ: 0, scale: 1, ease: EASE.separate }, 0)
    .fromTo('.before', { z: -apart }, { z: 0, ease: EASE.close }, 0).fromTo('.after, .pass-bar', { z: apart }, { z: 0, ease: EASE.close }, 0);
  const cut = { v: 0 };
  moveLight(0);
  drive(mode, '.pass', 'top 50%', 'bottom 62%').fromTo(cut, { v: 0 }, { v: 88, onUpdate: () => { moveLight(cut.v); } });
  if (!tall) drive(mode, '.pass', 'top 40%', 'bottom top').fromTo('.med-phone', { y: () => innerHeight * .24 }, { y: 0 });
  wipe('.med h2', '.med h2', EASE.wipe);
};
