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
  // The video is cut in by the light, the blank gets its toolpath milled.
  lightCut(one('.flare .shot'), { trigger: one('.flare') });
  drive(mode, '.blank', 'top 92%', 'top 35%').fromTo('.toolpath path', { strokeDashoffset: 1 }, { strokeDashoffset: 0 });
  byLine('.bg-line', { xPercent: -101 }); byLine('.contact h2', { yPercent: 102 });
};

export const footer: Scene = ({ mode: { still } }) => {
  if (!still) gsap.from('.foot-name', { clipPath: 'inset(-10% 100% -10% 0%)', duration: TIME.heading, ease: EASE.wipe, scrollTrigger: { trigger: '.foot', start: 'top 55%' } });
};
