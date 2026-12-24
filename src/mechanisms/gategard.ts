// Ported from GateGard (private repository) at b8a8012: Rule.matches in backend/app/rules/models.py, the ordering in
// rules/engine.py, DecisionEngine.decide in decision/engine.py and the streak count in decision/tracker.py.
// Only the default way of settling conflicts, by priority, is here. The two alternatives the app never switches on are not.

export type Effect = 'allow' | 'deny' | 'monitor';
export type Outcome = 'ALLOWED' | 'DENIED' | 'MONITOR' | 'UNKNOWN' | 'LOW_CONFIDENCE';

export type Rule = {
  id: string;
  name: string;
  /** What it applies to, such as "dog". "*" is anything. */
  target: string;
  effect: Effect;
  /** Higher wins. */
  priority: number;
  minConfidence?: number;
  maxConfidence?: number;
  cameras?: readonly string[];
  zones?: readonly string[];
  /** One recognised name, or "*" for any recognised name. */
  identity?: string;
  recognitionPolicy?: Effect;
  enabled?: boolean;
};

export type Detection = {
  target: string;
  confidence: number;
  camera: string;
  zones?: readonly string[];
  track?: number;
  identity?: string;
  recognitionPolicy?: string;
};

type Candidate = 'ALLOWED' | 'DENIED';
export type Streaks = ReadonlyMap<string, { candidate: Candidate; count: number; seen: number }>;
export type Options = {
  lowConfidence?: number;
  /** Frames in a row before an allow or a deny counts. */
  frames?: number;
  /** What the previous call returned. */
  streaks?: Streaks;
  /** Seconds. */
  now?: number;
};
export type Decision = {
  outcome: Outcome;
  reason: string;
  rule: string | null;
  confirmed: boolean;
  frames: number;
  /** The outcome being waited for while `confirmed` is false. */
  candidate: Candidate | null;
  streaks: Streaks;
};

const STREAK_TTL = 5;
const NO_STREAKS: Streaks = new Map();

const fold = (s: string) => s.trim().toLowerCase();
/** Python rounds an exact half to the even digit and toFixed rounds it up. With two decimals that is only .125 and .625. */
const twoDecimals = (n: number) => (n % 0.5 === 0.125 ? n - 0.005 : n).toFixed(2);

export function matches(rule: Rule, d: Detection): boolean {
  if (rule.enabled === false) return false;
  if (rule.target.trim() !== '*' && fold(rule.target) !== fold(d.target)) return false;
  if (d.confidence < (rule.minConfidence ?? 0)) return false;
  if (rule.maxConfidence !== undefined && d.confidence > rule.maxConfidence) return false;
  if (rule.cameras?.length && !rule.cameras.includes(d.camera)) return false;
  if (rule.zones?.length && !d.zones?.some((z) => rule.zones?.includes(z))) return false;
  if (rule.identity === '*' && !d.identity) return false;
  if (rule.identity !== undefined && rule.identity !== '*' && (!d.identity || fold(d.identity) !== fold(rule.identity))) return false;
  if (rule.recognitionPolicy !== undefined && fold(d.recognitionPolicy ?? '') !== rule.recognitionPolicy) return false;
  return true;
}

/** Every rule that applies, highest priority first. Equal priorities keep the order they were given in. */
export const matching = (rules: readonly Rule[], d: Detection): Rule[] =>
  rules.filter((r) => matches(r, d)).sort((a, b) => b.priority - a.priority);

/** Counts a frame towards a streak. Anything unseen for longer than the limit is forgotten first. */
function count(streaks: Streaks, key: string, candidate: Candidate, now: number) {
  const next = new Map([...streaks].filter(([, s]) => now - s.seen <= STREAK_TTL));
  const last = next.get(key);
  const frames = last?.candidate === candidate ? last.count + 1 : 1;
  return { frames, streaks: next.set(key, { candidate, count: frames, seen: now }) };
}

export function decide(rules: readonly Rule[], d: Detection, options: Options = {}): Decision {
  const { lowConfidence = 0.5, frames: needed = 1, streaks = NO_STREAKS, now = 0 } = options;
  const settled = (outcome: Outcome, reason: string, rule: string | null = null): Decision => ({
    outcome, reason, rule, confirmed: true, frames: 1, candidate: null, streaks,
  });

  if (d.confidence < lowConfidence) {
    return settled('LOW_CONFIDENCE', `Detection confidence ${twoDecimals(d.confidence)} is below threshold ${twoDecimals(lowConfidence)}`);
  }

  const found = matching(rules, d);
  const top = found.filter((r) => r.priority === found[0]?.priority);
  // On a tie, deny comes before allow, and allow before monitor.
  const rule = top.find((r) => r.effect === 'deny') ?? top.find((r) => r.effect === 'allow') ?? top[0];
  if (!rule) return settled('UNKNOWN', `No policy rules matched target '${d.target}'`);
  if (rule.effect === 'monitor') return settled('MONITOR', `Observation flagged for monitoring: ${rule.name}`, rule.id);

  const candidate = rule.effect === 'deny' ? 'DENIED' : 'ALLOWED';
  const reason = `${rule.effect === 'deny' ? 'Restricted object detected' : 'Authorized object permitted'}: ${rule.name}`;
  if (needed <= 1) return settled(candidate, reason, rule.id);

  const key = d.track === undefined ? `${d.camera}:class:${fold(d.target)}` : `${d.camera}:track:${d.track}`;
  const streak = count(streaks, key, candidate, now);
  if (streak.frames >= needed) return { ...settled(candidate, reason, rule.id), ...streak };
  return {
    ...settled('MONITOR', `Candidate ${candidate} pending confirmation (${streak.frames}/${needed} frames): ${reason}`, rule.id),
    ...streak,
    confirmed: false,
    candidate,
  };
}

/** The rules in assets/shots/gategard/rules.webp. The first three ship with the product, the rest are sample setup. */
export const SAMPLE_RULES: readonly Rule[] = [
  { id: 'rule_deny_visual_restrictions', name: 'Deny Restricted Entities', target: '*', effect: 'deny', priority: 100, recognitionPolicy: 'deny' },
  { id: 'rule_deny_dog', name: 'Deny Dogs', target: 'dog', effect: 'deny', priority: 10, minConfidence: 0.8 },
  { id: 'rule_allow_person', name: 'Allow Persons', target: 'person', effect: 'allow', priority: 5, minConfidence: 0.5 },
  { id: 'rule_hold_bags', name: 'Hold bags at the service door', target: 'backpack', effect: 'monitor', priority: 20, minConfidence: 0.6, zones: ['zone_service'] },
  { id: 'rule_allow_van', name: 'Allow vans in the lane', target: 'truck', effect: 'allow', priority: 8, minConfidence: 0.7, zones: ['zone_lane'] },
  { id: 'rule_allow_bicycle', name: 'Allow bicycles', target: 'bicycle', effect: 'allow', priority: 8, minConfidence: 0.6 },
  { id: 'rule_deny_bicycle_walkway', name: 'No bicycles on the walkway', target: 'bicycle', effect: 'deny', priority: 8, minConfidence: 0.6, zones: ['zone_walkway'] },
];
