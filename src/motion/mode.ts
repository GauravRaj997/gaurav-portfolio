/**
 * Which of the compositions is showing. The queries are the ones in the stylesheets.
 * tall: one column, phones and upright tablets. short: too low to pin anything. still: finished frames, no movement.
 */
export const QUERY = {
  /** The last part is a laptop at 400 percent: as narrow as a phone, but wider than it is high. */
  tall: '(max-width: 899px) and (max-aspect-ratio: 1/1), (max-width: 480px)',
  short: '(max-height: 559px) and (min-aspect-ratio: 1/1) and (min-width: 481px)',
  reduced: '(prefers-reduced-motion: reduce)',
  /** An upright window as low as a small phone with its bars and a larger text: nothing would fit beside the board. */
  low: '(max-height: 499px)',
  always: 'all',
} as const;

export interface Mode { tall: boolean; short: boolean; still: boolean; /** Nothing is pinned: still, short, or without the object there would be nothing to see in it. */ flat: boolean }

/** `?still` shows the reduced-motion version without changing a system setting. */
const forced = new URLSearchParams(location.search).has('still');

/** Somebody who has set the browser to a larger text gets the page that flows. */
const large = (): boolean => parseFloat(getComputedStyle(document.documentElement).fontSize) > 20;

export function modeFrom(on: Partial<Record<keyof typeof QUERY, boolean>>): Mode {
  // `late`: the scripts took so long that public/early.js has already shown the finished page. It stays that way.
  const { classList } = document.documentElement, still = forced || Boolean(on.reduced) || classList.contains('late'), short = Boolean(on.short), flat = still || short || Boolean(on.low) || large() || classList.contains('nogl');
  classList.toggle('flat', flat); classList.toggle('large', large());
  return { tall: Boolean(on.tall), short, still, flat };
}
