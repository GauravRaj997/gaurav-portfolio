import { describe, expect, it } from 'vitest';
import type { Point } from '~/object/engrave';
import { BEHIND, BODIES, type Body, BRACKET, CAP, DISPLAY, displayOutline, FORK, FORKS, type Frame, frameAt, GLASS_BACK, NAMES, outlineOf, REACH, ridges, runIn, SLIDES, SPINE } from '~/object/mechanism';
import { BOLTS, G } from '~/object/outline';

const inside = ([x, y]: Point, o: readonly Point[]) => { let yes = false; o.forEach((a, i) => { const b = o[(i + 1) % o.length] ?? a; if (a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) yes = !yes; }); return yes; };
const area = (o: readonly Point[]) => o.reduce((t, a, i) => { const b = o[(i + 1) % o.length] ?? a; return t + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
const box = ([x0, y0, x1, y1]: readonly [number, number, number, number]): Point[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** Points well inside an outline: touching is allowed, sharing room is not. */
const filling = (o: readonly Point[], gap = .006): Point[] => { const out: Point[] = []; for (let x = -1.3; x < 1.3; x += .031) for (let y = -1.4; y < 1.4; y += .031) if ([[0, 0], [gap, 0], [-gap, 0], [0, gap], [0, -gap]].every(([a = 0, b = 0]) => inside([x + a, y + b], o))) out.push([x, y]); return out; };

interface Solid { name: string; of: string; o: Point[]; fill: Point[]; edge: readonly [number, number, number, number]; back: number; front: number; at(f: Frame): readonly [number, number, number] }
const solid = (name: string, of: string, o: Point[], back: number, front: number, at: Solid['at']): Solid => ({ name, of, o, fill: filling(o), edge: [Math.min(...o.map((p) => p[0])), Math.min(...o.map((p) => p[1])), Math.max(...o.map((p) => p[0])), Math.max(...o.map((p) => p[1]))], back, front, at });
const whole = (n: Body) => (f: Frame) => { const b = f.bodies[n]; return [b.x, b.y, b.z] as const; }, core = (n: Body) => (f: Frame) => { const b = f.bodies[n]; return [b.x, b.y, b.z - b.sink] as const; };
const parts: Solid[] = NAMES.flatMap((n) => {
  const { outer } = BODIES[n], list = [solid(`${n} panel`, n, outlineOf(n, .092), -.104, -.004, core(n))];
  if (outer.length) list.push(solid(`${n} rim`, n, [...outer, ...runIn(outer, .088).reverse()], -.17, 0, whole(n)));
  for (const [i, o] of ridges(n).entries()) {
    if (i === 0 && (n === 'left' || n === 'top' || n === 'bottom')) { list.push(solid(`${n} lip`, `${n} lip`, o, -CAP, 0, (f) => { const [x, y, z] = whole(n)(f), [u, v] = f.lips[n]; return [x + u, y + v, z]; }), solid(`${n} foot`, n, o, -.17, -CAP, core(n))); }
    else list.push(solid(`${n} inner rim`, n, o, FORKS.some((f) => f.on === n) ? FORK.back : -.17, 0, core(n)));
  }
  if (n === 'left' || n === 'arm') list.push(solid(`${n} back`, n, outlineOf(n, .092), -.17, -.142, core(n)));
  return list;
});
for (const { on, between, box: b } of SLIDES) parts.push(solid(`slide of ${on}`, on, box(b), -.138, -.108, (f) => { const [x, y, z] = core(on)(f); return [x, between ? (y + f.bodies[between].y) / 2 : y, z]; }));
parts.push(solid('spine', 'right', box(SPINE), -.1725, -.1425, (f) => { const [x, y, z] = core('right')(f); return [x, y + f.spine, z]; }));
for (const { on, u, shape } of FORKS) parts.push(solid(`fork of ${on}`, on, shape, FORK.back - FORK.thick, FORK.back, (f) => { const [x, y, z] = core(on)(f); return [x + u[0] * f.forks, y + u[1] * f.forks, z]; }));
parts.push(solid('bracket', 'bottomRight', [...BRACKET], -.138, -.108, core('bottomRight')));
parts.push(solid('reach', 'topRight', [...REACH], -.138, -.108, (f) => { const [x, y, z] = core('topRight')(f); return [x, y - f.reach, z]; }));
parts.push(solid('connector', 'connector', box([1.112, .203, 1.2, .617]), -.119, .001, (f) => [0, 0, f.join * (f.display + .006) + f.proud]));
const { w } = DISPLAY.chassis, right = displayOutline(DISPLAY.chassis);
parts.push(solid('glass under the plate', 'glass', [[w, .62], ...right, [w, .2], [-.02, .2], [-.02, -.16], [.54, -.72], [-.44, -.72], [-.6, -.56], [-.6, .56], [-.44, .72], [.5, .72], [.6, .62]], -GLASS_BACK, 0, (f) => [0, 0, f.display]));

const clashes = (m: number) => {
  const f = frameAt(m), found: string[] = [], placed = parts.map((p) => ({ p, at: p.at(f) }));
  for (const { p, at: [x, y, z] } of placed) for (const { p: q, at: [u, v, t] } of placed) {
    if (p === q || p.of === q.of || Math.min(z + p.front, t + q.front) - Math.max(z + p.back, t + q.back) < .0015) continue;
    if (x + p.edge[0] > u + q.edge[2] || x + p.edge[2] < u + q.edge[0] || y + p.edge[1] > v + q.edge[3] || y + p.edge[3] < v + q.edge[1]) continue;
    const n = p.fill.filter(([a, b]) => inside([a + x - u, b + y - v], q.o)).length; if (n > 0) found.push(`${m.toFixed(3)} ${p.name} in ${q.name} (${String(n)})`);
  }
  return found;
};

describe('the letter that becomes a frame', () => {
  it('is cut without waste: the nine bodies are the whole letter', () => {
    expect(NAMES.reduce((t, n) => t + area(outlineOf(n)), 0)).toBeCloseTo(area(G), 2);
    for (const n of NAMES) expect(area(outlineOf(n)), n).toBeGreaterThan(0);
  });
  it('is the letter at rest: nothing is moved, sunk or turned', () => {
    const f = frameAt(0); for (const n of NAMES) for (const v of Object.values(f.bodies[n])) expect(Math.abs(v), n).toBeLessThan(1e-9);
    expect(f.camera).toMatchObject({ away: 0, push: 0 }); expect(f.power).toBe(0);
  });
  it('passes no part through another, all the way', () => {
    const all = Array.from({ length: 101 }, (_, i) => clashes(i / 100)).flat(); expect([...new Set(all.map((c) => c.slice(6)))].map((c) => all.find((a) => a.endsWith(c)))).toEqual([]);
  });
  it('closes round the whole display, and leaves the bolts beside it', () => {
    const f = frameAt(1), { w: x, h: y, cut } = DISPLAY.chassis;
    expect(f.bodies.left.x - 1.2 + .092).toBeLessThan(-x); expect(f.bodies.top.y + 1.3 - .092).toBeGreaterThan(y); expect(f.display).toBeCloseTo(0, 6);
    expect(f.bodies.left.x + f.lips.left[0] - .6).toBeCloseTo(-x, 6); expect(f.bodies.top.y + f.lips.top[1] + .72).toBeCloseTo(y, 6); expect(f.bodies.bottom.y + f.lips.bottom[1] - .72).toBeCloseTo(-y, 6); expect(f.bodies.left.z - GLASS_BACK).toBeGreaterThan(0);
    (['topLeft', 'bottomLeft', 'bottomRight', 'topRight'] as const).forEach((n, i) => { const [bx, by] = BOLTS[i] ?? [0, 0], px = Math.abs(bx + f.bodies[n].x), py = Math.abs(by + f.bodies[n].y); expect((px + py - (x + y - cut)) / Math.SQRT2, n).toBeGreaterThan(.075); });
  });
  it('carries the display on rods until the frame has it, and never through the bolts', () => {
    for (let m = 0; m <= 1; m += .01) { const f = frameAt(m); if (f.display > -.45 && m > .45 && m < .58) expect(f.display - GLASS_BACK - f.rods).toBeCloseTo(BEHIND, 3); if (m <= .2 || m >= .66) expect(f.rods).toBeLessThan(.001); }
  });
  it('hands the display from the rods to the forks, never letting go', () => {
    for (let m = .45; m <= .86; m += .005) { const f = frameAt(m), held = FORKS.map(({ on, u, shape }) => { const b = f.bodies[on], tip = shape[1] ?? [0, 0], x = Math.abs(tip[0] + b.x + u[0] * f.forks), y = Math.abs(tip[1] + b.y + u[1] * f.forks); return x < 1.12 && y < 1.22 && x + y < 1.92; }).every(Boolean); if (f.rods < f.display - GLASS_BACK - BEHIND - .01) expect(held, m.toFixed(3)).toBe(true); }
  });
  it('never jumps: from one frame to the next no part goes further than a hand would carry it', () => {
    let last = frameAt(0); for (let i = 1; i <= 324; i++) { const f = frameAt(i / 324); for (const n of NAMES) for (const k of ['x', 'y', 'z', 'sink'] as const) expect(Math.abs(f.bodies[n][k] - last.bodies[n][k]), `${n} ${k} ${String(i)}`).toBeLessThan(.05); expect(Math.abs(f.display - last.display)).toBeLessThan(.05); last = f; }
  });
  it('is the same machine backwards: a moment depends on nothing but itself', () => { frameAt(.9); const a = frameAt(.37); frameAt(.1); expect(frameAt(.37)).toEqual(a); });
  it('keeps his name in sight: it stands below the lip of the finished frame', () => { const f = frameAt(1); expect(-.945 + f.bodies.bottom.y).toBeLessThan(-.808 + f.bodies.bottom.y + f.lips.bottom[1]); });
  it('shows the page only when the frame is shut and screwed', () => {
    for (let m = 0; m <= 1; m += .01) { const f = frameAt(m); if (f.power > .02) { expect(f.bolts.out).toBeLessThan(.02); expect(Math.abs(f.bodies.topRight.x - .18)).toBeLessThan(.002); } }
  });
});
