// What the object can be told. No three.js here: poses and tests use this without loading it.
/** Where a part is and how it is turned. x to the right, y up, z towards the viewer, in units of the letter (2.4 wide, 2.6 high). */
export type Place = readonly [x: number, y: number, z: number, rx: number, ry: number, rz: number];
/** The front of each plate when the monogram is bolted together, front to back. The display lies under the face, and its screws stay in it. */
export const PARTS = ['face', 'logic', 'data', 'base'] as const;
export type Part = (typeof PARTS)[number];
export const CLOSED: Record<Part, Place> = { face: [0, 0, 0, 0, 0, 0], logic: [0, 0, -.24, 0, 0, 0], data: [0, 0, -.57, 0, 0, 0], base: [0, 0, -.76, 0, 0, 0] };
/** The display of the finished device, in the same units. The page's own element is laid over exactly this. */
export const SCREEN = { width: 2.24, height: 2.44 } as const;

/** Everything about one frame. Whoever poses the object writes here and calls render(). */
export interface ObjectState {
  /** Camera: angle round, angle up, height of the view in object units, and where the middle of the object sits in the frame, 0 to 1. */
  az: number; el: number; span: number; x: number; y: number;
  /** The point of the letter that is looked at. */
  focus: readonly [x: number, y: number];
  parts: Record<Part, Place>;
  /** The captive screws of the front plate: 1 out as far as their collars let them, 0 seated. */
  screws: number;
  /** The last one, beside the name, on its own: added to `screws`. */
  last: number;
  /** How far behind its front the object turns: inside it for the letter, on the glass for the screen. */
  pivot: number;
  /** 0 standing, 1 lying on its back. */
  lay: number;
  /** -1 the strip is behind camera left, 0 resting, 1 it has crossed to the right. */
  light: number; gain: number; key: number; paint: number;
  bench: number;
  /** The glass in the letter: 1 dark, 0 clear. */
  sleep: number;
  /** How far the letter has become the device: 0 to 1, for frameAt() in mechanism.ts. */
  wake: number;
  /** One light through the plates: leg number and fraction, or -1 for none. */
  trip: number; rest: number;
  /** Current in the frame's copper: a changed number answers in the metal round it. */
  pulse: number;
}
