import { describe, expect, it } from 'vitest';
import { decide, matching, SAMPLE_RULES, type Detection, type Options, type Rule, type Streaks } from '../../src/mechanisms/gategard';

// Every expected value was printed by GateGard's own Python rule and decision engines at b8a8012, run on these inputs on
// 25 December 2026. None was worked out by hand or taken from the port.

const seen = (target: string, confidence: number, zone?: string, more: Partial<Detection> = {}): Detection =>
  ({ target, confidence, camera: 'camera_01', ...(zone ? { zones: [zone] } : {}), ...more });

describe('GateGard decisions with the rules in rules.webp', () => {
  it.each<[string, Detection, string, string | null, string]>([
    ['allows a person', seen('person', 0.94, 'zone_walkway'), 'ALLOWED', 'rule_allow_person', 'Authorized object permitted: Allow Persons'],
    ['denies when allow and deny tie', seen('bicycle', 0.86, 'zone_walkway'), 'DENIED', 'rule_deny_bicycle_walkway', 'Restricted object detected: No bicycles on the walkway'],
    ['allows the same bicycle elsewhere', seen('bicycle', 0.86), 'ALLOWED', 'rule_allow_bicycle', 'Authorized object permitted: Allow bicycles'],
    ['denies a dog', seen('dog', 0.91, 'zone_walkway'), 'DENIED', 'rule_deny_dog', 'Restricted object detected: Deny Dogs'],
    ['counts a rule threshold as met when equal', seen('dog', 0.8, 'zone_walkway'), 'DENIED', 'rule_deny_dog', 'Restricted object detected: Deny Dogs'],
    ['has no rule for a less certain dog', seen('dog', 0.76, 'zone_walkway'), 'UNKNOWN', null, "No policy rules matched target 'dog'"],
    ['allows a truck in the lane', seen('truck', 0.89, 'zone_lane'), 'ALLOWED', 'rule_allow_van', 'Authorized object permitted: Allow vans in the lane'],
    ['has no rule for a truck outside it', seen('truck', 0.89), 'UNKNOWN', null, "No policy rules matched target 'truck'"],
    ['only monitors a bag', seen('backpack', 0.72, 'zone_service'), 'MONITOR', 'rule_hold_bags', 'Observation flagged for monitoring: Hold bags at the service door'],
    ['will not decide on low confidence', seen('person', 0.41, 'zone_service'), 'LOW_CONFIDENCE', null, 'Detection confidence 0.41 is below threshold 0.50'],
    ['decides at exactly the threshold', seen('person', 0.5), 'ALLOWED', 'rule_allow_person', 'Authorized object permitted: Allow Persons'],
    ['has no rule for a cat', seen('cat', 0.9), 'UNKNOWN', null, "No policy rules matched target 'cat'"],
    ['ignores case and spaces in the target', seen(' DOG ', 0.9), 'DENIED', 'rule_deny_dog', 'Restricted object detected: Deny Dogs'],
    ['puts the block list first', seen('person', 0.94, undefined, { recognitionPolicy: 'deny' }), 'DENIED', 'rule_deny_visual_restrictions', 'Restricted object detected: Deny Restricted Entities'],
    ['checks confidence before the block list', seen('person', 0.3, undefined, { recognitionPolicy: 'deny' }), 'LOW_CONFIDENCE', null, 'Detection confidence 0.30 is below threshold 0.50'],
    ['rounds the message like Python', seen('dog', 0.499), 'LOW_CONFIDENCE', null, 'Detection confidence 0.50 is below threshold 0.50'],
  ])('%s', (_, detection, outcome, rule, reason) => {
    expect(decide(SAMPLE_RULES, detection)).toMatchObject({ outcome, rule, reason, confirmed: true, frames: 1, candidate: null });
  });
  it('rounds an exact half to the even digit, as Python does', () => {
    expect(decide(SAMPLE_RULES, seen('dog', 0.125), { lowConfidence: 0.625 }).reason).toBe('Detection confidence 0.12 is below threshold 0.62');
  });
});

