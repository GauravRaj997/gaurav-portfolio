/**
 * Which of the compositions is showing. The queries are the ones in the stylesheets.
 * tall: one column, phones and upright tablets. short: too low to pin anything. still: finished frames, no movement.
 */
export const QUERY = {
  tall: '(max-width: 899px) and (max-aspect-ratio: 1/1)',
  short: '(max-height: 559px) and (min-aspect-ratio: 1/1)',
  reduced: '(prefers-reduced-motion: reduce)',
  always: 'all',
} as const;

export interface Mode { tall: boolean; short: boolean; still: boolean; /** Nothing is pinned: still, short, or without the object there would be nothing to see in it. */ flat: boolean }

/** `?still` shows the reduced-motion version without changing a system setting. */
const forced = new URLSearchParams(location.search).has('still');

export function modeFrom(on: Partial<Record<keyof typeof QUERY, boolean>>): Mode {
  // `late`: the scripts took so long that public/early.js has already shown the finished page. It stays that way.
  const { classList } = document.documentElement, still = forced || Boolean(on.reduced) || classList.contains('late'), short = Boolean(on.short), flat = still || short || classList.contains('nogl');
  classList.toggle('flat', flat);
  return { tall: Boolean(on.tall), short, still, flat };
}
