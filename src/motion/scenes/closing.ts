// After the projects: the bench, the ivory plate and the footer.
import { gsap } from 'gsap';
import { all, one } from '../dom';
import { byLine, drive, lightCut } from '../reveal';
import type { Scene } from '../setup';
import { EASE, TIME } from '../tokens';

export const closing: Scene = ({ mode }) => {
  if (mode.still) return;
  // Copper is poured along the milled title. It is the one moment here.
  drive(mode, '.milled', 'top 96%', 'top 34%').fromTo('.melt', { '--p': '0%' }, { '--p': '138%' });
  // The video is cut in by the light. The blank is slid onto the bench and clamped.
  lightCut(one('.flare .shot'), { trigger: one('.flare') });
  drive(mode, '.blank', 'top 100%', 'top 42%').fromTo('.fixture', { xPercent: 24, yPercent: 9 }, { xPercent: 0, yPercent: 0, ease: EASE.settle });
  byLine('.bg-line', { yPercent: 104 });
  // Each rule is read first, then struck out, and only then does the other one arrive. That order is the point.
  for (const row of all('.crossed li')) gsap.timeline({ scrollTrigger: { trigger: row, start: 'top 90%' } })
    .fromTo(one('del', row), { '--cut': '0%' }, { '--cut': '100%', duration: TIME.reveal, delay: TIME.response, ease: EASE.wipe })
    .fromTo(one('.sketch', row), { clipPath: 'inset(-6% 100% -6% -2%)' }, { clipPath: 'inset(-6% -2% -6% -2%)', duration: TIME.heading, ease: EASE.wipe, clearProps: 'clipPath' }, '<.25')
    .fromTo(one('.now', row), { clipPath: 'inset(-10% 100% -10% 0%)' }, { clipPath: 'inset(-10% 0% -10% 0%)', duration: TIME.heading, ease: EASE.arrive, clearProps: 'clipPath' }, '<.2');
};

export const footer: Scene = ({ mode }) => {
  if (mode.still) return;
  // The lights come up as the letter closes, and the last line is set once there is light to read it by.
  drive(mode, '.foot', 'top bottom', 'bottom bottom').fromTo('.foot .dusk', { opacity: 1 }, { opacity: 0, duration: .46 }, .14).to({}, { duration: .4 }, .6);
  byLine('.foot-ask', { yPercent: 104 }, 'top 58%');
  gsap.from('.foot-say .acts', { y: 26, clipPath: 'inset(0 0 100% 0)', duration: TIME.reveal, delay: .2, ease: EASE.arrive, clearProps: 'clipPath,transform', scrollTrigger: { trigger: '.foot-ask', start: 'top 58%' } });
};