describe('GateGard rule conditions', () => {
  const rules: Rule[] = [
    { id: 'people', name: 'Allow Persons', target: 'person', effect: 'allow', minConfidence: 0.5, priority: 5 },
    { id: 'night', name: 'Watch people', target: 'Person', effect: 'monitor', maxConfidence: 0.6, priority: 5 },
    { id: 'off', name: 'Switched off', target: 'person', effect: 'deny', priority: 99, enabled: false },
    { id: 'cam2', name: 'Other gate', target: 'person', effect: 'deny', priority: 50, cameras: ['cam_2'] },
    { id: 'named', name: 'Known courier', target: '*', effect: 'allow', identity: 'Courier A', priority: 30 },
    { id: 'any_known', name: 'Any known at staff door', target: '*', effect: 'monitor', identity: '*', priority: 40, zones: ['staff'] },
  ];
  it.each<[string, Detection, string, string]>([
    ['skips a rule that is switched off', seen('person', 0.94), 'ALLOWED', 'people'],
    ['puts allow before monitor on a tie', seen('person', 0.55), 'ALLOWED', 'people'],
    ['keeps a rule to its camera', { ...seen('person', 0.94), camera: 'cam_2' }, 'DENIED', 'cam2'],
    ['matches a recognised name', seen('person', 0.94, undefined, { identity: 'courier a' }), 'ALLOWED', 'named'],
    ['matches any recognised name', seen('person', 0.94, 'staff', { identity: 'X' }), 'MONITOR', 'any_known'],
  ])('%s', (_, detection, outcome, rule) => expect(decide(rules, detection)).toMatchObject({ outcome, rule }));
  it('lists what applies, highest priority first, without reordering its input', () => {
    const before = SAMPLE_RULES.map((r) => r.id);
    expect(matching(SAMPLE_RULES, seen('bicycle', 0.86, 'zone_walkway')).map((r) => r.id)).toEqual(['rule_allow_bicycle', 'rule_deny_bicycle_walkway']);
    expect(SAMPLE_RULES.map((r) => r.id)).toEqual(before);
  });
});

describe('GateGard frames in a row', () => {
  const run = (frames: number, steps: [Detection, number][]) => {
    let streaks: Streaks | undefined;
    return steps.map(([d, now]) => {
      const options: Options = { frames, now, ...(streaks ? { streaks } : {}) };
      const r = decide(SAMPLE_RULES, d, options);
      streaks = r.streaks;
      return [r.outcome, r.confirmed, r.frames, r.candidate];
    });
  };
  const person = (confidence = 0.94, track?: number) => seen('person', confidence, undefined, track === undefined ? {} : { track });
  const dog = (track: number) => seen('dog', 0.91, undefined, { track });
  const waiting = (n: number, candidate = 'ALLOWED') => ['MONITOR', false, n, candidate];

  it('waits for three frames, then allows', () => {
    expect(run(3, [[person(), 0], [person(), 1], [person(), 2], [person(), 3]]))
      .toEqual([waiting(1), waiting(2), ['ALLOWED', true, 3, null], ['ALLOWED', true, 4, null]]);
    expect(decide(SAMPLE_RULES, person(), { frames: 3 }).reason)
      .toBe('Candidate ALLOWED pending confirmation (1/3 frames): Authorized object permitted: Allow Persons');
  });
  it('does not restart when one frame in between is too uncertain', () => {
    expect(run(3, [[person(), 0], [person(0.3), 1], [person(), 2], [person(), 3]]))
      .toEqual([waiting(1), ['LOW_CONFIDENCE', true, 1, null], waiting(2), ['ALLOWED', true, 3, null]]);
  });
  it('restarts when the candidate changes', () => {
    expect(run(2, [[person(0.94, 7), 0], [person(0.94, 7), 1], [dog(7), 2], [dog(7), 3], [person(0.94, 7), 4]]))
      .toEqual([waiting(1), ['ALLOWED', true, 2, null], waiting(1, 'DENIED'), ['DENIED', true, 2, null], waiting(1)]);
  });
  it('forgets after more than five seconds', () => {
    expect(run(3, [[person(), 0], [person(), 5], [person(), 10.5]])).toEqual([waiting(1), waiting(2), waiting(1)]);
  });
  it('counts two tracked people separately', () => {
    expect(run(2, [[person(0.94, 1), 0], [person(0.94, 2), 0], [person(0.94, 1), 1]])).toEqual([waiting(1), waiting(1), ['ALLOWED', true, 2, null]]);
  });
});
