// Lays a flat element over four points on the screen, so that HTML can sit on a surface in the 3D scene.
type P = readonly [x: number, y: number];
export type Quad = readonly [topLeft: P, topRight: P, bottomRight: P, bottomLeft: P];

/** The CSS matrix3d that takes a w by h box, turning about its own top left corner, onto the quad. Null when the quad is seen edge-on. */
export function matrixFor(w: number, h: number, [a, b, c, d]: Quad): string | null {
  // Heckbert's square-to-quad mapping, then scaled from a unit square to w by h.
  const dx1 = b[0] - c[0], dy1 = b[1] - c[1], dx2 = d[0] - c[0], dy2 = d[1] - c[1], sx = a[0] - b[0] + c[0] - d[0], sy = a[1] - b[1] + c[1] - d[1];
  const den = dx1 * dy2 - dx2 * dy1;
  if (Math.abs(den) < 1e-6) return null;
  const g = (sx * dy2 - dx2 * sy) / den, i = (dx1 * sy - sx * dy1) / den;
  const m = [
    (b[0] - a[0] + g * b[0]) / w, (b[1] - a[1] + g * b[1]) / w, 0, g / w,
    (d[0] - a[0] + i * d[0]) / h, (d[1] - a[1] + i * d[1]) / h, 0, i / h,
    0, 0, 1, 0, a[0], a[1], 0, 1,
  ];
  return `matrix3d(${m.map((n) => +n.toFixed(8)).join()})`;
}

/** Twice the signed area. Positive while the front of the surface faces the viewer. */
export const facing = ([a, b, c, d]: Quad): number => (c[0] - a[0]) * (d[1] - b[1]) - (c[1] - a[1]) * (d[0] - b[0]);
