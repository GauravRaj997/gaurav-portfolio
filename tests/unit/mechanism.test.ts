import { describe, expect, it } from 'vitest';
import type { Point } from '~/object/engrave';
import { ARM, armAt, BEZEL, BODIES, type Body, BRACKET, CAP, CORNERS, deep, DISPLAY, displayOutline, type Frame, frameAt, GAP, GLASS_BACK, HEELS, HOLLOW, JOINT, JOINTS, NAMES, outlineOf, PINS, ridges, RIM, runIn, SCREW, type Shape, SHOE, shoeAt, shortened, turned } from '~/object/mechanism';
import { BOLTS, G } from '~/object/outline';

const inside = ([x, y]: Point, o: readonly Point[]) => { let yes = false; o.forEach((a, i) => { const b = o[(i + 1) % o.length] ?? a; if (a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) yes = !yes; }); return yes; };
const area = (o: readonly Point[]) => o.reduce((t, a, i) => { const b = o[(i + 1) % o.length] ?? a; return t + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
type Box = readonly [number, number, number, number];
const box = ([x0, y0, x1, y1]: Box): Point[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const round = ([x, y]: Point, r: number): Point[] => Array.from({ length: 12 }, (_, i) => [x + r * Math.cos(i * Math.PI / 6), y + r * Math.sin(i * Math.PI / 6)]);
const edges = (o: readonly Point[]): Box => [Math.min(...o.map((p) => p[0])), Math.min(...o.map((p) => p[1])), Math.max(...o.map((p) => p[0])), Math.max(...o.map((p) => p[1]))];
/** Points well inside an outline: touching is allowed, sharing room is not. */
const filling = (o: readonly Point[], step = .031, gap = .006): Point[] => { const [x0, y0, x1, y1] = edges(o), out: Point[] = []; for (let x = x0 + gap * 1.2; x < x1; x += step) for (let y = y0 + gap * 1.2; y < y1; y += step) if ([[0, 0], [gap, 0], [-gap, 0], [0, gap], [0, -gap]].every(([a = 0, b = 0]) => inside([x + a, y + b], o))) out.push([x, y]); return out; };
const bolted = (n: Body) => BOLTS[CORNERS.findIndex((c) => c === n)];

/** `of`: rigid parts of one body, or parts made to run inside each other, are not compared. */
interface Solid { name: string; of: string; o: Point[]; fill: Point[]; edge: Box; back: number; front: number; hole?: { c: Point; r: number }; at(f: Frame): readonly [x: number, y: number, z: number, turn?: number] }
const solid = (name: string, of: string, o: Point[], front: number, back: number, at: Solid['at'], c?: Point, r = 0): Solid => { const edge = edges(o), thin = Math.min(edge[2] - edge[0], edge[3] - edge[1]); return { name, of, o, fill: filling(o, Math.min(.031, thin / 2.6), Math.min(.006, thin / 5)).filter(([x, y]) => !c || Math.hypot(x - c[0], y - c[1]) > r + .004), edge, back, front, ...(c ? { hole: { c, r } } : {}), at }; };
const whole = (n: Body) => (f: Frame) => { const b = f.bodies[n]; return [b.x, b.y, b.z] as const; }, core = (n: Body) => (f: Frame) => { const b = f.bodies[n]; return [b.x, b.y, b.z - b.sink] as const; };

function machine(shape: Shape): Solid[] {
  const parts: Solid[] = NAMES.flatMap((n) => {
    const { outer } = BODIES[n], band = (run: readonly Point[]) => [...run, ...runIn(run, RIM.wide).reverse()], list = [solid(`${n} panel`, n, outlineOf(n, .092), -.004, -.104, core(n), bolted(n), .105)], hollow = HOLLOW[n];
    if (outer.length) list.push(solid(`${n} rim`, n, band(outer), 0, -RIM.thick, whole(n)));
    if (outer.length && hollow) list.push(solid(`${n} lower rim`, n, band(shortened(outer, ...hollow)), -RIM.thick, -RIM.deep, whole(n)));
    for (const [i, o] of ridges(n).entries()) {
      if (i === 0 && (n === 'left' || n === 'top' || n === 'bottom')) list.push(solid(`${n} lip`, `${n} lip`, o, 0, -CAP, (f) => { const [x, y, z] = whole(n)(f), [u, v] = f.lips[n]; return [x + u, y + v, z]; }), solid(`${n} foot`, n, o, -CAP, -.17, core(n)));
      else list.push(solid(`${n} inner rim`, n, o, 0, -deep(n), core(n)));
    }
    if (n === 'left') list.push(solid(`${n} back`, n, outlineOf(n, .092), -.142, -.17, core(n)));
    if (n === 'arm') list.push(solid(`${n} back`, n, outlineOf(n, .092), -.112, -.14, core(n)));
    return list;
  });
  JOINTS.forEach(({ on, between, rises, low, bed, sleeve }, i) => {
    const down = low ? JOINT.low : 0, off = (f: Frame) => [f.bodies[on].x, (f.bodies[on].y + f.bodies[between ?? on].y) / 2 + (rises ? f.rise : 0)] as const, own = between ? `joint ${String(i)}` : on;
    parts.push(solid(`bed ${String(i)} of ${on}`, own, box(bed), JOINT.bar[0] + down, JOINT.bed[1] + down, (f) => [...off(f), f.bodies[on].z - f.bodies[on].sink]), solid(`sleeve ${String(i)} of ${on}`, own, box(sleeve), JOINT.sleeve[0], JOINT.sleeve[1], (f) => [...off(f), f.bodies[on].z]));
  });
  parts.push(solid('bracket', 'bottomRight', [...BRACKET.shape], BRACKET.front, BRACKET.back, core('bottomRight')), solid('fourth lip', 'fourth', box([1.112, .203, 1.2, .617]), 0, -.09, (f) => [f.fourth[0], 0, f.fourth[1]]));
  parts.push(solid('display', 'glass', displayOutline(DISPLAY[shape], BEZEL.wide), BEZEL.proud, -GLASS_BACK, (f) => [0, 0, f.display]));
  CORNERS.forEach((n, i) => { parts.push(solid(`shoe ${n}`, 'glass', shoeAt(i, DISPLAY[shape]).o, SHOE.front, -GLASS_BACK, (f) => [0, 0, f.display])); });
  CORNERS.forEach((n, i) => {
    const heel = HEELS[i] ?? [0, 0], pin = PINS[i] ?? [0, 0], c = bolted(n) ?? [0, 0];
    parts.push(solid(`heel ${n}`, n, round(heel, .02), -.1, ARM.front - ARM.thick, core(n)), solid(`guide ${n}`, 'glass', round(pin, .012), 0, -.35, (f) => [0, 0, f.display]), solid(`screw ${n}`, n, round(c, SCREW.head), -.012, SCREW.end, (f) => { const [x, y, z] = core(n)(f); return [x, y, z + (f.screws[i] ?? 0) * SCREW.travel]; }));
    for (const k of [0, 1, 2] as const) for (const o of k === 2 ? [box([0, -ARM.s[2][1], ARM.long, ARM.s[2][1]])] : [1, -1].map((side) => box([0, Math.min(side * ARM.s[k][0], side * ARM.s[k][1]), ARM.long, Math.max(side * ARM.s[k][0], side * ARM.s[k][1])]))) parts.push(solid(`arm ${n} ${String(k)}`, k ? `arm ${n} ${String(k)}` : n, o, ARM.front, ARM.front - ARM.thick, (f) => { const a = armAt(i, f), t = a.from[k], b = f.bodies[n]; return [a.at[0] + Math.cos(a.angle) * t, a.at[1] + Math.sin(a.angle) * t, b.z - b.sink, a.angle]; }, k === 2 ? [ARM.long - .03, 0] : undefined, .0135));
  });
  return parts;
}
/** A point of one part, in the coordinates of another. */
const seenBy = ([x, y]: Point, [ax, ay, , a = 0]: ReturnType<Solid['at']>, [bx, by, , b = 0]: ReturnType<Solid['at']>): Point => { const c = Math.cos(a), s = Math.sin(a), px = x * c - y * s + ax - bx, py = x * s + y * c + ay - by, d = Math.cos(b), e = Math.sin(b); return [px * d + py * e, py * d - px * e]; };
const reachOf = (p: Solid, [x, y, , t = 0]: ReturnType<Solid['at']>) => (t ? edges(p.o.map((q) => seenBy(q, [x, y, 0, t], [0, 0, 0]))) : [p.edge[0] + x, p.edge[1] + y, p.edge[2] + x, p.edge[3] + y] as const);
/** The guide posts go through a hole in the copper and through the arms' own eyelets: nothing else. */
function clashes(parts: Solid[], f: Frame, m: number): string[] {
  const found: string[] = [], placed = parts.map((p) => { const at = p.at(f); return { p, at, r: reachOf(p, at) }; });
  for (const { p, at, r } of placed) for (const { p: q, at: qt, r: s } of placed) {
    if (p === q || p.of === q.of || Math.min(at[2] + p.front, qt[2] + q.front) - Math.max(at[2] + p.back, qt[2] + q.back) < .0015) continue;
    if (r[0] > s[2] || r[2] < s[0] || r[1] > s[3] || r[3] < s[1]) continue;
    const n = p.fill.filter((a) => { const v = seenBy(a, at, qt); return inside(v, q.o) && !(q.hole && Math.hypot(v[0] - q.hole.c[0], v[1] - q.hole.c[1]) < q.hole.r); }).length; if (n > 0) found.push(`${m.toFixed(3)} ${p.name} in ${q.name} (${String(n)})`);
  }
  return found;
}

describe('the letter', () => {
  it('is cut without waste: the nine bodies are the whole of it', () => {
    expect(NAMES.reduce((t, n) => t + area(outlineOf(n)), 0)).toBeCloseTo(area(G), 2);
    for (const n of NAMES) expect(area(outlineOf(n)), n).toBeGreaterThan(0);
  });
});
describe.each(['wide', 'tall'] as const)('the letter that becomes a frame, %s', (shape) => {
  const parts = machine(shape), at = (m: number) => frameAt(m, shape), d = DISPLAY[shape];
  it('is the letter at rest: nothing is moved or sunk', () => {
    const f = at(0); for (const n of NAMES) for (const v of Object.values(f.bodies[n])) expect(Math.abs(Number(v)), n).toBeLessThan(1e-9);
    expect(f.rise).toBe(0); expect(f.power).toBe(0); expect(f.screws).toEqual([1, 1, 1, 1]);
  });
  it('passes no part through another, all the way', () => {
    const all = Array.from({ length: 101 }, (_, i) => clashes(parts, at(i / 100), i / 100)).flat(), kinds = [...new Set(all.map((c) => c.slice(6).replace(/ \(\d+\)/, '')))];
    expect(kinds.map((k) => { const those = all.filter((a) => a.includes(` ${k} (`)); return `${those[0] ?? ''} to ${those.at(-1)?.slice(0, 5) ?? ''}`; })).toEqual([]);
  });
  it('is held all the way: every arm is whole, reaches its pin, and starts in its own corner', () => {
    for (let m = 0; m <= 1; m += .005) { const f = at(m); CORNERS.forEach((_, i) => { const { at: p, angle, from: [, b, c], reach } = armAt(i, f), pin = PINS[i] ?? [0, 0]; for (const step of [b, c - b]) { expect(ARM.long - step, `${String(i)} ${m.toFixed(3)}`).toBeGreaterThan(.07); expect(step).toBeGreaterThanOrEqual(0); } expect(Math.hypot(p[0] + Math.cos(angle) * reach - pin[0], p[1] + Math.sin(angle) * reach - pin[1])).toBeLessThan(1e-9); expect(c + ARM.long).toBeGreaterThan(reach); }); }
  });
  it('keeps the guide posts in the arms: they never come out of the eyelets', () => { for (let m = 0; m <= 1; m += .01) { const f = at(m); for (const n of CORNERS) { const z = f.bodies[n].z - f.bodies[n].sink + ARM.front; expect(f.display - GLASS_BACK).toBeGreaterThanOrEqual(z - .003); expect(f.display - .35).toBeLessThan(z - ARM.thick); } } });
  it('keeps every screw in its hole, and turns it by its own thread', () => {
    let last = at(0).screws; for (let m = 0; m <= 1; m += .005) { const { screws } = at(m); screws.forEach((out, i) => { expect(out).toBeGreaterThanOrEqual(0); expect(out).toBeLessThanOrEqual(1); expect(SCREW.end + out * SCREW.travel).toBeLessThan(-.02); expect(out).toBeLessThanOrEqual((last[i] ?? 1) + 1e-9); }); last = screws; }
    expect(turned(1) / (2 * Math.PI) * SCREW.pitch).toBeCloseTo(SCREW.travel, 9);
  });
  it('closes round the bezel, with the screws beside it', () => {
    const f = at(1), x = d.w + BEZEL.wide, y = d.h + BEZEL.wide; expect(f.display).toBeCloseTo(0, 6); expect(f.screws).toEqual([0, 0, 0, 0]);
    expect(f.bodies.left.x + f.lips.left[0] - .6).toBeCloseTo(-x, 6); expect(f.bodies.top.y + f.lips.top[1] + .72).toBeCloseTo(y, 6); expect(f.bodies.bottom.y + f.lips.bottom[1] - .72).toBeCloseTo(-y, 6); expect(1.112 + f.fourth[0]).toBeCloseTo(x, 6);
    CORNERS.forEach((n, i) => { const [bx, by] = BOLTS[i] ?? [0, 0], px = Math.abs(bx + f.bodies[n].x), py = Math.abs(by + f.bodies[n].y); expect((px + py - (d.w + d.h - d.cut)) / Math.SQRT2 - BEZEL.wide, n).toBeGreaterThan(SCREW.head - .012); });
  });
  it('leaves no hole in its outline: every seam has a sleeve under both its edges', () => {
    const f = at(1), y = (n: Body) => f.bodies[n].y, x = (n: Body) => f.bodies[n].x, J = JOINTS.map((j) => ({ s: j.sleeve, dx: f.bodies[j.on].x, dy: (y(j.on) + y(j.between ?? j.on)) / 2 + (j.rises ? f.rise : 0) }));
    const covers = (i: number, k: 0 | 1, a: number, b: number) => { const j = J[i]; if (!j) throw new Error('No joint'); const off = k ? j.dy : j.dx; expect(j.s[k] + off, `joint ${String(i)}`).toBeLessThan(a - .003); expect(j.s[(k + 2) as 2 | 3] + off, `joint ${String(i)}`).toBeGreaterThan(b - .0021); /* 7 only touches the corner above it */ };
    covers(0, 0, -.69 + x('topLeft'), -.69); covers(1, 0, .725, .725 + x('topRight')); covers(2, 0, -.69 + x('bottomLeft'), -.69); covers(3, 0, .69, .69 + x('bottomRight'));
    covers(4, 1, .515 + y('left'), .515 + y('topLeft')); covers(5, 1, -.515 + y('bottomLeft'), -.515 + y('left')); covers(6, 1, -.66 + y('bottomRight'), -.66 + y('right')); covers(7, 1, .2 + y('right'), .62 + y('topRight'));
  });
  it('keeps its bodies joined: along top and bottom every bed reaches under both, however far they part', () => {
    for (let m = 0; m <= 1; m += .005) { const f = at(m), edge = (i: number, k: 0 | 2) => { const j = JOINTS[i]; return (j?.bed[k] ?? NaN) + f.bodies[j?.on ?? 'top'].x; }; expect(edge(0, 2), m.toFixed(3)).toBeGreaterThan(-.69); expect(edge(1, 0), m.toFixed(3)).toBeLessThan(.725); expect(edge(2, 2), m.toFixed(3)).toBeGreaterThan(-.69); expect(edge(3, 0), m.toFixed(3)).toBeLessThan(.69); }
  });
  it('seats in order: rails, corners, screws, current, picture', () => {
    const when = (v: (f: Frame) => number, to: number) => { for (let m = 0; m <= 1; m += .001) if (Math.abs(v(at(m)) - to) < 1e-3 && m > .5) return m; return 9; }, end = at(1);
    const rails = when((f) => f.bodies.left.x, end.bodies.left.x), corners = when((f) => f.bodies.topLeft.x, end.bodies.topLeft.x), screws = when((f) => Math.max(...f.screws), 0); expect(rails).toBeLessThan(corners); expect(corners).toBeLessThan(screws);
    expect(at(.705).bodies.left.x).toBeLessThan(end.bodies.left.x - GAP * .9); expect(at(screws - .02).power).toBeLessThan(.02);
  });
  it('never jumps: from one frame to the next no part goes further than a hand would carry it', () => {
    let last = at(0); for (let i = 1; i <= 252; i++) { const f = at(i / 252); for (const n of NAMES) for (const k of ['x', 'y', 'z', 'sink'] as const) expect(Math.abs(f.bodies[n][k] - last.bodies[n][k]), `${n} ${k} ${String(i)}`).toBeLessThan(.05); expect(Math.abs(f.display - last.display)).toBeLessThan(.05); last = f; }
  });
  it('is the same machine backwards: a moment depends on nothing but itself', () => { at(.9); const a = at(.37); at(.1); expect(at(.37)).toEqual(a); });
  it('keeps his name in sight, below the lip of the finished frame', () => { const f = at(1); expect(-.96 + f.bodies.bottom.y).toBeLessThan(-.808 + f.bodies.bottom.y + f.lips.bottom[1]); });
  it('only ever comes closer: the camera does not pull back once it has begun', () => { let last = 9; for (let m = 0; m <= 1; m += .005) { const { away } = at(m).camera; expect(away).toBeLessThanOrEqual(last + 1e-9); last = away; } });
});
