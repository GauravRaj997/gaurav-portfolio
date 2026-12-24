// Ported from IGRI (private repository) at 6c1d892, through concepts/shared/mechanisms.js: the scoring rule in
// supabase/migrations/20260101000000_init.sql, tie-breaks as stated on its leaderboard page, and the refusal in
// app/admin/(panel)/actions.js.

const PLACEMENT_POINTS = [15, 12, 10, 8, 6, 5, 4, 3, 2, 1];

export type MatchResult = { placement: number; kills: number };
/** `matches` is never empty: a team without a result is not ranked here. */
export type TeamResults = { team: string; matches: readonly [MatchResult, ...MatchResult[]] };
export type Standing = { team: string; kills: number; best: number; points: number; last: number };

/** What the page lets a visitor enter. Ten places score; the product itself accepts higher numbers. */
export const LIMITS = { placement: [1, 10], kills: [0, 30] } as const;

const points = (m: MatchResult) => (PLACEMENT_POINTS[m.placement - 1] ?? 0) + m.kills;

/** Rows sorted as the site ranks them. */
export function leaderboard(results: readonly TeamResults[]): Standing[] {
  return results
    .map(({ team, matches }) => ({
      team,
      kills: matches.reduce((n, m) => n + m.kills, 0),
      best: Math.min(...matches.map((m) => m.placement)),
      points: matches.reduce((n, m) => n + points(m), 0),
      last: points(matches.at(-1) ?? matches[0]),
    }))
    .sort((a, b) => b.points - a.points || b.kills - a.kills || a.best - b.best || b.last - a.last);
}

const within = (n: number, [min, max]: readonly [number, number]) => Number.isInteger(n) && n >= min && n <= max;

/** Why a whole match cannot be saved, in the product's words where it has them. Null when it can. */
export function refusal(match: readonly MatchResult[]): string | null {
  if (!match.every((r) => within(r.placement, LIMITS.placement) && within(r.kills, LIMITS.kills))) {
    return 'Places go from 1 to 10 and kills from 0 to 30; nothing saved.';
  }
  const places = match.map((r) => r.placement);
  return new Set(places).size === places.length ? null : 'Two teams have the same placement; nothing saved.';
}

/** The sample season in the screenshots: two matches, four teams. */
export const SAMPLE = [
  { team: 'Bravo', matches: [{ placement: 1, kills: 7 }, { placement: 1, kills: 10 }] },
  { team: 'Alpha', matches: [{ placement: 2, kills: 9 }, { placement: 2, kills: 6 }] },
  { team: 'Delta', matches: [{ placement: 4, kills: 3 }, { placement: 3, kills: 4 }] },
  { team: 'Charlie', matches: [{ placement: 3, kills: 5 }, { placement: 4, kills: 2 }] },
] as const satisfies readonly TeamResults[];
