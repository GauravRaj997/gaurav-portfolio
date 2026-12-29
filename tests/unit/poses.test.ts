import { describe, expect, it } from 'vitest';
import { facing, matrixFor, type Quad } from '~/lib/homography';
import { closingPose, awake, editable, named, poseAt, present, SCENE, sceneAt, type Slots, studioLight, TRACK, windowsFor } from '~/motion/poses';
import { CLOSED, type Part } from '~/object/state';

const slots: Slots = { letter: { x: .63, y: .6, h: .58 }, apart: { x: .57, y: .57, h: .54 }, screen: { x: .26, y: .51, h: .75 }, together: { x: .7, y: .53, h: .52 } };
const rest = { pull: 0, tiltX: 0, tiltY: 0, loose: 0, glance: 0 }, SHAPES = ['wide', 'tall'] as const;
/** Everything in a frame as one row of numbers. */
const numbers = (s: number, shape: 'wide' | 'tall') => { const { parts, wake, ...others } = poseAt(s, slots, rest, shape); expect(wake).toBe(awake(s) ? 1 : 0); return [...Object.values(parts).flat(), ...Object.values(others).flat() as number[]]; };

describe.each(SHAPES)('the opening chapter, %s', (shape) => {
  it('starts and ends as the closed letter', () => {
    for (const s of [0, 5]) for (const [part, place] of Object.entries(poseAt(s, slots, rest, shape).parts)) place.forEach((v, i) => { expect(v, `${part} at ${String(s)}`).toBeCloseTo(CLOSED[part as Part][i] ?? 0, 5); });
  });
  it('never jumps: a small scroll is a small movement, everywhere', () => {
    let before = numbers(0, shape);
    for (let s = .005; s <= 5; s += .005) {
      const now = numbers(s, shape);
      now.forEach((v, i) => {
        expect(Number.isFinite(v)).toBe(true); expect(Math.abs(v - (before[i] ?? 0)), `value ${String(i)} at ${s.toFixed(3)}`).toBeLessThan(.16);
      });
      before = now;
    }
  });
  it('holds the screen still and square while it is being used', () => {
    const at = (s: number) => { const { parts: { face }, az, el, x, y, span } = poseAt(s, slots, { ...rest, tiltX: 1, tiltY: -1 }, shape); return { face, az, el, x, y, span }; };
    for (const s of [2, 2.5, 3, 3.5, 4]) expect(at(s)).toEqual(at(2));
    expect(at(2).az).toBe(0); expect(at(2).el).toBe(0);
  });
  it('reads the scroll and the way back alike', () => {
    let last = -1;
    for (let w = 0; w < 6; w += .02) { const s = sceneAt(w, shape); expect(s).toBeGreaterThanOrEqual(last); last = s; }
    for (const s of Object.values(SCENE)) expect(sceneAt(windowsFor(s, shape), shape)).toBeCloseTo(s, 5);
    expect(sceneAt(99, shape)).toBe(TRACK[shape].at(-1)?.[1]);
  });
  it('leaves by the way it came: opened further it is further apart, and the order of the plates never changes', () => {
    for (let s = 0; s <= 1; s += .05) { const { face, logic, data, base } = poseAt(s, slots, rest, shape).parts; expect(face[2]).toBeGreaterThan(logic[2]); expect(logic[2]).toBeGreaterThan(data[2]); expect(data[2]).toBeGreaterThan(base[2]); }
  });
});

it('no two texts share the page', () => {
  for (let s = 0; s <= 5; s += .01) expect(Object.values(SCENE).filter((scene) => present(s, scene)).length, s.toFixed(2)).toBeLessThanOrEqual(1);
  for (const scene of Object.values(SCENE)) expect(present(scene, scene)).toBe(true);
  for (const shape of ['wide', 'tall'] as const) for (let s = 0; s <= 5; s += .01) if (named(s, shape)) expect(present(s, SCENE.apart), 'a name without its sentence').toBe(true);
});
it('the light crosses a plate only while it faces the reader, and the form is there only with the screen', () => {
  for (const shape of SHAPES) for (let s = 0; s <= 5; s += .01) { if (awake(s)) { const { az, el } = poseAt(s, slots, rest, shape); expect(Math.abs(az) + Math.abs(el), s.toFixed(2)).toBeLessThan(.001); } if (editable(s)) expect(awake(s)).toBe(true); }
});
it('the studio is lit for the letter and dark for the screen', () => { expect([0, 1, 2, 3, 4, 5].map((s) => Math.round(studioLight(s)))).toEqual([1, 1, 0, 0, 0, 1]); });
it('the page ends with the letter closed', () => { expect(closingPose(1, slots.letter, rest, 'wide').parts).toEqual(CLOSED); expect(closingPose(1, slots.letter, rest, 'wide').last).toBeCloseTo(0, 5); });
it('the screws are out while the letter is open, and never further than their collars let them', () => {
  for (const shape of SHAPES) for (let s = 0; s <= 5; s += .01) { const { screws } = poseAt(s, slots, { ...rest, pull: 1, loose: 1 }, shape); expect(screws).toBeGreaterThanOrEqual(0); expect(screws).toBeLessThanOrEqual(1); if (s > .3 && s < 4.6) expect(screws).toBe(1); }
  expect(poseAt(0, slots, rest, 'wide').screws).toBe(0); expect(poseAt(5, slots, rest, 'wide').screws).toBe(0);
});
it('the last bolt is turned home without a jump, and comes out the way it went in', () => {
  let before = closingPose(1, slots.letter, rest, 'wide', 0).last; expect(before).toBe(1);
  for (let seat = 0; seat <= 1; seat += .01) { const { last } = closingPose(1, slots.letter, rest, 'wide', seat); expect(Math.abs(last - before)).toBeLessThan(.06); before = last; }
});

describe('the page inside the plate', () => {
  /** Applies a CSS matrix3d to a point, as the browser does. */
  const apply = (css: string, x: number, y: number) => { const m = css.slice(9, -1).split(',').map(Number), at = (i: number) => m[i] ?? NaN, w = at(3) * x + at(7) * y + at(15); return [(at(0) * x + at(4) * y + at(12)) / w, (at(1) * x + at(5) * y + at(13)) / w]; };
  const quad: Quad = [[120, 80], [610, 130], [580, 640], [90, 700]];
  it('lands on the four corners it was given', () => {
    const css = matrixFor(500, 600, quad) ?? '';
    ([[0, 0], [500, 0], [500, 600], [0, 600]] as const).forEach(([x, y], i) => { const [px = NaN, py = NaN] = apply(css, x, y); expect(px).toBeCloseTo(quad[i]?.[0] ?? 0, 2); expect(py).toBeCloseTo(quad[i]?.[1] ?? 0, 2); });
  });
  it('knows its front from its back', () => { expect(facing(quad)).toBeGreaterThan(0); expect(facing([quad[1], quad[0], quad[3], quad[2]])).toBeLessThan(0); });
});
describe('the lamp', () => {
  it('is up when the letter is open, and down while upright plates face it', () => {
    for (const shape of SHAPES) expect(poseAt(1, slots, rest, shape).gain).toBeGreaterThan(1.8);
    for (let s = 0; s <= 5; s += .02) { const { gain, lay } = poseAt(s, slots, rest, 'tall'); expect(gain).toBeGreaterThan(.45); expect(gain).toBeLessThan(2); if (lay > .35 && lay < .65) expect(gain).toBeLessThan(1); }
  });
});
