import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { all, clamp, one, relabel } from '../dom';
import type { Scene } from '../setup';
import { bringObject, progress, spring } from '../stage';
import { EASE, TIME } from '../tokens';

/** The entrance plays once per visit, and not for someone who arrives further down the page. */
const seen = () => remembered() || scrollY > 40;
// Reading the storage at all throws where a visitor has blocked it. Then the entrance simply plays each time.
const remembered = () => { try { return sessionStorage.getItem('entered') === '1'; } catch { return false; } };
const remember = () => { try { sessionStorage.setItem('entered', '1'); } catch { /* blocked: see above */ } };
const idle = (then: () => void) => { if ('requestIdleCallback' in window) requestIdleCallback(then, { timeout: 1500 }); else setTimeout(then, 200); };

/** One strip light crosses from the left. It finds the object's edges and cuts the name out as it passes. */
function entrance(lit: HTMLElement, rim: HTMLElement, signal: AbortSignal) {
  const letters = all('.n1, .n2 > span').flatMap((node) => SplitText.create(node, { type: 'chars', aria: 'none' }).chars);
  const intro = gsap.timeline({ defaults: { ease: EASE.arrive } })
    .fromTo('.sweep', { x: () => innerWidth * -.34, skewX: -8, opacity: 1 }, { x: () => innerWidth * 1.06, duration: TIME.sweep, ease: EASE.turn }, 0)
    .fromTo(rim, { '--m': '0%' }, { '--m': '132%', duration: TIME.reveal, ease: EASE.scrub }, .4)
    .fromTo(lit, { opacity: 0 }, { opacity: 1, duration: TIME.reveal, ease: EASE.separate }, .8)
    .from(letters, { xPercent: -42, clipPath: 'inset(-5% 100% -5% 0%)', duration: TIME.reveal, stagger: { each: .038 } }, .1)
    .set(letters, { clearProps: 'clipPath,transform' })
    .from('.role', { clipPath: 'inset(0% 100% 0% 0%)', duration: TIME.reveal }, .5)
    .from('.pitch', { clipPath: 'inset(0% 100% 0% 0%)', duration: TIME.reveal }, .62)
    .from('.who .btn, .pull', { opacity: 0, duration: TIME.settle, ease: EASE.scrub, stagger: .07 }, .85)
    .from('.top > *', { yPercent: -190, duration: TIME.reveal, stagger: .08 }, .5)
    .from('.chip-plate', { y: () => innerHeight * .24, duration: TIME.heading, stagger: .09 }, .75);
  addEventListener('keydown', () => intro.progress(1), { once: true, signal });
  // Three.js arrives only after the picture is finished, and takes over from an identical still.
  intro.eventCallback('onComplete', () => { remember(); idle(() => { void bringObject(); }); });
  if (seen()) intro.progress(1);
}

const say = (tap: HTMLElement, apart: boolean) => { tap.setAttribute('aria-pressed', String(apart)); relabel(tap, apart ? 'Put it together' : 'Pull the G apart'); };
/** Pull the plates apart: by the slider, by dragging the object, or with one button. */
function handle(signal: AbortSignal, tall: boolean) {
  const range = one<HTMLInputElement>('#pull'), grab = one('.grab'), tap = one('.pull-tap');
  const show = (apart: boolean) => { say(tap, apart); };
  show(spring.to > .5);
  const pullTo = (v: number) => { spring.to = v; range.value = String(v * 100); show(v > .5); };
  range.addEventListener('input', () => { spring.to = Number(range.value) / 100; show(spring.to > .5); }, { signal });
  tap.addEventListener('click', () => { pullTo(spring.to > .5 ? 0 : 1); }, { signal });
  let from: number | null = null, base = 0;
  grab.addEventListener('pointerdown', (e) => { from = e.clientX; base = spring.to; grab.setPointerCapture(e.pointerId); }, { signal });
  grab.addEventListener('pointermove', (e) => {
    if (from === null) return;
    const d = Math.abs(e.clientX - from) / (tall ? 170 : 300);
    spring.to = base > .5 ? Math.exp(-1.3 * d) : 1 - Math.exp(-1.3 * d); // the further it goes, the harder it pulls
    range.value = String(spring.to * 100);
  }, { signal });
  const drop = () => { if (from === null) return; from = null; pullTo(spring.to > .5 ? 1 : 0); };
  grab.addEventListener('pointerup', drop, { signal }); grab.addEventListener('pointercancel', drop, { signal });
}

export const hero: Scene = ({ mode: { tall, short, still }, signal }) => {
  const lit = one<HTMLImageElement>('.hero .lit'), rim = one('.hero .rim');
  if (still) {
    // The same action, swapping two finished pictures.
    const tap = one('.pull-tap'), together = { src: lit.src, srcset: lit.srcset };
    const swap = (apart: boolean) => { say(tap, apart); Object.assign(lit, apart ? { src: lit.dataset['apart'] ?? '', srcset: '' } : together); };
    swap(false);
    tap.addEventListener('click', () => { swap(tap.getAttribute('aria-pressed') !== 'true'); }, { signal });
    signal.addEventListener('abort', () => { swap(false); }, { once: true }); // the next layout starts from the finished picture
    return;
  }
  entrance(lit, rim, signal); handle(signal, tall);
  ScrollTrigger.create({
    trigger: '.strip', start: 'top 70%', endTrigger: '#layers', end: tall ? 'top 85%' : 'top 12%',
    onUpdate: (t) => { progress.enter = t.progress; if (!document.documentElement.classList.contains('gl')) gsap.set([lit, rim], { opacity: 1 - clamp(t.progress * 2.4) }); },
  });
  const drive = (trigger: string, start: string) => gsap.timeline({ defaults: { ease: EASE.scrub }, scrollTrigger: { trigger, start, end: 'bottom top', scrub: tall ? .4 : true, invalidateOnRefresh: true } });
  // The name's two lines part at different speeds as the products come up between them.
  if (!short) drive('.hero', 'top top').to('.n1', { y: () => innerHeight * .2 }, 0).to('.n2', { y: () => innerHeight * -.1 }, 0).to('.who, .pull', { opacity: 0, duration: .3 }, .2);
  drive('.strip', 'top bottom').fromTo('.s1', { y: 0 }, { y: -30 }, 0).fromTo('.s2', { y: 0 }, { y: tall ? -44 : -110 }, 0).fromTo('.s3', { y: 0 }, { y: tall ? -40 : -60 }, 0).fromTo('.s4', { y: 0 }, { y: tall ? -20 : -130 }, 0);
};
