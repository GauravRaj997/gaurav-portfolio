// What is cut into the four plates: drawings of Gaurav's own work, not decoration. One set of coordinates (the letter is
// 2.4 wide, 2.6 high) gives the engraving, the holes that line up from plate to plate, and the channels the light runs along.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RGBAFormat } from 'three';

export type Point = readonly [x: number, y: number];
export type Path = readonly Point[];
type Rect = readonly [x: number, y: number, w: number, h: number];
export interface Board { c: CanvasRenderingContext2D; weight: number }
export interface Plate { draw(b: Board): void; light: readonly Path[] }

/** Holes shared by two plates: where the light leaves one and lands on the next. `back` goes through all four. */
export const PORT = { save: [.9, -.47], checked: [1.04, .762], saved: [.98, -.55], back: [.57, 1.01] } as const satisfies Record<string, Point>;
/** The four rows of the table on the interface plate. */
export const ROWS = [.42, .14, -.14, -.42] as const;
const FINE = .012, LINE = .017, WIDE = .03;

/* Copper: ten place values, 1 to 15 points, hang from one rail like the keys of an instrument; their length is their value.
   The rail runs round the letter as a single deep cut and drops into the four teams' sums. */
const VALUES = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15];
const DEEP = .058;
const RAIL: Path = [[.69, -.8], [-.55, -.8], [-.9, -.45], [-.9, .65], [-.4, 1.15], [.39, 1.15]];
const SUMS = [-.3, -.07, .16, .39];

/** Depth 0 is the untouched face, 1 the bottom of the deepest cut. Drawn as a height map, so white is the face. */
const tone = (depth: number) => { const v = Math.round(255 * (1 - depth)); return `rgb(${v},${v},${v})`; };
export const box = (x: number, y: number, w: number, h: number): Path => [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2], [x - w / 2, y - h / 2]];
export const rect = ({ c }: Board, [x, y, w, h]: Rect, depth: number) => { c.fillStyle = tone(depth); c.fillRect(x - w / 2, y - h / 2, w, h); };
const trace = (c: CanvasRenderingContext2D, pts: Path) => { c.beginPath(); pts.forEach(([x, y], i) => { if (i) c.lineTo(x, y); else c.moveTo(x, y); }); };
export const line = ({ c, weight }: Board, pts: Path, w = LINE, depth = 1) => {
  c.strokeStyle = tone(depth); c.lineWidth = w * weight; trace(c, pts);
  if (String(pts[0]) === String(pts.at(-1))) c.closePath();
  c.stroke();
};
export const disc = ({ c }: Board, [x, y]: Point, r: number, depth = 1) => { c.fillStyle = tone(depth); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const port = (b: Board, p: Point) => { disc(b, p, .056, 1); disc(b, p, .04, 0); disc(b, p, .026, 1); };
/** A block of records: outline, a header, and its lines. */
const block = (b: Board, [x, y, w, h]: Rect, lines: number, bold = false) => {
  line(b, box(x, y, w, h), bold ? WIDE : LINE);
  rect(b, [x, y + h / 2 - .045, w, .07], .8);
  for (let i = 0; i < lines; i++) { const ly = y + h / 2 - .125 - i * .062; line(b, [[x - w / 2 + .045, ly], [x + w / 2 - .05 - (i % 2) * .07, ly]], FINE, .7); }
};
/** "Many" end of a link, at p, opening towards the block in direction (dx, dy). */
const many = (b: Board, [x, y]: Point, dx: number, dy: number) => { for (const s of [-1, 1]) line(b, [[x - dx * .055, y - dy * .055], [x + dy * s * .034, y + dx * s * .034]], FINE); };

/** A machinist's alphabet: single strokes on a grid 4 wide and 6 high. Only the letters of his name. */
const GLYPHS: Record<string, readonly Path[]> = {
  G: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1], [4, 3], [2.2, 3]]], A: [[[0, 0], [0, 4], [2, 6], [4, 4], [4, 0]], [[0, 2.2], [4, 2.2]]], U: [[[0, 6], [0, 1], [1, 0], [3, 0], [4, 1], [4, 6]]],
  R: [[[0, 0], [0, 6], [3, 6], [4, 5], [4, 3.9], [3, 2.9], [0, 2.9]], [[2, 2.9], [4, 0]]], V: [[[0, 6], [2, 0], [4, 6]]], J: [[[4, 6], [4, 1], [3, 0], [1, 0], [0, 1]]],
};
/** Lettering cut with one pass of a fine tool. h is the height of a letter; returns nothing for a space but its width. */
const letter = (b: Board, text: string, [x, y]: Point, h: number) => { [...text].forEach((ch, i) => { for (const s of GLYPHS[ch] ?? []) line(b, s.map(([gx, gy]): Point => [x + (i * 5.7 + gx) * h / 6, y + gy * h / 6]), h * .13, .95); }); };

