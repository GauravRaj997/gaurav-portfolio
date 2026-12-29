// How the letter becomes the frame of its own product. Pure: one number in (0 the letter, 1 the finished device), the place of every rigid part out.
// So it runs backwards exactly, can stop anywhere, and tests/unit/mechanism.test.ts can prove that nothing passes through anything.
//
// The front plate is cut into nine bodies along seams that miss every engraved letter. Under it, unseen, lies black glass in the shape of the letter;
// the glass in the letter's opening is the other half. Metal moves off, the two halves lie side by side, and that is the display.
import type { Point } from './engrave';
import { BOLTS, G, inset } from './outline';

/** chassis: rails run out on slides, the display comes through, they close on it. nested: slats slide under each other. folding: leaves turn back on hinges at the rim. */
export type Concept = 'chassis' | 'nested' | 'folding';
/** Half width, half height and the cut at the corners of the display. Everything takes it from here: the glass, the page's clip, the camera. */
export const DISPLAY: Record<Concept, { w: number; h: number; cut: number }> = {
  chassis: { w: 1.12, h: 1.22, cut: .42 }, nested: { w: .995, h: 1.095, cut: .27 }, folding: { w: .995, h: 1.095, cut: .3 },
};
export const displayOutline = ({ w, h, cut }: { w: number; h: number; cut: number }): Point[] => [[w, h - cut], [w - cut, h], [cut - w, h], [-w, h - cut], [-w, cut - h], [cut - w, -h], [w - cut, -h], [w, cut - h]];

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
/** Which way each body leaves the middle. */
export const WAY: Record<Body, Point> = { topLeft: [-1, 1], top: [0, 1], topRight: [1, 1], left: [-1, 0], bottomLeft: [-1, -1], bottom: [0, -1], bottomRight: [1, -1], right: [1, 0], arm: [1, 0] };

/** Copper slides, as wide as the frame that will show them. Each is fixed to one body and runs inside the hollow of the next; `between` floats half-way between two. x and y from, to. */
export const SLIDES: readonly { on: Body; between?: Body; box: readonly [x0: number, y0: number, x1: number, y1: number] }[] = [
  { on: 'topLeft', box: [-.72, .9, -.03, 1.205] }, { on: 'topRight', box: [.03, .9, .735, 1.205] },
  { on: 'topLeft', between: 'left', box: [-1.105, .165, -.8, .82] }, { on: 'bottomLeft', between: 'left', box: [-1.105, -.82, -.8, -.165] },
  { on: 'bottomLeft', box: [-.72, -1.205, -.03, -.9] }, { on: 'bottomRight', box: [.03, -1.205, .72, -.9] }, { on: 'bottomRight', box: [.8, -.83, 1.105, -.03] },
];
/** The slide the right side does not have: it stands up out of the lower block and closes the letter's opening. */
export const SPINE = [.8, -.6, 1.105, .16] as const;
/** Its counterpart in the corner above. */
export const REACH: readonly Point[] = [[.8, .66], [1.105, .66], [1.105, .92], [.9, 1.12], [.9, .885], [.8, .885]];
/** In the back of each corner lies a fork that points at the middle: from behind the bolt to the edge of the body, its gap wide enough for bolt and rod. `short` keeps one prong from showing beside the finished corner. */
export const FORK = { back: -.142, thick: .027 } as const;
export const FORKS = ([['topLeft', 0, .4, -.17, 0], ['bottomLeft', 1, .4, -.17, 0], ['bottomRight', 2, .24, -.25, .08], ['topRight', 3, .31, -.17, 0]] as const).map(([on, bolt, edge, heel, short]) => {
  const [bx, by] = BOLTS[bolt] ?? [0, 0], u: Point = [-Math.sign(bx) * Math.SQRT1_2, -Math.sign(by) * Math.SQRT1_2], at = (t: number, s: number): Point => [bx + u[0] * t - u[1] * s, by + u[1] * t + u[0] * s];
  return { on, u, shape: [at(heel, -.112), at(edge, -.112), at(edge, -.068), at(heel + .07, -.068), at(heel + .07, .068), at(edge - short, .068), at(edge - short, .112), at(heel, .112)] };
});
/** A bracket between the lower right corner and its rail. It fills the place the arm has left. */
export const BRACKET: readonly Point[] = [[.665, -.83], [.795, -.83], [.795, -.5], [.665, -.62]];

