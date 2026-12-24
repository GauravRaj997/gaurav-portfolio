// Winter Arc: src/domain/schedule.ts at eb61215 (types removed, training office day)
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const toTime = (m) => { const x = ((m % 1440) + 1440) % 1440; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
export function generateSchedule(t) {
  const W = toMin(t.wakeTime), L = toMin(t.leaveHomeTime), R = toMin(t.returnHomeTime), B = toMin(t.bedTime);
  const at = (id, min, label) => ({ id, time: toTime(min), min, label });
  const items = [at('wake', W, 'Wake up'), at('workout', W + 20, 'Morning workout'), at('cooldown', W + 65, 'Cool down, bath'),
    at('breakfast', Math.min(W + 105, L - 30), 'Breakfast'), at('leave', L, 'Leave home'), at('snack-am', L + 120, 'Morning snack'),
    at('lunch', L + 300, 'Lunch'), at('snack-pm', R - 210, 'Evening snack'), at('home', R, 'Home'), at('dinner', R + 15, 'Dinner'),
    at('walk', R + 45, 'Evening walk'), at('prep', R + 75, 'Prepare for tomorrow'), at('phone-down', B - 15, 'Phone down'), at('sleep', B, 'Sleep')];
  const since = (i) => (i.min - W + 1440) % 1440;
  return items.sort((a, b) => since(a) - since(b));
}
// MedRead: contentQualityCheck.ts, parsePrescription.ts and the threshold in processOCR.ts at d495a9d
const MARKERS = [/\bRx\b/i, /reg(?:istration)?\.?\s*no\.?/i, /dr\.?\s+[a-z]/i, /clinic|hospital|medical center/i, /\bdate\b/i];
export function gate(text, confidence) {
  if (text.replace(/\s/g, '').length < 15) return { stop: 0, reason: 'BLANK_PAGE' };
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 8 && words.filter((w) => /^[A-Za-z]{2,}$/.test(w)).length / words.length < 0.4) return { stop: 0, reason: 'GIBBERISH_TEXT' };
  if (MARKERS.filter((re) => re.test(text)).length < 2) return { stop: 1, reason: 'NOT_A_PRESCRIPTION' };
  if (confidence < 0.75) return { stop: 2, reason: 'LOW_CONFIDENCE' };
  return { stop: null };
}
