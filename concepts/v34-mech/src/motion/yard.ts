// How things move in GateGard's yard. Pure: the model draws what this says, the tests run it without a browser.
// One rule holds whatever a visitor does and however fast: nothing passes a gate that is not open, and no gate closes on what stands in it.
import { clamp, lerp } from './dom';

export const PIECES = ['person', 'dog', 'bicycle', 'backpack', 'truck'] as const;
export type Piece = (typeof PIECES)[number];
export const ZONES = ['walkway', 'lane', 'service'] as const;
export type Zone = (typeof ZONES)[number];
type Spot = readonly [x: number, z: number, turn: number];
type Ground = readonly [x: number, z: number];

/** The wall stands between these two depths. */
export const WALL = [-.62, -.32] as const;
const CLEAR = .62, BEYOND = (p: Piece) => (p === 'truck' ? -1.27 : -1), /** The model is seen from the left, so what has passed stands a little to the right, where the opening shows it. */ ASIDE = .27;
/** Where each piece waits until it is asked for. */
export const TRAY: Record<Piece, Spot> = { person: [-2.42, 1.86, .5], dog: [-1.62, 1.86, .1], bicycle: [-.62, 1.86, .1], backpack: [.3, 1.86, .35], truck: [1.94, 1.84, Math.PI] };
/** Which way it stands before the camera: a little side on, so that it can be recognised. Through the gate everything goes straight. */
const STANDS: Record<Piece, number> = { person: -.4, dog: 2.2, bicycle: 2.2, backpack: -.35, truck: 1.78 }, STRAIGHT = Math.PI / 2;
/** Where the camera looks. */
export const PLACE: Record<Zone, Ground> = { walkway: [-1.78, .5], lane: [-.02, .5], service: [1.86, .42] };

type Leg = { to: Spot; how: 'lift' | 'roll'; gate?: Zone; t: number; from?: readonly [x: number, y: number, z: number, turn: number] };
export interface Body { x: number; y: number; z: number; turn: number; legs: Leg[] }
export interface World { pieces: Record<Piece, Body>; /** 0 shut, 1 open. */ gates: Record<Zone, number> }

export const world = (): World => ({
  pieces: Object.fromEntries(PIECES.map((p) => { const [x, z, turn] = TRAY[p]; return [p, { x, y: 0, z, turn, legs: [] }]; })) as unknown as Record<Piece, Body>,
  gates: { walkway: 0, lane: 0, service: 0 },
});

const gateAt = (x: number): Zone => (x < -.9 ? 'walkway' : x < .95 ? 'lane' : 'service');
const inside = (b: Body) => b.z < CLEAR - .5 && b.y < .02;
/** Out by the way it came in, before it goes anywhere else. */
const out = (b: Body, p: Piece): Leg[] => { if (!inside(b)) return []; const g = gateAt(b.x), [x, z] = PLACE[g]; return [{ to: [x, z, STANDS[p]], how: 'roll', gate: g, t: 0 }]; };
const near = (b: Body, [x, z]: Ground | Spot) => Math.hypot(b.x - x, b.z - z) < .01 && b.y < .01;

/** Puts one piece before the camera and the others back. `pass`: it may go through. */
export function send(w: World, piece: Piece, zone: Zone, pass: boolean): void {
  for (const p of PIECES) {
    const b = w.pieces[p], through = pass && p === piece && inside(b) && gateAt(b.x) === zone, goal: Spot = p === piece ? [...PLACE[zone], STANDS[p]] : TRAY[p];
    b.legs = through ? [] : out(b, p);
    const last = b.legs.at(-1)?.to ?? null;
    if (!through && !(last ? last[0] === goal[0] && last[1] === goal[1] : near(b, goal))) b.legs.push({ to: goal, how: 'lift', t: 0 });
    if (p === piece && pass) { const x = PLACE[zone][0] + ASIDE, z = BEYOND(p); if (!near(b, [x, z])) b.legs.push({ to: [x, z, STRAIGHT], how: 'roll', gate: zone, t: 0 }); }
  }
}
/** Whether a piece has reached the place where the camera can judge it. */
export const placed = (w: World, piece: Piece, zone: Zone): boolean => { const b = w.pieces[piece]; return near(b, PLACE[zone]) || (inside(b) && gateAt(b.x) === zone) || (b.legs[0]?.how === 'roll' && b.legs.length === 1); };
/** Is anything still on its way? */
export const busy = (w: World): boolean => PIECES.some((p) => w.pieces[p].legs.length > 0) || ZONES.some((g) => w.gates[g] !== 0 && w.gates[g] !== 1) || ZONES.some((g) => w.gates[g] !== (needed(w, g) ? 1 : 0));

const needed = (w: World, g: Zone) => PIECES.some((p) => { const b = w.pieces[p]; return (inside(b) && gateAt(b.x) === g) || b.legs[0]?.gate === g; });
const SPEED = { gate: .62, lift: .62, roll: .85 } as const;
const ease = (t: number) => t * t * (3 - 2 * t);

export function step(w: World, dt: number): void {
  for (const g of ZONES) w.gates[g] = clamp(w.gates[g] + (needed(w, g) ? dt : -dt) / SPEED.gate);
  for (const p of PIECES) {
    const b = w.pieces[p], [leg] = b.legs;
    if (!leg || (leg.gate && w.gates[leg.gate] < 1)) continue;
    leg.from ??= [b.x, b.y, b.z, b.turn];
    leg.t = Math.min(1, leg.t + dt / SPEED[leg.how]);
    const k = ease(leg.t), [x, z, turn] = leg.to, [fx, fy, fz, ft] = leg.from;
    b.x = lerp(fx, x, k); b.z = lerp(fz, z, k); b.turn = lerp(ft, turn, k);
    b.y = lerp(fy, 0, k) + (leg.how === 'lift' ? Math.sin(Math.PI * leg.t) * .55 : 0);
    if (leg.t === 1) { b.y = 0; b.x = x; b.z = z; b.legs.shift(); }
  }
}
/** A hand takes a piece out of the yard and carries it, but only one that stands before the wall. */
export function carry(w: World, piece: Piece, x: number, z: number): boolean {
  const b = w.pieces[piece]; if (inside(b) || b.legs[0]?.how === 'roll') return false;
  b.legs = []; b.x = clamp(x, -2.6, 2.6); b.z = clamp(z, .15, 2); b.y = .16; return true;
}
/** The place nearest to a point of the ground, or none when it is still over the tray. */
export const zoneAt = (x: number, z: number): Zone | null => (z > 1.38 || Math.abs(x) > 2.75 ? null : ZONES.reduce((a, b) => (Math.abs(PLACE[b][0] - x) < Math.abs(PLACE[a][0] - x) ? b : a)));
/** The end of every movement at once: without motion, and in tests. */
export function settle(w: World): void { for (let i = 0; i < 400 && busy(w); i++) step(w, .05); }
/** How the model is looked at. On a phone it is nearer, and the view goes along to the place in question. */
export const VIEW = { wide: { az: -.5, el: .46, span: 5.02, y: .455, at: () => [.02, .16] as const }, tall: { az: -.44, el: .47, span: 4.35, y: .5, at: (z: Zone) => [{ walkway: -1.12, lane: .12, service: 1.16 }[z], .42] as const } };
