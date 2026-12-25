import { BufferAttribute, type BufferGeometry, ExtrudeGeometry, Path, Shape, Vector2 } from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Point } from './engrave';
export { BLOCK, BOLTS, CORE, G, inset } from './outline';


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
