// Where everything is at any moment of the opening chapter. Pure: one number in, one frame out, so it plays backwards exactly.
// `s` counts the scenes of docs/v3.md: 0 the letter, 1 apart, 2 the product, 3 its logic, 4 its data, 5 together again.
import { CLOSED, type ObjectState, type Part, type Place } from '~/object/state';
import { clamp, lerp } from './dom';

export const SCENE = { letter: 0, apart: 1, product: 2, logic: 3, data: 4, together: 5 } as const;

/** Windows scrolled, and the scene that is reached there. Level stretches are rests: nothing moves while something is to be read or used. */
export const TRACK: Record<'wide' | 'tall', readonly (readonly [windows: number, s: number])[]> = {
  wide: [[0, 0], [.8, 1], [1.08, 1], [1.9, 1.97], [2.2, 2.05], [2.6, 2.97], [2.88, 3.04], [3.24, 3.97], [3.52, 4.03], [4.06, 5], [4.22, 5]],
  tall: [[0, 0], [.7, 1], [.94, 1], [1.66, 1.97], [1.93, 2.05], [2.28, 2.97], [2.54, 3.04], [2.86, 3.97], [3.12, 4.03], [3.6, 5], [3.74, 5]],
};
const between = (x: number, track: readonly (readonly [number, number])[], from: 0 | 1, to: 0 | 1): number => {
  const n = track.findIndex((k) => k[from] >= x), b = track[n < 0 ? track.length - 1 : n], a = track[n - 1];
  if (!b) return 0;
  return !a || n < 0 ? b[to] : lerp(a[to], b[to], b[from] === a[from] ? 1 : (x - a[from]) / (b[from] - a[from]));
};
export const sceneAt = (windows: number, shape: 'wide' | 'tall'): number => between(windows, TRACK[shape], 0, 1);
/** Where to scroll to for a scene, in windows: a little into its rest. */
export const windowsFor = (s: number, shape: 'wide' | 'tall'): number => { const w = between(s, TRACK[shape], 1, 0), in_ = w + .04; return sceneAt(in_, shape) === s ? in_ : w; };

/** A box on the page for the object to stand in, as shares of the window. h is the height of the letter (or of the screen). */
export interface Box { x: number; y: number; h: number }
export interface Slots { letter: Box; apart: Box; screen: Box; together: Box }
/** What the visitor adds: a pull on the letter (0 to 1), the pointer (-1 to 1), and how far the plates have closed after the page opened. */
export interface Touch { pull: number; tiltX: number; tiltY: number; loose: number; /** The light passing over the letter once, when the page opens. */ glance: number }

