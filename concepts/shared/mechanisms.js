// Logic from Gaurav's own projects, so the prototypes operate the real rules. No DOM code here.
// Check: node concepts/shared/mechanisms.js

// IGRI: scoring rule in supabase/migrations/20260101000000_init.sql, tie-breaks as stated on its leaderboard page.
const PLACEMENT_POINTS = [15, 12, 10, 8, 6, 5, 4, 3, 2, 1];
/** results: [{ team, matches: [{ placement, kills }] }] -> rows sorted as the site ranks them */
export function leaderboard(results) {
  const points = (m) => (PLACEMENT_POINTS[m.placement - 1] ?? 0) + m.kills;
  return results
    .map(({ team, matches }) => ({
      team,
      kills: matches.reduce((n, m) => n + m.kills, 0),
      best: Math.min(...matches.map((m) => m.placement)),
      points: matches.reduce((n, m) => n + points(m), 0),
      last: points(matches[matches.length - 1]),
    }))
    .sort((a, b) => b.points - a.points || b.kills - a.kills || a.best - b.best || b.last - a.last);
}

// Winter Arc: src/domain/schedule.ts at eb61215 (types removed, training office day).
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const toTime = (m) => {
  const x = ((m % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
};
export function generateSchedule({ wakeTime, leaveHomeTime, returnHomeTime, bedTime }) {
  const W = toMin(wakeTime), L = toMin(leaveHomeTime), R = toMin(returnHomeTime), B = toMin(bedTime);
  const at = (id, min, label) => ({ id, time: toTime(min), min, label });
  const items = [
    at('wake', W, 'Wake up'), at('workout', W + 20, 'Morning workout'), at('cooldown', W + 65, 'Cool down, bath'),
    at('breakfast', Math.min(W + 105, L - 30), 'Breakfast'), at('leave', L, 'Leave home'), at('snack-am', L + 120, 'Morning snack'),
    at('lunch', L + 300, 'Lunch'), at('snack-pm', R - 210, 'Evening snack'), at('home', R, 'Home'), at('dinner', R + 15, 'Dinner'),
    at('walk', R + 45, 'Evening walk'), at('prep', R + 75, 'Prepare for tomorrow'), at('phone-down', B - 15, 'Phone down'), at('sleep', B, 'Sleep'),
  ];
  const since = (i) => (i.min - W + 1440) % 1440;
  return items.sort((a, b) => since(a) - since(b));
}

// MedRead: contentQualityCheck.ts, parsePrescription.ts and the threshold in processOCR.ts at d495a9d.
const MARKERS = [/\bRx\b/i, /reg(?:istration)?\.?\s*no\.?/i, /dr\.?\s+[a-z]/i, /clinic|hospital|medical center/i, /\bdate\b/i];
export function gate(text, confidence) {
  if (text.replace(/\s/g, '').length < 15) return { stop: 0, reason: 'BLANK_PAGE' };
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 8 && words.filter((w) => /^[A-Za-z]{2,}$/.test(w)).length / words.length < 0.4) return { stop: 0, reason: 'GIBBERISH_TEXT' };
  if (MARKERS.filter((re) => re.test(text)).length < 2) return { stop: 1, reason: 'NOT_A_PRESCRIPTION' };
  if (confidence < 0.75) return { stop: 2, reason: 'LOW_CONFIDENCE' };
  return { stop: null };
}

// GitFlare: lib/anti-cringe.ts at 47f46db (the emoji rule is left out).
const BUZZWORDS = [
  [/thrilled to announce/i, 25], [/delighted to share/i, 25], [/humbled and honored/i, 25], [/game[- ]?changer/i, 20],
  [/revolutionary/i, 20], [/disrupting|disruptive/i, 20], [/in today'?s fast[- ]paced/i, 20], [/synergy|synergistic/i, 15],
  [/paradigm shift/i, 15], [/super excited/i, 15],
];
/** -> { score: 0-100, hits: [{ phrase, penalty }] } */
export function authenticity(text) {
  const hits = BUZZWORDS.flatMap(([re, penalty]) => { const m = re.exec(text); return m ? [{ phrase: m[0], penalty }] : []; });
  return { score: Math.max(0, 100 - hits.reduce((n, h) => n + h.penalty, 0)), hits };
}

if (typeof process !== 'undefined' && process.argv?.[1]?.endsWith('mechanisms.js')) {
  const assert = (await import('node:assert')).strict;
  // Expected points are the ones in assets/shots/igri/match-results.webp.
  const match1 = leaderboard([['Alpha', 2, 9], ['Bravo', 1, 7], ['Charlie', 3, 5], ['Delta', 4, 3]]
    .map(([team, placement, kills]) => ({ team, matches: [{ placement, kills }] })));
  assert.deepEqual(match1.map((r) => [r.team, r.points]), [['Bravo', 22], ['Alpha', 21], ['Charlie', 15], ['Delta', 11]]);
  const day = generateSchedule({ wakeTime: '05:15', leaveHomeTime: '08:30', returnHomeTime: '20:30', bedTime: '22:30' });
  assert.deepEqual([day[0].time, day[1].time, day.at(-1).time], ['05:15', '05:35', '22:30']);
  assert.equal(gate('Sample Clinic Dr. A Example Rx Tab Paracetamol', 0.74).reason, 'LOW_CONFIDENCE');
  assert.equal(gate('Sample Clinic Dr. A Example Rx Tab Paracetamol', 0.75).stop, null);
  assert.equal(authenticity('Thrilled to announce a revolutionary game changer').score, 35);
  console.log('mechanisms ok');
}
