// Moving the page. Scrolling is always the browser's own: nothing here smooths it, holds it or listens in order to stop it.
import { gsap } from 'gsap';
import { EASE, TIME } from './tokens';

const root = document.documentElement;

export const topOf = (element: Element): number => Math.min(element.getBoundingClientRect().top + scrollY, root.scrollHeight - innerHeight);
/** What a link to `#id` means. The opening chapter marks places in its scroll; where it is an ordinary page, the place is the article. */
export function placeOf(id: string): { target: HTMLElement; focus: HTMLElement } | null {
  const mark = document.getElementById(id);
  if (!mark) return null;
  const focus = mark.matches('.landing') ? document.querySelector<HTMLElement>(id === 'work' ? '.p-together' : '.igri') ?? mark : mark;
  return { target: root.classList.contains('flat') ? focus : mark, focus };
}
/** Lands at once, with no travel. */
export const jump = (y: number): void => { stopTravel(); scrollTo(0, y); };

let going: gsap.core.Tween | undefined, letGo: AbortController | undefined;
export const stopTravel = (): void => { going?.kill(); going = undefined; letGo?.abort(); };
/** Travels there because the visitor asked for it. Any wheel, touch or scrolling key takes the page back in the same moment. */
export function travelTo(where: () => number, seconds: number, then?: () => void, ease: gsap.EaseString | gsap.EaseFunction = EASE.travel): void {
  stopTravel();
  const hands = letGo = new AbortController(), from = scrollY, at = { t: 0 }, own = { passive: true, signal: hands.signal } as const;
  for (const type of ['wheel', 'touchstart', 'popstate'] as const) addEventListener(type, stopTravel, own);
  addEventListener('keydown', (e) => { if (/^(Arrow|Page|Home|End| )/.test(e.key)) stopTravel(); }, own);
  going = gsap.to(at, { t: 1, duration: seconds, ease, onUpdate: () => { scrollTo(0, from + (where() - from) * at.t); }, onComplete: () => { stopTravel(); then?.(); } });
}
export const travel = (where: () => number, then?: () => void): void => {
  if (root.classList.contains('still')) { jump(where()); then?.(); } else travelTo(where, Math.min(TIME.travel, .5 + Math.abs(where() - scrollY) / 5000), then);
};
/** Behind an open dialog the page stands still. */
export const hold = (held: boolean): void => { root.classList.toggle('held', held); };
