// How the letter becomes the frame of its own product. Pure: one number in (0 the letter, 1 the finished device), the place of every rigid part out.
// So it runs backwards exactly, can stop anywhere, and tests/unit/mechanism.test.ts can prove that nothing passes through anything.
//
// The front plate is cut into nine bodies along seams that miss every engraved letter. Under it lies the whole display, seen through the letter's opening.
// The metal slides off it, still holding it by four telescopic arms; then the display comes up level, and the metal closes round it, seats and is screwed down.
import type { Point } from './engrave';
import { BOLTS, G, inset } from './outline';

export type Shape = 'wide' | 'tall';
/** Half width, half height and the cut at the corners of the display. The glass, the bezel and the frame take it from here; board.css repeats the cut. */
export const DISPLAY: Record<Shape, { w: number; h: number; cut: number }> = { wide: { w: 1.12, h: 1.22, cut: .46 }, tall: { w: 1.12, h: 1.22, cut: .5 } };
/** Width of the dark bezel round it, and how far that stands above the glass. */
export const BEZEL = { wide: .038, proud: .014 } as const;
/** The display's outline, `d` further out. */
export const displayOutline = ({ w, h, cut }: { w: number; h: number; cut: number }, d = 0): Point[] => { const x = w + d, y = h + d, c = cut + d * (2 - Math.SQRT2); return [[x, y - c], [x - c, y], [c - x, y], [-x, y - c], [-x, c - y], [c - x, -y], [x - c, -y], [x, c - y]]; };

/**
 * The nine bodies, counter-clockwise. `outer` runs along the outside of the block, `inner` along the letter's opening; `mid` and `end` are the seams between them. Seams keep clear of the name, the title marks, the rows and the bolts: see interfacePlate in engrave.ts.
 */
export const BODIES = {
  topLeft: { outer: [[-.69, 1.3], [-.86, 1.3], [-1.2, .96], [-1.2, .515]], mid: [], inner: [[-.6, .515], [-.6, .56], [-.44, .72]], end: [[-.69, .95]] },
  top: { outer: [[.725, 1.3], [-.69, 1.3]], mid: [[-.69, .95]], inner: [[-.44, .72], [.5, .72]], end: [[.725, .93]] },
  topRight: { outer: [[1.2, .62], [1.2, .96], [.86, 1.3], [.725, 1.3]], mid: [[.725, .93]], inner: [[.5, .72], [.6, .62], [1.2, .62]], end: [] },
  left: { outer: [[-1.2, .515], [-1.2, -.515]], mid: [], inner: [[-.6, -.515], [-.6, .515]], end: [] },
  bottomLeft: { outer: [[-1.2, -.515], [-1.2, -.96], [-.86, -1.3], [-.69, -1.3]], mid: [[-.69, -.95]], inner: [[-.44, -.72], [-.6, -.56], [-.6, -.515]], end: [] },
  bottom: { outer: [[-.69, -1.3], [.69, -1.3]], mid: [[.69, -.9], [.61, -.72]], inner: [[.539, -.72], [-.44, -.72]], end: [[-.69, -.95]] },
  bottomRight: { outer: [[.69, -1.3], [.86, -1.3], [1.2, -.96], [1.2, -.66]], mid: [[.61, -.66], [.61, -.72], [.69, -.9]], inner: [], end: [] },
  right: { outer: [[1.2, -.66], [1.2, .2]], mid: [], inner: [[1.2, .2], [.61, .2]], end: [[.61, -.66]] },
  arm: { outer: [], mid: [], inner: [[.61, .2], [-.02, .2], [-.02, -.16], [.539, -.719]], end: [[.54, -.72], [.61, -.72]] },
} as const satisfies Record<string, { outer: readonly Point[]; mid: readonly Point[]; inner: readonly Point[]; end: readonly Point[] }>;
export type Body = keyof typeof BODIES;
export const NAMES = Object.keys(BODIES) as Body[];
/** The body each bolt belongs to, in the order of BOLTS. It never leaves it. */
export const CORNERS = ['topLeft', 'bottomLeft', 'bottomRight', 'topRight'] as const satisfies readonly Body[];
/** Width of the raised rim along the outside. Its upper part is whole; under it the rim is hollow where a sleeve lies. */
export const RIM = { wide: .088, thick: .05, deep: .17 } as const;
/** How much of the lower rim is missing at the start and the end of each run of `outer`. The two side rails have none: sleeves fill them. */
export const HOLLOW: Partial<Record<Body, readonly [start: number, end: number]>> = { topLeft: [.05, .444], top: [.23, .23], topRight: [.07, .05], bottomLeft: [.444, .05], bottom: [.23, .23], bottomRight: [.05, .299] };
/** How deep the ridge along the opening goes. The arm's passes over the lower joint, and the open side's joint rises under the upper right one. */
export const deep = (name: Body): number => (name === 'arm' ? .14 : name === 'topRight' ? .104 : .17);