const LOG: Path = [[1.14, .68], [1.14, .935], [.835, 1.24], [-.835, 1.24], [-1.14, .935], [-1.14, -.935], [-.835, -1.24], [.835, -1.24], [1.14, -.935], [1.14, .14]];
const corner = (i: number): Point => [.55 + .2 * Math.sin(i * Math.PI / 3), -.1 + .2 * Math.cos(i * Math.PI / 3)];
const HEX: Path = [0, 1, 2, 3, 4, 5, 6].map(corner);

const interfacePlate: Plate = { // The leaderboard itself, in outline: its title, its rows and its columns stand where the real page has them.
  draw(b) {
    for (const [from, to] of [[-.66, -.3], [-.262, -.02], [.018, .3]] as const) line(b, [[from, 1.02], [to, 1.02]], WIDE * 1.5); // title
    line(b, [[.43, .945], [.66, .945], [.71, .995], [.71, 1.085], [.43, 1.085], [.43, .945]]);
    line(b, [[.57, .945], [.57, .87], [-.44, .87], [-.68, .63], [-.68, -.56], [-1.1, -.56]]);
    for (const y of [.56, .28, 0, -.28]) line(b, [[-1.1, y], [-.68, y]], FINE);
    for (const y of ROWS) { rect(b, [-.98, y, .11, .1], .9); rect(b, [-.8, y, .16, .045], .6); } // rank and team
    line(b, [[.1, .13], [1.06, .13], [1.06, -.47], [.9, -.47]]);
    line(b, [[.08, 0], [1.1, 0]], FINE); line(b, [[.3, -.28], [1.1, -.28]], FINE); // the same rows, across the tongue
    for (const [y, from] of [[-.14, .28], [-.42, .44]] as const) { rect(b, [from + .06, y, .13, .085], .55); rect(b, [.72, y, .13, .085], .55); }
    rect(b, [-.55, -1, .2, .14], .85);
    for (const [x, w] of [[-.265, .29], [.02, .2], [.27, .22]] as const) line(b, box(x, -1, w, .14), FINE);
    // His name, at the size an engraver signs: found at the end of the page.
    letter(b, 'GAURAV RAJ', [.645, -.6], .036); letter(b, 'GURJAR', [.645, -.662], .036);
    port(b, PORT.save); port(b, PORT.back);
  },
  light: [[[.1, .13], [1.06, .13], [1.06, -.47], PORT.save], [PORT.back, [.57, .87], [-.44, .87], [-.68, .63], [-.68, .42], [-.74, .42]]],
};

