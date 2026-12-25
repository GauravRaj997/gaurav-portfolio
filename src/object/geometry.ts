import { BufferAttribute, type BufferGeometry, ExtrudeGeometry, Path, Shape, Vector2 } from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Point } from './engrave';

/** Counter-clockwise outline, 2.4 wide by 2.6 high. The flat mark in Header.astro is drawn from the same numbers. */
export const G: readonly Point[] = [
  [1.2, .62], [1.2, .96], [.86, 1.3], [-.86, 1.3], [-1.2, .96], [-1.2, -.96], [-.86, -1.3], [.86, -1.3], [1.2, -.96], [1.2, .2],
  [-.02, .2], [-.02, -.16], [.54, -.72], [-.44, -.72], [-.6, -.56], [-.6, .56], [-.44, .72], [.5, .72], [.6, .62],
];
/** The same block before the letter was cut out of it: the outline of a finished screen. */
export const BLOCK: readonly Point[] = [[1.2, .96], [.86, 1.3], [-.86, 1.3], [-1.2, .96], [-1.2, -.96], [-.86, -1.3], [.86, -1.3], [1.2, -.96]];
/** What was cut away. The letter and this piece together are the block again, and that is how the letter becomes a screen. */
export const CORE: readonly Point[] = [[1.2, .2], [1.2, .62], [.6, .62], [.5, .72], [-.44, .72], [-.6, .56], [-.6, -.56], [-.44, -.72], [.54, -.72], [-.02, -.16], [-.02, .2]];
export const BOLTS: readonly Point[] = [[-.83, .943], [-.817, -.938], [.838, -.947], [.846, .941]];

const unit = (x: number, y: number): Point => { const l = Math.hypot(x, y); return [x / l, y / l]; };

/** Moves every edge inwards by d and intersects the neighbours. */
export function inset(points: readonly Point[], d: number): Point[] {
  return points.map((p, i) => {
    const a = points[(i + points.length - 1) % points.length] ?? p, b = points[(i + 1) % points.length] ?? p;
    const u = unit(p[0] - a[0], p[1] - a[1]), v = unit(b[0] - p[0], b[1] - p[1]);
    const k = d / (1 + u[0] * v[0] + u[1] * v[1]); // mitre
    return [p[0] + k * (-u[1] - v[1]), p[1] + k * (u[0] + v[0])];
  });
}

const vectors = (pts: readonly Point[]) => pts.map(([x, y]) => new Vector2(x, y));
export const shapeOf = (pts: readonly Point[], holes: Path[] = []) => { const s = new Shape(vectors(pts)); s.holes.push(...holes); return s; };
/** The same outline, wound the other way: a hole. */
export const pathOf = (pts: readonly Point[]) => new Path(vectors(pts).reverse());
export const circle = (x: number, y: number, r: number, n = 28): Point[] => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * 2 * Math.PI), y + r * Math.sin(i / n * 2 * Math.PI)]);
export const hole = (x: number, y: number, r: number, n = 28) => pathOf(circle(x, y, r, n));

/** Slab with rounded machined edges; total thickness is t, and the outline stays where it was drawn. */
export function slab(shape: Shape, t: number, bevel: number, segments: number): BufferGeometry {
  const g = new ExtrudeGeometry(shape, { depth: t - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: segments, curveSegments: 10 });
  g.translate(0, 0, bevel);
  const out = toCreasedNormals(g, .42);
  // Large faces must stay optically flat: smoothing them into the bevel smears the reflections.
  const normal = out.getAttribute('normal'), [cap] = g.groups;
  if (cap && normal instanceof BufferAttribute) for (let i = cap.start; i < cap.start + cap.count; i++) normal.setXYZ(i, 0, 0, Math.sign(normal.getZ(i)));
  out.groups = g.groups; // 0 the flat faces, 1 everything round the edge
  return out;
}