type Box = readonly [x0: number, y0: number, x1: number, y1: number];
/**
 * What joins two bodies: a dark bed inside the hollow with a copper conductor on it, and a sleeve inside the rim that keeps the outline whole. Fixed to `on`, or floating half-way to `between`. `low`: under the others.
 * Conductors lie where the finished frame shows them.
 */
export interface Joint { on: Body; between?: Body; low?: true; rises?: true; bed: Box; bars: readonly Box[]; sleeve: Box }
export const JOINTS: readonly Joint[] = [
  { on: 'topLeft', bed: [-.72, .9, -.105, 1.205], bars: [[-.7, 1.125, -.125, 1.185]], sleeve: [-.73, 1.211, -.47, 1.296] },
  { on: 'topRight', bed: [-.1, .9, .735, 1.205], bars: [[-.08, 1.125, .715, 1.185]], sleeve: [.505, 1.211, .765, 1.296] },
  { on: 'bottomLeft', bed: [-.72, -1.205, -.105, -.84], bars: [[-.7, -1.17, -.125, -1.11], [-.7, -1.01, -.125, -.95]], sleeve: [-.73, -1.296, -.47, -1.211] },
  { on: 'bottomRight', bed: [-.1, -1.205, .72, -.84], bars: [[-.08, -1.17, .7, -1.11], [-.08, -1.01, .7, -.95]], sleeve: [.47, -1.296, .73, -1.211] },
  { on: 'topLeft', between: 'left', bed: [-1.105, .1875, -.8, .8425], bars: [[-1.075, .21, -1.015, .82]], sleeve: [-1.196, .03, -1.11, .95] },
  { on: 'bottomLeft', between: 'left', bed: [-1.105, -.8425, -.8, -.1875], bars: [[-1.075, -.82, -1.015, -.21]], sleeve: [-1.196, -.95, -1.11, -.03] },
  { on: 'bottomRight', between: 'right', low: true, bed: [1.012, -.9375, 1.095, -.3825], bars: [[1.015, -.915, 1.075, -.405]], sleeve: [1.11, -.95, 1.196, -.505] },
  // The right side has nothing to be drawn out of above it: there the letter is open. This one stands up out of the block and closes it.
  { on: 'right', rises: true, bed: [.8, -.6, 1.105, .195], bars: [[1.015, -.58, 1.075, .175]], sleeve: [1.11, -.503, 1.196, .184] },
];
/** Depths of a joint's parts inside its body, front and back. */
export const JOINT = { bar: [-.107, -.122], bed: [-.122, -.139], sleeve: [-.053, -.166], low: -.0335 } as const;
/** A floor between the lower right corner, its rail and the display. It fills the place the arm has left, and lies low enough for the arm to pass over it. */
export const BRACKET = { front: -.143, back: -.17, shape: [[.66, -.72], [.66, -.95], [.7, -1], [1.006, -.92], [1.006, -.385], [.84, -.385], [.68, -.55]] as readonly Point[] } as const;