/** Smooth from a to b with no jerk at either end: a heavy thing that is moved and set down. */
export const ease = (s: number, a: number, b: number): number => { const t = clamp((s - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
const mix = (a: Place, b: Place, t: number): Place => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t), lerp(a[4], b[4], t), lerp(a[5], b[5], t)];
const shift = (p: Place, x: number, y: number, z: number, ry = 0, rx = 0): Place => [p[0] + x, p[1] + y, p[2] + z, p[3] + rx, p[4] + ry, p[5]];

const ORDER = ['bolts', 'face', 'glass', 'logic', 'data', 'base'] as const satisfies readonly Part[];
/** Apart: equal steps between the four plates, the glass half-way behind the first, the bolts drawn right out. */
const APART: Record<Part, number> = { bolts: 3.55, face: 2.2, glass: 1.45, logic: .72, data: -.72, base: -2.16 };
/** Behind the screen the other three wait like sheets in a file, each showing its edge. */
const FILED: Record<'logic' | 'data' | 'base', Place> = { logic: [.075, -.03, -.62, 0, 0, 0], data: [.15, -.06, -1.05, 0, 0, 0], base: [.225, -.09, -1.5, 0, 0, 0] };
const OUT: Record<'wide' | 'tall', Place> = { wide: [.86, -.02, -.5, 0, -.3, 0], tall: [.08, -.46, -.5, .3, 0, 0] };
const CAMERA = {
  letter: { az: -.5, el: .1 }, apart: { wide: { az: .95, el: .17, units: 3.35 }, tall: { az: .5, el: .42, units: 4.75 } }, together: { az: .34, el: .1 },
} as const;
/** Height of the letter and of the screen in object units: how a box on the page becomes a distance. */
const LETTER = 2.62, SCREEN_H = 2.44;
/** Where the bolts are put away: above the picture. The object does not draw them from HIDDEN on. */
const AWAY = 5.4;

export type Pose = Omit<ObjectState, 'trip' | 'rest' | 'pulse' | 'key' | 'paint'>;

export function poseAt(s: number, slots: Slots, touch: Touch, shape: 'wide' | 'tall'): Pose {
  const tall = shape === 'tall', apart = CAMERA.apart[shape];
  /** How far each part has left (bolts first, base last) and come back (base first, bolts last). */
  const gone = (i: number) => ease(s + touch.pull * .62, .06 + i * .055, .72 + i * .055) , back = (i: number) => ease(s, 4.12 + (5 - i) * .06, 4.66 + (5 - i) * .06);
  const turn = ease(s, 1.02, 1.62), home = ease(s, 4.08, 4.92), onStage = turn * (1 - home);
  const parts = { ...CLOSED };
  ORDER.forEach((part, i) => {
    // Upright there is a heading above the bolts, so they are not drawn as far.
    const far = tall && part === 'bolts' ? 2.72 : APART[part], closed = shift(CLOSED[part], 0, 0, touch.loose * APART[part] * .06), spread = shift(closed, 0, 0, far - CLOSED[part][2]);
    let p = mix(closed, spread, gone(i));
    if (part === 'face' || part === 'glass') p = mix(p, CLOSED.face, turn);
    // Drawn out, then lifted away; never towards the camera. Laid on its back, the letter's own axis already points up.
    else if (part === 'bolts') p = mix(p, tall ? [0, AWAY, 7, 0, 0, 0] : shift(p, 0, AWAY, 0), ease(s, 1, tall ? 1.34 : 1.4));
    else {
      const out = part === 'logic' ? ease(s, 2.08, 2.96) * (1 - ease(s, 3.06, 3.8)) : part === 'data' ? ease(s, 3.1, 3.94) * (1 - ease(s, 4.02, 4.4)) : 0;
      p = mix(p, mix(FILED[part], OUT[shape], out), turn);
    }
    // Coming home: everything returns along the axis it left by. The glass sinks back into the letter.
    // The bolts are lowered in front of their holes, then go in.
    parts[part] = s <= 4 ? p : part === 'bolts' ? mix(shift(closed, 0, AWAY * (1 - ease(s, 4.3, 4.66)), 1.5), closed, ease(s, 4.62, 4.96)) : mix(p, closed, back(i));
  });

  const wideOpen = ease(s, .02, .98), from = CAMERA.letter, to = CAMERA.together;
  const az = lerp(lerp(lerp(from.az, apart.az, wideOpen), 0, turn), to.az, home), el = lerp(lerp(lerp(from.el, apart.el, wideOpen), 0, turn), to.el, home);
  const span = (box: Box, units: number) => units / box.h, at = (k: 'x' | 'y') => lerp(lerp(lerp(slots.letter[k], slots.apart[k], wideOpen), slots.screen[k], turn), slots.together[k], home);
  // Lying plates need the lamp most. Halfway down they face it, and would burn out: there it is dimmed.
  const lay = tall ? ease(s, .1, .95) * (1 - ease(s, 1.02, 1.6)) : 0;
  const free = 1 - onStage; // face-on nothing may move the screen: it is being read
  return {
    parts,
    az: az + touch.tiltX * .13 * free - .2 * touch.pull * (1 - wideOpen), el: el + touch.tiltY * .05 * free,
    span: lerp(lerp(lerp(span(slots.letter, LETTER), span(slots.apart, apart.units), wideOpen), span(slots.screen, SCREEN_H), turn), span(slots.together, LETTER), home) * (1 + .22 * touch.pull * (1 - wideOpen)),
    x: at('x'), y: at('y'), focus: [0, 0], last: 0, gain: 1 + .95 * lampUp(s) * (1 - .75 * home) * (tall && s < 2 ? lay * lay : 1) - 2 * lay * (1 - lay), pivot: .5 * (1 - onStage),
    lay,
    light: lerp(lerp(lerp(.35 - touch.glance, -.8, wideOpen), .1 + .55 * (s - 3) * onStage, turn), .15, home) + touch.tiltX * .1 * free,
    bench: tall ? Math.max(1 - ease(s, .05, .3), ease(s, 4.6, 5)) : Math.max(1 - ease(s, 1.08, 1.6), ease(s, 4.55, 5)),
    sleep: lerp(lerp(.8, .76, wideOpen), .84, home),
    wake: awake(s) ? 1 : 0,
  };
}

/** The lamp is turned up while the letter is open: 0 to 1. */
export const lampUp = (s: number): number => ease(s, .1, .9) * (1 - ease(s, 1.06, 1.56)) + ease(s, 4.5, 5);
/** The studio's lights: 1 lit, 0 only the screen. */
export const studioLight = (s: number): number => 1 - ease(s, 1.14, 1.72) * (1 - ease(s, 4.16, 4.86));
/**
 * Between which moments a scene's words may stand. Inside, they are there; outside, they are not: scrolling decides which, and the change
 * itself takes its own short time (`--on` in stage.css). So wherever somebody stops, no word is left half drawn. Each stretch lies where
 * nothing that moves can touch the words: `tests/e2e/path.e2e.ts` measures that all along the way.
 */
type Stay = readonly [from: number, to: number];
const STAY: Record<number, Stay> = { 0: [-1, .38], 1: [.42, 1.06], 2: [1.53, 2.33], 3: [2.4, 3.36], 4: [3.44, 4.24], 5: [4.79, 9] };
export const present = (s: number, scene: number): boolean => { const [from, to] = STAY[scene] ?? [0, 0]; return s > from && s < to; };
/** The names beside the plates come when there is a plate to stand beside. On an upright screen the bolts pass there first. */
export const named = (s: number, shape: 'wide' | 'tall'): boolean => s > (shape === 'wide' ? .78 : .86) && s < 1.06;
/** The form belongs to the product, its logic and its data. */
export const editable = (s: number): boolean => s > 1.72 && s < 4.05;
/** From here the front plate faces the reader and its screen is on. The light then crosses it in its own time: this is the moment the letter becomes a product. */
export const awake = (s: number): boolean => s > 1.66 && s < 4.05;

/**
 * The end of the page, and of the day. The plates go back one by one while the view comes round to the side the page did not begin on.
 * A phone comes closer still, to the edge of the front plate where his name is cut. `seat` is the last bolt, which takes its own time once everything else is home.
 */
export function closingPose(progress: number, box: Box, touch: Touch, shape: 'wide' | 'tall', seat = 1): Pose {
  const parts = { ...CLOSED }, near = ease(progress, .08, .98), tall = shape === 'tall';
  ORDER.forEach((part, i) => { const late = ease(progress, .02 + (5 - i) * .06, .6 + (5 - i) * .062); parts[part] = shift(CLOSED[part], 0, 0, (APART[part] - CLOSED[part][2]) * .62 * (1 - late)); });
  /** It is turned home, goes a hair too far, and settles. */
  const turned = seat < .8 ? 1 - ease(seat, 0, .8) : -.035 * Math.sin((seat - .8) / .2 * Math.PI);
  return {
    parts, az: lerp(tall ? .95 : 1.15, tall ? .34 : .5, near) + touch.tiltX * .1, el: lerp(.34, .07, near) + touch.tiltY * .04,
    span: LETTER / box.h * lerp(tall ? 1.5 : 1.9, 1, near), x: box.x, y: box.y, focus: tall ? [lerp(0, .1, near), lerp(0, -.5, near)] : [0, 0], last: progress > .9 || seat < 1 ? turned : 0, pivot: .5,
    // The room is dark. One lamp crosses the edges as the bolt comes home.
    lay: 0, light: lerp(-.75, .55, seat) + touch.tiltX * .12, gain: lerp(.62, .86, seat), bench: .6 * ease(progress, .4, 1), sleep: .9, wake: 0,
  };
}