const logicPlate: Plate = { // First the gate: two teams on the same place are sent back. Then place values into sums.
  draw(b) {
    line(b, [PORT.save, [.9, -.1], [.67, -.1]], WIDE);
    line(b, [[.67, -.1], [.5, .07], [.33, -.1], [.5, -.27], [.67, -.1], [.6, -.17]], WIDE);
    for (const y of [-.07, -.13]) line(b, [[.445, y], [.555, y]], WIDE); // the same?
    line(b, [[.33, -.1], [.2, -.1], [.2, .13], [.9, .13], [.9, -.1]], FINE); // sent back
    line(b, [[.5, -.27], [.5, -.33], [.69, -.52], ...RAIL], DEEP);
    VALUES.forEach((v, i) => { const l = .4 * v / 15; rect(b, [-.44 + .11 * i, -.8 - l / 2, .062, l], 1); });
    for (const x of SUMS) { line(b, [[x, 1.15], [x, 1]], WIDE); line(b, box(x, .925, .17, .15), WIDE); line(b, [[x - .04, .925], [x + .04, .925]]); line(b, [[x, .885], [x, .965]]); line(b, [[x, .85], [x, .765]], WIDE); }
    line(b, [[-.3, .765], [1.04, .765]], DEEP * .8);
    port(b, PORT.save); port(b, PORT.checked); port(b, PORT.back);
  },
  light: [[PORT.save, [.9, -.1], [.67, -.1], [.5, -.27], [.5, -.33], [.69, -.52], ...RAIL.slice(0, 5), [.16, 1.15], [.16, .765], PORT.checked]],
};

const dataPlate: Plate = { // Stage and season own matches, season owns teams, teams own members; a result joins one match and one team.
  draw(b) {
    line(b, LOG, WIDE); // the change log runs round everything, one mark per entry
    let n = 0;
    along(LOG, .055, ([x, y], [ux, uy]) => { const l = n++ % 5 ? .036 : .055; line(b, [[x, y], [x - uy * l, y + ux * l]], FINE, .8); });
    block(b, [.3, 1, .3, .26], 2); block(b, [-.2, 1, .46, .34], 3); block(b, [-.895, 0, .32, .4], 4); block(b, [-.2, -1.02, .46, .3], 3); block(b, [.34, -1.02, .32, .26], 2);
    block(b, [.66, -.16, .62, .4], 4, true);
    line(b, [[.15, 1], [.03, 1]]); many(b, [.03, 1], -1, 0);
    line(b, [[-.43, 1], [-.5, 1], [-.895, .605], [-.895, .2]]); many(b, [-.43, 1], 1, 0);
    line(b, [[-.895, -.2], [-.895, -.605], [-.48, -1.02], [-.43, -1.02]]); many(b, [-.43, -1.02], 1, 0);
    line(b, [[.03, -1.02], [.18, -1.02]]); many(b, [.18, -1.02], 1, 0);
    line(b, [[-.1, -.87], [-.1, -.835], [.74, -.835], [.74, -.36]]); many(b, [.74, -.36], 0, 1);
    line(b, [[-.3, .83], [-.3, .775], [-.45, .775], [-.66, .565], [-.66, -.565], [-.45, -.775], [.58, -.775], [.58, -.36]]); many(b, [.58, -.36], 0, 1);
    line(b, [PORT.checked, [-.05, .762], [-.05, .83]]); line(b, [[.97, -.16], [1.14, -.16]]); line(b, [[1.14, -.55], PORT.saved]);
    port(b, PORT.checked); port(b, PORT.saved); port(b, PORT.back);
  },
  light: [[PORT.checked, [-.05, .762], [-.05, .83], [-.3, .83], [-.3, .775], [-.45, .775], [-.66, .565], [-.66, -.565], [-.45, -.775], [.58, -.775], [.58, -.36], [.97, -.36], [.97, -.16], [1.14, -.16], [1.14, -.55], PORT.saved]],
};

const deliveryPlate: Plate = { // A build, three checks, and the page.
  draw(b) {
    const w = LINE * 1.5;
    line(b, [PORT.saved, [.98, -.1], [.723, -.1]], WIDE); line(b, HEX, w); for (const i of [1, 3, 5]) line(b, [[.55, -.1], corner(i)], w);
    line(b, [[.55, -.3], [.6, -.4], [.6, -.85], [.45, -1], [-.45, -1], [-.9, -.55], [-.9, .55], [-.45, 1], [-.36, 1]], WIDE);
    for (const x of [.27, 0, -.27]) { disc(b, [x, -1], .105, 1); disc(b, [x, -1], .082, 0); line(b, [[x - .042, -1], [x - .01, -1.035], [x + .048, -.965]], w); }
    line(b, box(0, .99, .72, .34), w); line(b, [[-.36, 1.075], [.36, 1.075]], w); rect(b, [-.21, .96, .18, .13], .8);
    [1.01, .955, .9].forEach((y, i) => { line(b, [[-.05, y], [.29 - i * .06, y]], LINE, .8); });
    line(b, [[.36, 1], PORT.back], WIDE);
    port(b, PORT.saved); port(b, PORT.back);
  },
  light: [[PORT.saved, [.98, -.1], [.723, -.1], corner(2), corner(3), [.6, -.4], [.6, -.85], [.45, -1], [-.45, -1], [-.9, -.55], [-.9, .55], [-.45, 1], [-.36, 1], [-.36, .82], [.36, .82], [.36, 1], PORT.back]],
};