/**
 * The four arms that hold the display. Each is a slide of three sections, one inside the other, on a pin in its corner outside the glass; the last section runs behind the glass to a guide post on its back.
 * Sections keep their length. `s` runs across the arm.
 */
export const ARM = { heel: -.15, pin: .5, long: .6, front: -.212, thick: .024, s: [[.074, .118], [.034, .07], [0, .03]] } as const;
const inwards = (i: number): Point => { const [x, y] = BOLTS[i] ?? [0, 0]; return [-Math.sign(x) * Math.SQRT1_2, -Math.sign(y) * Math.SQRT1_2]; };
const along = (i: number, t: number): Point => { const [x, y] = BOLTS[i] ?? [0, 0], [u, v] = inwards(i); return [x + u * t, y + v * t]; };
/** Where each arm is pinned: in its corner, and on the glass. */
export const HEELS = CORNERS.map((_, i) => along(i, ARM.heel)), PINS = CORNERS.map((_, i) => along(i, ARM.pin));

/** A steel shoe on each cut corner of the display, over the bezel and down its side: what the arm behind it carries the pane by. Proud of the bezel, never over the page. */
export const SHOE = { half: .17, over: .012, front: .0155, holes: .125 } as const;
export function shoeAt(i: number, { w, h, cut }: { w: number; h: number; cut: number }): { o: Point[]; screws: Point[] } {
  const [u, v] = inwards(i), at = (across: number, out: number): Point => [-Math.sign(u) * (w - cut / 2) - u * out - v * across, -Math.sign(v) * (h - cut / 2) - v * out + u * across], { half, over, holes } = SHOE, far = BEZEL.wide + over, o = [at(-half, .004), at(half, .004), at(half - .03, far), at(.03 - half, far)];
  const turn = o.reduce((t, a, k) => { const b = o[(k + 1) % o.length] ?? a; return t + a[0] * b[1] - b[0] * a[1]; }, 0);
  return { o: turn < 0 ? o.reverse() : o, screws: [at(-holes, far / 2 + .002), at(holes, far / 2 + .002)] };
}

/** A captive screw: it turns out as far as its collar lets it, and no further. `pitch` is the way it goes in one turn. */
export const SCREW = { travel: .13, pitch: .065, head: .09, shank: .046, end: -.165 } as const;
export const turned = (out: number): number => out * SCREW.travel / SCREW.pitch * 2 * Math.PI;