/** A slide has a groove along its middle. */
export const groove = ([x0, y0, x1, y1]: readonly [number, number, number, number]): Point[] => { const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, long = .06, half = .016; return x1 - x0 > y1 - y0 ? [[x0 + long, cy - half], [x1 - long, cy - half], [x1 - long, cy + half], [x0 + long, cy + half]] : [[cx - half, y0 + long], [cx + half, y0 + long], [cx + half, y1 - long], [cx - half, y1 - long]]; };
/** Runs of a body's edge moved into the metal by d. A corner of the letter keeps its mitre; where a seam meets the edge the point goes straight in. */
export function runIn(run: readonly Point[], d: number): Point[] {
  const whole = inset(G, d), near = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6;
  return run.map((p): Point => {
    const corner = G.findIndex((q) => near(q, p)); if (corner >= 0) return whole[corner] ?? p;
    for (const [i, a] of G.entries()) { const b = G[(i + 1) % G.length] ?? a, l = Math.hypot(b[0] - a[0], b[1] - a[1]), u: Point = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], t = (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]; if (t > 0 && t < l && Math.abs((p[0] - a[0]) * u[1] - (p[1] - a[1]) * u[0]) < 1e-6) return [p[0] - u[1] * d, p[1] + u[0] * d]; }
    throw new Error(`Not on the outline: ${String(p)}`);
  });
}
/** A body's outline, its real edges moved in by d and its seams left where they are. */
export function outlineOf(name: Body, d = 0): Point[] {
  const { outer, mid, inner, end } = BODIES[name], all: Point[] = [...runIn(outer, d), ...mid, ...runIn(inner, d), ...end];
  return all.filter((p, i) => { const q = all[(i + 1) % all.length] ?? p; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6; });
}