/** Front to back. */
export const PLATES = [interfacePlate, logicPlate, dataPlate, deliveryPlate] as const;

/** Calls fn(point, direction, distance) every `step` along a polyline; returns its length. */
export function along(pts: Path, step: number, fn?: (p: Point, direction: Point, distance: number) => void): number {
  let done = 0, next = 0, last: Point | undefined;
  for (const p of pts) {
    if (last) {
      const [ax, ay] = last, dx = p[0] - ax, dy = p[1] - ay, len = Math.hypot(dx, dy);
      for (; next <= done + len; next += step) { const t = (next - done) / len; fn?.([ax + dx * t, ay + dy * t], [dx / len, dy / len], next); }
      done += len;
    }
    last = p;
  }
  return done;
}

/** Point a fraction t of the way along. */
export function at(pts: Path, t: number): Point {
  let rest = along(pts, 9) * Math.min(1, Math.max(0, t)), last: Point | undefined;
  for (const p of pts) {
    if (last) {
      const len = Math.hypot(p[0] - last[0], p[1] - last[1]);
      if (rest <= len) return [last[0] + (p[0] - last[0]) * rest / len, last[1] + (p[1] - last[1]) * rest / len];
      rest -= len;
    }
    last = p;
  }
  return last ?? [0, 0];
}

const context = (size: number): CanvasRenderingContext2D => {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  if (!c) throw new Error('No 2D canvas');
  return c;
};
/** y up, one unit per unit of the letter, middle at the middle. */
const board = (size: number, weight: number): Board => {
  const c = context(size);
  c.fillStyle = tone(0); c.fillRect(0, 0, size, size); c.setTransform(size / 2.6, 0, 0, size / 2.6, size / 2, size / 2); c.lineJoin = 'round';
  return { c, weight };
};
const texture = (data: Uint8Array, size: number) => {
  const t = new DataTexture(data, size, size, RGBAFormat);
  t.colorSpace = NoColorSpace; t.repeat.set(1 / 2.6, 1 / 2.6); t.offset.set(.5, .5);
  t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
};

/** Long loops ask this now and then. It gives the page a turn whenever more than a few milliseconds have gone, so a slow phone keeps scrolling. */
export const turns = () => { let since = performance.now(); return async () => { if (performance.now() - since < 7) return; await new Promise<void>((next) => { setTimeout(next); }); since = performance.now(); }; };

/** Where less light gets in although nothing is cut: round a bolt, along a raised rim. Lines and discs, blurred. */
export interface Corners { lines: readonly Path[]; discs: readonly (readonly [x: number, y: number, r: number])[] }
function shade(size: number, { lines, discs }: Corners) {
  const { c } = board(size, 1), away = 4;
  c.fillStyle = '#000'; c.fillRect(-2, -2, 4, 4); c.shadowColor = '#fff'; c.shadowOffsetX = away * size / 2.6;
  // Shadows of things drawn off the canvas: Safari has no canvas filter.
  for (const [blur, w, a] of [[22, .05, .55], [8, .02, .7]] as const) {
    c.shadowBlur = blur * size / 512; c.globalAlpha = a; c.strokeStyle = c.fillStyle = '#fff'; c.lineWidth = w;
    for (const l of lines) { trace(c, l.map(([x, y]) => [x - away, y])); c.closePath(); c.stroke(); }
    for (const [x, y, r] of discs) { c.beginPath(); c.arc(x - away, y, r, 0, 7); c.fill(); }
  }
  return c.getImageData(0, 0, size, size).data;
}
export interface EngravingOptions { corners: Corners; size: number; weight: number; grain: HTMLCanvasElement | null; depth: number }

