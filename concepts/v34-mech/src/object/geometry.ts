import { BufferAttribute, type BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Path, Shape, Vector2 } from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Point } from './engrave';
import { BOLTS } from './outline';
export { BLOCK, BOLTS, CORE, G, inset } from './outline';


const vectors = (pts: readonly Point[]) => pts.map(([x, y]) => new Vector2(x, y));
export const shapeOf = (pts: readonly Point[], holes: Path[] = []) => { const s = new Shape(vectors(pts)); s.holes.push(...holes); return s; };
/** The same outline, wound the other way: a hole. */
export const pathOf = (pts: readonly Point[]) => new Path(vectors(pts).reverse());
export const circle = (x: number, y: number, r: number, n = 28): Point[] => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * 2 * Math.PI), y + r * Math.sin(i / n * 2 * Math.PI)]);
export const hole = (x: number, y: number, r: number, n = 28) => pathOf(circle(x, y, r, n));

const bored = (x: number, y: number) => BOLTS.some(([bx, by]) => Math.hypot(x - bx, y - by) < .115);
/** Slab with a cut edge; total thickness is t, and the outline stays where it was drawn. `trim` tells the shader which finish a triangle has: 0 the face, .25 the inside of a hole, .5 the side, 1 the cut edge. */
export function slab(shape: Shape, t: number, bevel: number, segments: number): BufferGeometry {
  const g = new ExtrudeGeometry(shape, { depth: t - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: segments, curveSegments: 10 });
  g.translate(0, 0, bevel);
  const out = toCreasedNormals(g, .42);
  // Large faces must stay optically flat: smoothing them into the bevel smears the reflections.
  const normal = out.getAttribute('normal'), [cap] = g.groups;
  if (cap && normal instanceof BufferAttribute) for (let i = cap.start; i < cap.start + cap.count; i++) normal.setXYZ(i, 0, 0, Math.sign(normal.getZ(i)));
  if (normal instanceof BufferAttribute) {
    const at = out.getAttribute('position'), trim = new Float32Array(normal.count);
    for (let i = 0; i < normal.count; i += 3) { const z = Math.abs(normal.getZ(i) + normal.getZ(i + 1) + normal.getZ(i + 2)) / 3; trim.fill(z > .995 ? 0 : z < .02 ? (bored(at.getX(i), at.getY(i)) ? .25 : .5) : 1, i, i + 3); }
    out.setAttribute('trim', new Float32BufferAttribute(trim, 1));
  }
  out.groups = g.groups; // 0 the flat faces, 1 everything round the edge
  return out;
}