/** Runs of a body's edge moved into the metal by d. A corner of the letter keeps its mitre; where a seam meets the edge the point goes straight in. */
export function runIn(run: readonly Point[], d: number): Point[] {
  const whole = inset(G, d), near = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6;
  return run.map((p): Point => {
    const corner = G.findIndex((q) => near(q, p)); if (corner >= 0) return whole[corner] ?? p;
    for (const [i, a] of G.entries()) {
      const b = G[(i + 1) % G.length] ?? a, l = Math.hypot(b[0] - a[0], b[1] - a[1]), u: Point = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], t = (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1];
      if (t > 0 && t < l && Math.abs((p[0] - a[0]) * u[1] - (p[1] - a[1]) * u[0]) < 1e-6) return [p[0] - u[1] * d, p[1] + u[0] * d];
    }
    throw new Error(`Not on the outline: ${String(p)}`);
  });
}
/** A run without its first a and its last b. */
export function shortened(run: readonly Point[], a: number, b: number): Point[] {
  const cut = (p: Point | undefined, q: Point | undefined, d: number): Point => { if (!p || !q) throw new Error('A run needs two points'); const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + (q[0] - p[0]) * d / l, p[1] + (q[1] - p[1]) * d / l]; };
  return [cut(run[0], run[1], a), ...run.slice(1, -1), cut(run.at(-1), run.at(-2), b)];
}
/** A body's outline, its real edges moved in by d and its seams left where they are. */
export function outlineOf(name: Body, d = 0): Point[] {
  const { outer, mid, inner, end } = BODIES[name], all: Point[] = [...runIn(outer, d), ...mid, ...runIn(inner, d), ...end];
  return all.filter((p, i) => { const q = all[(i + 1) % all.length] ?? p; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6; });
}
/** The polished ridge along the letter's opening, body by body. At the letter's one sharp corner the arm and the bottom share the mitre. Where a body has a lip, it is the first. */
export function ridges(name: Body): Point[][] {
  const { inner } = BODIES[name], ridge = inner.length ? [...inner, ...runIn(inner, RIM.wide).reverse()] : [];
  if (name === 'bottom') return [ridge, [[.539, -.72], [.539, -.808], [.649, -.808], [.61, -.72]]];
  if (name === 'arm') return [[...ridge.slice(0, inner.length), [.61, -.72], [.61, -.666], ...ridge.slice(inner.length)]];
  return ridge.length ? [ridge] : [];
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** Heavy things: no jerk at either end. */
export const move = (m: number, a: number, b: number): number => { const t = clamp((m - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
/** Set down without haste: its quickest moment is slower. */
export const settle = (m: number, a: number, b: number): number => { const t = clamp((m - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Leaves with some force and is set down slowly. */
const throwOut = (m: number, a: number, b: number): number => { const t = clamp((m - a) / (b - a)); return t * t * (3 - 2 * t) * .35 + (1 - (1 - t) ** 3) * t * .65; };

/** How far the bodies stand out at the widest: just enough for the display with its bezel. The right side goes further, for the arm under it. */
const WIDEST = { x: .57, y: .55, right: .78 } as const;
/** And in the finished frame. The phone's is thinner: there every bit of width belongs to the page. */
export const SEATED: Record<Shape, { x: number; up: number; down: number }> = { wide: { x: .16, up: .145, down: .42 }, tall: { x: .14, up: .14, down: .41 } };
/** The side pieces come down towards the middle of the taller frame. */ const DROP = { left: -.137, right: -.12 } as const;
/** The last gap: the frame stops here, then first the rails and after them the corners go home. */ export const GAP = .024;
const CRACK = .014, /** The block goes over the arm. */ OVER = .185, /** The arm in the end, under everything. */ BELOW = -.25;
/** The display: its back, and its front at rest. SUNK is the ledge it comes to lie over. */
export const GLASS_BACK = .022, UNDER = -.188, SUNK = .115;
/** The ridge round the letter's opening parts at this depth: the upper part stays up and becomes the lip that clamps the bezel. */ export const CAP = .11;
/** What rim and lips stand above the glass in the end. */ export const PROUD = .05;

export interface Move { x: number; y: number; z: number; /** The engraved body alone, against its rim. */ sink: number }
export interface Frame {
  bodies: Record<Body, Move>;
  /** Front of the glass. */ display: number;
  /** How far the joint of the open side has risen out of the right block. */ rise: number;
  /** The ridge of the letter's opening, against the body it belongs to: the body goes home under it, and it stays at the edge of the bezel. */ lips: Record<'left' | 'top' | 'bottom', Point>;
  /** The piece of rim in the letter's open side becomes the fourth lip: how far out, how far up. */ fourth: Point;
  /** How far each captive screw is turned out, 0 to 1, in the order of BOLTS. */ screws: readonly number[];
  /** Copper that carries current, and how far up the frame the current has come. */ charge: number; run: number; /** Light inside the seams. */ seam: number;
  /** 1 the glass hides the page, 0 clear. */ dark: number; /** Brightness of the page. */ power: number; /** The backlight behind it, which comes first. */ glow: number;
  camera: { turn: number; rise: number; away: number };
}

/** Named stretches, for the viewer's phase buttons and the contact sheets. */
export const PHASES = [['Unlock', 0], ['Structure', .12], ['Docking', .37], ['Closing', .48], ['Lock', .7], ['Power', .87], ['Live', 1]] as const;

/** When each side goes home: the sides first, then top and bottom. */
const SHUT = { left: [.47, .69], right: [.475, .695], top: [.49, .705], bottom: [.495, .71] } as const;
/** The last gap closes: rails, then corners. */ const RAILS = [.7, .76] as const, DOCK = [.722, .785] as const;

export function frameAt(m: number, shape: Shape = 'wide'): Frame {
  const seat = SEATED[shape], d = DISPLAY[shape], crack = CRACK * move(m, 0, .07);
  /** One side: out, back to a gap from home. The gap itself closes at its own time for rails and corners. */
  const side = (far: number, home: number, a: number, b: number, [c, e]: readonly [number, number]) => crack + (far - CRACK) * throwOut(m, a, b) - (far - home - GAP) * settle(m, c, e);
  const up = side(WIDEST.y, seat.up, .11, .345, SHUT.top), left = side(WIDEST.x, seat.x, .13, .365, SHUT.left), down = side(WIDEST.y, seat.down, .07, .36, SHUT.bottom), right = side(WIDEST.right, seat.x, .1, .37, SHUT.right);
  const rail = GAP * move(m, ...RAILS), dock = GAP * move(m, ...DOCK);
  const sink = SUNK * move(m, .355, .46), lift = PROUD * move(m, .36, .47), low = move(m, .48, .7);
  const at = (x: number, y: number, z = lift): Move => ({ x, y, z, sink });
  const over = OVER * move(m, .01, .1) * (1 - move(m, .365, .47));
  const lip = (from: readonly [number, number]) => settle(m, ...from);
  return {
    bodies: {
      topLeft: at(-left + dock, up - dock), top: at(0, up - rail), topRight: at(right - dock, up - dock), left: at(-left + rail, DROP.left * low), bottomLeft: at(-left + dock, -down + dock), bottom: at(0, -down + rail), bottomRight: at(right - dock, -down + dock),
      right: at(right - rail, DROP.right * low, lift + over),
      // Along with the block and further, under it. Down only when it has left the glass.
      arm: { x: right - rail + .405 * move(m, .08, .33), y: DROP.right * low, z: BELOW * move(m, .335, .44), sink: 0 },
    },
    display: UNDER * (1 - move(m, .365, .49)),
    rise: .7 * move(m, .2, .46),
    lips: { left: [(seat.x - d.w - BEZEL.wide + .6) * lip(SHUT.left), 0], top: [0, (d.h + BEZEL.wide - .72 - seat.up) * lip(SHUT.top)], bottom: [0, (.72 + seat.down - d.h - BEZEL.wide) * lip(SHUT.bottom)] },
    fourth: [(d.w + BEZEL.wide - 1.112) * move(m, .2, .3), PROUD * move(m, .36, .47)],
    // Out since the plates came apart. Home corner after corner, when the corners are.
    screws: BOLTS.map((_, i) => 1 - move(m, .745 + i * .016, .85 + i * .016)),
    charge: .16 * move(m, .1, .3) + .84 * move(m, .82, .86) - .75 * move(m, .94, 1), run: move(m, .81, .935), seam: move(m, 0, .06) * (1 - move(m, .2, .36)),
    dark: move(m, 0, .1) * (1 - move(m, .81, .9)), glow: move(m, .81, .9), power: move(m, .866, 1),
    camera: { turn: 1 - move(m, .34, .74), rise: 1 - move(m, .36, .74), away: 1 - settle(m, .44, .8) },
  };
}

/** One arm: angle in the plate, and how far from its corner each section begins. */
export function armAt(i: number, f: Frame): { at: Point; angle: number; from: readonly [number, number, number]; reach: number } {
  const corner = f.bodies[CORNERS[i] ?? 'topLeft'], [hx, hy] = HEELS[i] ?? [0, 0], [px, py] = PINS[i] ?? [0, 0], at: Point = [hx + corner.x, hy + corner.y], dx = px - at[0], dy = py - at[1], reach = Math.hypot(dx, dy), last = reach + .03 - ARM.long;
  return { at, angle: Math.atan2(dy, dx), from: [0, last / 2, last], reach };
}
