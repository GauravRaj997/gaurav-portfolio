// Ways of arriving that more than one scene uses.
import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { all, make, maybe, one } from './dom';
import type { Mode } from './mode';
import { arrivals } from './scroll';
import { EASE, TIME } from './tokens';

/** Movement tied to the scroll. It follows with a little weight; the scroll itself is the browser's. */
export const drive = ({ tall }: Mode, trigger: Element | string, start: string, end: string): gsap.core.Timeline =>
  gsap.timeline({ defaults: { ease: EASE.scrub }, scrollTrigger: { trigger, start, end, scrub: tall ? .35 : .55, invalidateOnRefresh: true } });
/** While it turns into place, the keyboard's focus skips to the end of it. */
export const settlesWith = (selector: string, { scrollTrigger }: gsap.core.Timeline): void => { if (scrollTrigger) arrivals.push({ element: one(selector), trigger: scrollTrigger }); };
export const wipe = (targets: gsap.TweenTarget, trigger: Element | string, ease: string = EASE.arrive): gsap.core.Tween =>
  gsap.from(targets, { clipPath: 'inset(-10% 100% -10% 0%)', duration: TIME.heading, stagger: .12, ease, scrollTrigger: { trigger, start: 'top 80%' } });
/** Lines come out from behind their own edge. Split again whenever they break differently. */
export const byLine = (selector: string, from: gsap.TweenVars, start = 'top 80%'): SplitText => SplitText.create(selector, {
  aria: 'none', type: 'lines', mask: 'lines', linesClass: 'ln', autoSplit: true,
  onSplit: ({ lines }) => gsap.from(lines, { ...from, duration: TIME.heading, stagger: .09, ease: EASE.arrive, scrollTrigger: { trigger: selector, start } }),
});
/** The light cuts a picture in behind a hard edge, with a copper glint riding on it. */
export function lightCut(box: HTMLElement, { trigger = box as Element, fromRight = false } = {}): void {
  const glint = maybe('.glint', box) ?? box.appendChild(make('i', 'glint')), cut = { duration: TIME.plate, ease: EASE.drop }, across = () => box.clientWidth;
  glint.setAttribute('aria-hidden', 'true');
  gsap.timeline({ scrollTrigger: { trigger, start: 'top 72%' } })
    .fromTo(all('img, video', box), { clipPath: fromRight ? 'inset(0% 0% 0% 100%)' : 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ...cut }, 0)
    .fromTo(glint, { x: fromRight ? across : 0 }, { x: fromRight ? 0 : across, ...cut }, 0).set(glint, { opacity: 1 }, 0).set(glint, { opacity: 0 }, TIME.plate);
}
