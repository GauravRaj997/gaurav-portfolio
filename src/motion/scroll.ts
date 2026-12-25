import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type Lenis from 'lenis';
import { TIME } from './tokens';

const root = document.documentElement;
let lenis: Lenis | undefined;

/** Things that are still turning into place until their trigger ends. Whatever takes the keyboard's focus inside one skips to that end. */
export const arrivals: { element: Element; trigger: ScrollTrigger }[] = [];

/** Evens out the wheel, so scrubbed scenes do not step. Never on touch, and not downloaded there. */
export async function smoothWheel(signal: AbortSignal): Promise<void> {
  const { default: Lenis } = await import('lenis');
  if (signal.aborted) return;
  const l = lenis = new Lenis({ lerp: .11 }), raf = (t: number) => { l.raf(t * 1000); };
  l.on('scroll', ScrollTrigger.update); gsap.ticker.add(raf); gsap.ticker.lagSmoothing(0);
  // Back during a travel: the browser puts the page where it was, so the travel must let go.
  addEventListener('popstate', () => { if (!l.isStopped) { l.stop(); l.start(); } }, { signal });
  signal.addEventListener('abort', () => { gsap.ticker.remove(raf); l.destroy(); lenis = undefined; }, { once: true });
}

export const hasSmoothWheel = (): boolean => lenis !== undefined;
export const hold = (held: boolean): void => { if (held) lenis?.stop(); else lenis?.start(); };
export const topOf = (element: Element): number => Math.min(element.getBoundingClientRect().top + scrollY, root.scrollHeight - innerHeight);
/** Lands at once, with no travel. */
export const jump = (y: number): void => { if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo(0, y); };
/** Travels there, then looks again: if something above changed height on the way, it corrects the landing. */
export function travel(where: () => number, then?: () => void): void {
  const land = () => { if (Math.abs(where() - scrollY) > 3) jump(where()); then?.(); };
  if (lenis) lenis.scrollTo(where(), { duration: TIME.travel, onComplete: land });
  else { scrollTo(0, where()); requestAnimationFrame(land); }
}
/** A small move that the visitor should see happen, on every device. */
export function glide(y: number, still: boolean): void {
  if (lenis) lenis.scrollTo(y, { duration: TIME.heading }); else scrollTo({ top: y, behavior: still ? 'auto' : 'smooth' });
}
