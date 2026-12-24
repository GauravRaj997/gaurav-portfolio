// After the projects: the bench, the ivory plate and the footer.
import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { make, maybe, one } from '../dom';
import type { Scene } from '../setup';
import { EASE, TIME } from '../tokens';

/** The lines of a sentence come out from behind their own edge. Split again whenever the lines break differently. */
const byLine = (selector: string, from: gsap.TweenVars) => SplitText.create(selector, {
  aria: 'none', type: 'lines', mask: 'lines', linesClass: 'ln', autoSplit: true,
  onSplit: ({ lines }) => gsap.from(lines, { ...from, duration: TIME.heading, stagger: .09, ease: EASE.arrive, scrollTrigger: { trigger: selector, start: 'top 80%' } }),
});

export const closing: Scene = ({ mode: { tall, still } }) => {
  if (still) return;
  const scrubbed = (trigger: string, start: string, end: string) => gsap.timeline({ defaults: { ease: EASE.scrub }, scrollTrigger: { trigger, start, end, scrub: tall ? .4 : true } });
  // Copper is poured along the milled title. It is the one moment here.
  scrubbed('.milled', 'top 96%', 'top 34%').fromTo('.melt', { '--p': '0%' }, { '--p': '138%' });
  // The video is cut in by the light, the blank gets its toolpath milled.
  const box = one('.flare .shot'), glint = maybe('.glint', box) ?? box.appendChild(make('i', 'glint')), cut = { duration: TIME.plate, ease: EASE.drop };
  gsap.timeline({ scrollTrigger: { trigger: '.flare', start: 'top 72%' } })
    .fromTo(one('video', box), { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ...cut }, 0)
    .fromTo(glint, { x: 0 }, { x: () => box.clientWidth, ...cut }, 0).set(glint, { opacity: 1 }, 0).set(glint, { opacity: 0 }, TIME.plate);
  scrubbed('.blank', 'top 92%', 'top 35%').fromTo('.toolpath path', { strokeDashoffset: 1 }, { strokeDashoffset: 0 });
  byLine('.bg-line', { xPercent: -101 }); byLine('.contact h2', { yPercent: 102 });
};

export const footer: Scene = ({ mode: { still } }) => {
  if (!still) gsap.from('.foot-name', { clipPath: 'inset(-10% 100% -10% 0%)', duration: TIME.heading, ease: EASE.wipe, scrollTrigger: { trigger: '.foot', start: 'top 55%' } });
};