/** The polished ridge along the letter's opening, body by body. At the letter's one sharp corner the arm and the bottom share the mitre. Where a body has a lip, it is the first. */
export function ridges(name: Body): Point[][] {
  const { inner } = BODIES[name], along = inner.length ? [...inner, ...runIn(inner, .088).reverse()] : [];
  if (name === 'bottom') return [along, [[.539, -.72], [.539, -.808], [.649, -.808], [.61, -.72]]];
  if (name === 'arm') return [[...along.slice(0, inner.length), [.61, -.72], [.61, -.666], ...along.slice(inner.length)]];
  return along.length ? [along] : [];
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** Heavy things: no jerk at either end. */
export const move = (m: number, a: number, b: number): number => { const t = clamp((m - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
/** Set down without haste: its quickest moment is slower. */
export const settle = (m: number, a: number, b: number): number => { const t = clamp((m - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Leaves with some force and is set down slowly. */
const throwOut = (m: number, a: number, b: number): number => { const t = clamp((m - a) / (b - a)); return t * t * (3 - 2 * t) * .35 + (1 - (1 - t) ** 3) * t * .65; };

/** How far rails stand out at the widest, and in the finished frame. The widest lets the whole display through; the last leaves room for the bolts beside it. */
export const WIDEST = .56, SEATED = { x: .18, up: .12, down: .39 }, /** The side blocks come down to the middle of the taller frame. */ DROP = -.135, CRACK = .014;
/** Depths. SUNK is the ledge the display lies on: below the back of the glass. */
export const GLASS_BACK = .03, SUNK = .115, /** The ridge round the letter's opening parts at this depth: the upper part stays up and becomes the lip that holds the glass. */ CAP = .11, PARKED = -.54, /** Front of the copper plate that waits behind. */ BEHIND = -1.04, UNDER = -.172, LIP = .022, /** What the lip and the rim stand above the glass in the end. */ PROUD = .05;

export interface Move { x: number; y: number; z: number; /** The engraved body alone, against its rim. */ sink: number; /** folding only: turned back about its outer edge, radians. */ fold: number }
export interface Frame {
  bodies: Record<Body, Move>;
  /** nested only: how far the inner two slats have gone out, and down. */ slats: readonly [out: number, down: number][];
  /** Front of the glass under the plate, how far the glass in the opening has come to it, and how far its thin frame has drawn in behind. */ display: number; join: number; tuck: number;
  /** How far the four forks have come out of the corners. They take the display over from the rods. */ forks: number;
  /** Length of the four rods that carry the display. They run in the holes the letter's bolts have left, out from the plate behind. */ rods: number;
  /** The copper that rises from the right block, and the one that comes down from the corner to meet it. */ spine: number; reach: number;
  /** The ridge of the letter's opening, against the body it belongs to: the body goes home under it, and it stays at the edge of the glass. */ lips: Record<'left' | 'top' | 'bottom', Point>;
  /** How far the piece of rim beside the glass has risen, to be its fourth lip. */ proud: number;
  /** Bolts over their holes: how far beyond the frame (the upper pair above it, the lower pair below), and how far in front. */ bolts: { away: number; out: number };
  /** Copper that carries current. */ charge: number; /** Light inside the seams. */ seam: number;
  /** 1 the glass hides the page, 0 clear. */ dark: number; /** Brightness of the page. */ power: number;
  camera: { turn: number; rise: number; away: number; push: number };
}

/** Named stretches, for the viewer's phase buttons and the contact sheets. */
export const PHASES = [['Anticipation', 0], ['Unlock', .07], ['Structure', .2], ['Docking', .39], ['Lock', .6], ['Power', .9], ['Live', 1]] as const;

/** When each side goes home: the sides first, then top and bottom. */
const SHUT = { left: [.6, .82], right: [.61, .83], top: [.635, .855], bottom: [.64, .86] } as const;
const chassis = (m: number): Pick<Frame, 'bodies'> => {
  // One dependency after another: the top is free first, then the side, then the bottom, then the block that carries the arm.
  const crack = CRACK * move(m, .07, .15), span = (to: number, a: number, b: number, c: number, d: number) => crack + (WIDEST - CRACK) * throwOut(m, a, b) - (WIDEST - to) * settle(m, c, d);
  const up = span(SEATED.up, .2, .42, ...SHUT.top), left = span(SEATED.x, .235, .45, ...SHUT.left), down = span(SEATED.down, .265, .475, ...SHUT.bottom), right = span(SEATED.x, .265, .46, ...SHUT.right);
  const sink = SUNK * move(m, .13, .21), lift = LIP * move(m, .06, .15) + (PROUD - LIP) * move(m, .64, .84), drop = DROP * move(m, .64, .84);
  const at = (x: number, y: number): Move => ({ x, y, z: lift, sink, fold: 0 });
  return { bodies: {
    topLeft: at(-left, up), top: at(0, up), topRight: at(right, up), left: at(-left, drop), bottomLeft: at(-left, -down), bottom: at(0, -down), bottomRight: at(right, -down), right: at(right, drop),
    // Down first, then along: under the block, and out with it.
    arm: { x: right + .585 * move(m, .2, .34) - .1 * move(m, .68, .84), y: drop, z: lift - .235 * move(m, .1, .2), sink, fold: 0 },
  } };
};
const folding = (m: number): Pick<Frame, 'bodies'> => {
  const still = (fold: number): Move => ({ x: 0, y: 0, z: 0, sink: 0, fold });
  const turn = (a: number) => Math.PI / 2 * move(m, a, a + .3);
  return { bodies: { top: still(turn(.2)), left: still(turn(.23)), bottom: still(turn(.26)), right: still(turn(.32)), topLeft: still(turn(.3)), topRight: still(turn(.33)), bottomLeft: still(turn(.34)), bottomRight: still(turn(.37)), arm: { x: .585 * move(m, .16, .3), y: 0, z: -.2 * move(m, .08, .17), sink: 0, fold: turn(.32) } } };
};
const nested = (m: number): Pick<Frame, 'bodies'> => {
  const bodies = Object.fromEntries(NAMES.map((n) => [n, { x: 0, y: 0, z: 0, sink: 0, fold: 0 }])) as Record<Body, Move>;
  bodies.arm = { x: .585 * move(m, .18, .34), y: 0, z: -.36 * move(m, .08, .19), sink: 0, fold: 0 };
  return { bodies };
};

export function frameAt(m: number, concept: Concept = 'chassis'): Frame {
  const { bodies } = { chassis, nested, folding }[concept](m), wide = concept === 'chassis';
  const forward = wide ? move(m, .405, .585) : move(m, .52, .74);
  const display = UNDER + (PARKED - UNDER) * move(m, .05, .19) * (1 - forward) - UNDER * forward;
  return {
    bodies, slats: concept === 'nested' ? [[.193 * move(m, .4, .6), -.115 * move(m, .33, .42)], [.193 * move(m, .2, .38) + .193 * move(m, .4, .6), -.115 * move(m, .1, .2) - .115 * move(m, .33, .42)]] : [[0, 0], [0, 0]],
    display, forks: wide ? .54 * move(m, .45, .555) : 0, rods: (display - GLASS_BACK - BEHIND) * move(m, .27, .45) * (1 - move(m, .585, .65)), join: move(m, .05, .17), tuck: move(m, .17, .32),
    spine: (wide ? .71 : .575) * move(m, .32, .47), reach: wide ? .4 * move(m, .3, .45) * (1 - settle(m, ...SHUT.top)) : 0,
    lips: { left: [(SEATED.x - DISPLAY.chassis.w + .6) * settle(m, ...SHUT.left), 0], top: [0, (DISPLAY.chassis.h - .72 - SEATED.up) * settle(m, ...SHUT.top)], bottom: [0, (.72 + SEATED.down - DISPLAY.chassis.h) * settle(m, ...SHUT.bottom)] }, proud: PROUD * move(m, .64, .84),
    bolts: { away: 2.2 * (1 - move(m, .4, .66)), out: .62 * (1 - move(m, .845, .905)) },
    charge: .25 * move(m, .02, .12) + .2 * move(m, .2, .4) + .55 * move(m, .84, .92) - .7 * move(m, .94, 1), seam: move(m, .01, .08) * (1 - move(m, .28, .45)),
    dark: move(m, 0, .13) * (1 - move(m, .9, .935)), power: move(m, .9, 1),
    camera: { turn: 1 - move(m, .3, .7), rise: 1 - move(m, .36, .7), away: wide ? move(m, .17, .46) * (1 - settle(m, .5, .77)) : 0, push: move(m, 0, .09) * (1 - move(m, .18, .4)) },
  };
}
