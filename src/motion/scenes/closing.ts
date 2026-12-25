// After the projects: the bench, the ivory plate and the footer.
import { gsap } from 'gsap';
import { one } from '../dom';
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
  gsap.from('.habit-list li', { clipPath: 'inset(0 100% 0 0)', duration: TIME.reveal, stagger: .08, ease: EASE.wipe, scrollTrigger: { trigger: '.habit-list', start: 'top 82%' } });
};

export const footer: Scene = ({ mode }) => {
  if (mode.still) return;
  // The lights come up as the letter closes, and the last line is set once there is light to read it by.
  drive(mode, '.foot', 'top bottom', 'bottom bottom').fromTo('.foot .dusk', { opacity: 1 }, { opacity: 0, duration: .46 }, .14).to({}, { duration: .4 }, .6);
  byLine('.foot-ask', { yPercent: 104 }, 'top 58%');
  gsap.from('.foot-say .acts', { y: 26, clipPath: 'inset(0 0 100% 0)', duration: TIME.reveal, delay: .2, ease: EASE.arrive, clearProps: 'clipPath,transform', scrollTrigger: { trigger: '.foot-ask', start: 'top 58%' } });
};