/**
 * Two maps for one plate. relief: the normal of the cut surface, with the depth of the cut in alpha.
 * route: how far along its path the light is at each point (red), and how near that channel is (green).
 */
export async function engraving({ draw, light }: Plate, { size, weight, grain, depth, corners }: EngravingOptions) {
  const rest = turns();
  const b = board(size, weight);
  draw(b);
  await rest();
  const px = b.c.getImageData(0, 0, size, size).data;
  const gw = grain?.width ?? 1, g = grain?.getContext('2d')?.getImageData(0, 0, gw, grain.height).data;
  const v = (i: number) => px[i] ?? 0;
  // Heights, softened by one pixel each way so that the walls of a cut have a slope to catch the light.
  const h = new Float32Array(size * size), out = new Uint8Array(size * size * 4), k = depth * size / 1536, r = size * 4;
  for (let y = 1; y < size - 1; y++) {
    if (y % 16 === 0) await rest();
    for (let x = 1; x < size - 1; x++) {
      const i = y * size + x, a = i * 4;
      h[i] = (v(a) * 2 + v(a - 4) + v(a + 4) + v(a - r) + v(a + r)) / 1530 + (g ? ((g[(Math.floor(y * gw / size) * gw + Math.floor(x * gw / size)) * 4] ?? 0) - 140) * .0005 : 0);
    }
  }
  const height = (i: number) => h[i] ?? 0;
  for (let y = 0; y < size; y++) {
    if (y % 16 === 0) await rest();
    for (let x = 0; x < size; x++) {
      const i = y * size + x, edge = !x || !y || x > size - 2 || y > size - 2;
      const nx = edge ? 0 : (height(i - 1) - height(i + 1)) * k, ny = edge ? 0 : (height(i - size) - height(i + size)) * k, l = 127.5 / Math.sqrt(nx * nx + ny * ny + 1);
      out[i * 4] = nx * l + 127.5; out[i * 4 + 1] = ny * l + 127.5; out[i * 4 + 2] = l + 127.5; out[i * 4 + 3] = 255 - v(i * 4);
    }
  }

  const s = 512, far = board(s, 1).c, near = board(s, 1).c;
  near.fillStyle = tone(1); near.fillRect(-2, -2, 4, 4); near.lineCap = 'round';
  for (const [n, path] of light.entries()) {
    await rest();
    const len = along(path, 9), tint = (d: number) => { const c = Math.round(12 + 238 * (n + .92 * d / len) / light.length); far.fillStyle = far.strokeStyle = `rgb(${c},${c},${c})`; };
    along(path, .02, ([x, y], _, d) => { tint(d); far.beginPath(); far.arc(x, y, .09, 0, 7); far.fill(); });
    far.lineWidth = .2;
    along(path, .01, ([x, y], [ux, uy], d) => { tint(d); far.beginPath(); far.moveTo(x - ux * .008, y - uy * .008); far.lineTo(x + ux * .008, y + uy * .008); far.stroke(); });
    for (const [w, a] of [[.19, .06], [.15, .08], [.11, .12], [.085, .3], [.06, 1]] as const) { near.strokeStyle = `rgba(255,255,255,${a})`; near.lineWidth = w; trace(near, path); near.stroke(); }
  }
  await rest();
  const f = far.getImageData(0, 0, s, s).data, o = shade(s, corners), m = near.getImageData(0, 0, s, s).data, route = new Uint8Array(s * s * 4);
  for (let i = 0; i < route.length; i += 4) { route[i] = f[i] ?? 0; route[i + 1] = m[i] ?? 0; route[i + 2] = o[i] ?? 0; route[i + 3] = 255; }
  return { relief: texture(out, size), route: texture(route, s) };
}
