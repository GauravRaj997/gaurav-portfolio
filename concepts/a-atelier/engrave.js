// What is cut into the four plates: drawings of Gaurav's own work, not decoration. One set of coordinates (the letter is
// 2.4 wide, 2.6 high) gives the engraving, the holes that line up from plate to plate, and the channels the light runs along.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RGBAFormat } from 'three';

/** Holes shared by two plates: where the light leaves one and lands on the next. `back` goes through all four. */
export const PORT = { save: [.9, -.47], checked: [1.04, .762], saved: [.98, -.55], back: [.57, 1.01] };
export const ROWS = [.42, .14, -.14, -.42]; // the four rows of the table on the interface plate
const FINE = .012, LINE = .017, WIDE = .03;

/* Copper: ten place values, 1 to 15 points, hang from one rail like the keys of an instrument; their length is their value.
   The rail runs round the letter as a single deep cut and drops into the four teams' sums. */
const VALUES = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15];
const DEEP = .058, RAIL = [[.69, -.8], [-.55, -.8], [-.9, -.45], [-.9, .65], [-.4, 1.15], [.39, 1.15]];
const SUMS = [-.3, -.07, .16, .39];

const box = (x, y, w, h) => [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2], [x - w / 2, y - h / 2]];
const rect = (c, x, y, w, h, depth) => { c.fillStyle = tone(depth); c.fillRect(x - w / 2, y - h / 2, w, h); };
const tone = (depth) => { const v = Math.round(255 * (1 - depth)); return `rgb(${v},${v},${v})`; };
const line = (c, pts, w = LINE, depth = 1) => { c.strokeStyle = tone(depth); c.lineWidth = w * c.weight; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); if (String(pts[0]) === String(pts.at(-1))) c.closePath(); c.stroke(); };
const disc = (c, [x, y], r, depth = 1) => { c.fillStyle = tone(depth); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const port = (c, p) => { disc(c, p, .056, 1); disc(c, p, .04, 0); disc(c, p, .026, 1); };
/** A block of records: outline, a header, and its lines. */
const block = (c, x, y, w, h, lines, bold) => {
  line(c, box(x, y, w, h), bold ? WIDE : LINE);
  rect(c, x, y + h / 2 - .045, w, .07, .8);
  for (let i = 0; i < lines; i++) { const ly = y + h / 2 - .125 - i * .062; line(c, [[x - w / 2 + .045, ly], [x + w / 2 - .05 - (i % 2) * .07, ly]], FINE, .7); }
};
/** "Many" end of a link, at p, opening towards the block in direction (dx, dy). */
const many = (c, [x, y], dx, dy) => [-1, 1].forEach((s) => line(c, [[x - dx * .055, y - dy * .055], [x + dy * s * .034, y + dx * s * .034]], FINE));

const LOG = [[1.14, .68], [1.14, .935], [.835, 1.24], [-.835, 1.24], [-1.14, .935], [-1.14, -.935], [-.835, -1.24], [.835, -1.24], [1.14, -.935], [1.14, .14]];
const HEX = [0, 1, 2, 3, 4, 5, 6].map((i) => [.55 + .2 * Math.sin(i * Math.PI / 3), -.1 + .2 * Math.cos(i * Math.PI / 3)]);

export const PLATES = [
  { // Interface. The admin's results form and the public table it changes.
    draw(c) {
      [[-.66, -.57], [-.523, -.364], [-.319, -.215], [-.17, .047], [.092, .3]].forEach(([a, b]) => line(c, [[a, 1.03], [b, 1.03]], WIDE)); // site header
      line(c, [[.43, .945], [.66, .945], [.71, .995], [.71, 1.085], [.43, 1.085], [.43, .945]]);
      line(c, [[.57, .945], [.57, .87], [-.44, .87], [-.68, .63], [-.68, -.56], [-1.1, -.56]]);
      [.56, .28, 0, -.28].forEach((y) => line(c, [[-1.1, y], [-.68, y]], FINE));
      ROWS.forEach((y) => rect(c, -.89, y, .33, .115, .75)); // the bars themselves are inlaid, see object.js
      line(c, [[.1, .13], [1.06, .13], [1.06, -.47], [.9, -.47]]);
      [.02, -.12, -.26].forEach((y, i) => { line(c, [[[.2, .2, .27][i], y], [.47 - i * .03, y]], WIDE, .8); line(c, box(.65, y, .17, .095), FINE); line(c, box(.89, y, .17, .095), FINE); });
      rect(c, .87, -.47, .34, .125, .85); disc(c, PORT.save, .07, 0);
      [[-.55, .2, 1], [-.265, .29], [.02, .2], [.27, .22]].forEach(([x, w, on]) => (on ? rect(c, x, -1.0, w, .14, .85) : line(c, box(x, -1.0, w, .14), FINE)));
      port(c, PORT.save); port(c, PORT.back);
    },
    light: [[[.1, .13], [1.06, .13], [1.06, -.47], PORT.save], [PORT.back, [.57, .87], [-.44, .87], [-.68, .63], [-.68, .42], [-.74, .42]]],
  },
  { // Logic. First the gate: two teams on the same place are sent back. Then place values into sums.
    draw(c) {
      line(c, [PORT.save, [.9, -.1], [.67, -.1]], WIDE);
      line(c, [[.67, -.1], [.5, .07], [.33, -.1], [.5, -.27], [.67, -.1], [.6, -.17]], WIDE);
      [-.07, -.13].forEach((y) => line(c, [[.445, y], [.555, y]], WIDE)); // the same?
      line(c, [[.33, -.1], [.2, -.1], [.2, .13], [.9, .13], [.9, -.1]], FINE); // sent back
      line(c, [[.5, -.27], [.5, -.33], [.69, -.52], ...RAIL], DEEP);
      VALUES.forEach((v, i) => { const l = .4 * v / 15; rect(c, -.44 + .11 * i, -.8 - l / 2, .062, l, 1); });
      SUMS.forEach((x) => { line(c, [[x, 1.15], [x, 1.0]], WIDE); line(c, box(x, .925, .17, .15), WIDE); line(c, [[x - .04, .925], [x + .04, .925]]); line(c, [[x, .885], [x, .965]]); line(c, [[x, .85], [x, .765]], WIDE); });
      line(c, [[SUMS[0], .765], [1.04, .765]], DEEP * .8);
      port(c, PORT.save); port(c, PORT.checked); port(c, PORT.back);
    },
    light: [[PORT.save, [.9, -.1], [.67, -.1], [.5, -.27], [.5, -.33], [.69, -.52], ...RAIL.slice(0, 5), [SUMS[2], 1.15], [SUMS[2], .765], PORT.checked]],
  },
  { // Data. Stage and season own matches, season owns teams, teams own members; a result joins one match and one team.
    draw(c) {
      line(c, LOG, WIDE); // the change log runs round everything, one mark per entry
      let n = 0;
      along(LOG, .055, ([x, y], [ux, uy]) => line(c, [[x, y], [x - uy * (n % 5 ? .036 : .055), y + ux * (n++ % 5 ? .036 : .055)]], FINE, .8));
      block(c, .3, 1.0, .3, .26, 2); block(c, -.2, 1.0, .46, .34, 3); block(c, -.895, 0, .32, .4, 4); block(c, -.2, -1.02, .46, .3, 3); block(c, .34, -1.02, .32, .26, 2);
      block(c, .66, -.16, .62, .4, 4, true);
      line(c, [[.15, 1.0], [.03, 1.0]]); many(c, [.03, 1.0], -1, 0);
      line(c, [[-.43, 1.0], [-.5, 1.0], [-.895, .605], [-.895, .2]]); many(c, [-.43, 1.0], 1, 0);
      line(c, [[-.895, -.2], [-.895, -.605], [-.48, -1.02], [-.43, -1.02]]); many(c, [-.43, -1.02], 1, 0);
      line(c, [[.03, -1.02], [.18, -1.02]]); many(c, [.18, -1.02], 1, 0);
      line(c, [[-.1, -.87], [-.1, -.835], [.74, -.835], [.74, -.36]]); many(c, [.74, -.36], 0, 1);
      line(c, [[-.3, .83], [-.3, .775], [-.45, .775], [-.66, .565], [-.66, -.565], [-.45, -.775], [.58, -.775], [.58, -.36]]); many(c, [.58, -.36], 0, 1);
      line(c, [PORT.checked, [-.05, .762], [-.05, .83]]); line(c, [[.97, -.16], [1.14, -.16]]); line(c, [[1.14, -.55], PORT.saved]);
      port(c, PORT.checked); port(c, PORT.saved); port(c, PORT.back);
    },
    light: [[PORT.checked, [-.05, .762], [-.05, .83], [-.3, .83], [-.3, .775], [-.45, .775], [-.66, .565], [-.66, -.565], [-.45, -.775], [.58, -.775], [.58, -.36], [.97, -.36], [.97, -.16], [1.14, -.16], [1.14, -.55], PORT.saved]],
  },
  { // Delivery. A build, three checks, and the page.
    draw(c) {
      const w = LINE * 1.5;
      line(c, [PORT.saved, [.98, -.1], [.723, -.1]], WIDE); line(c, HEX, w); [1, 3, 5].forEach((i) => line(c, [[.55, -.1], HEX[(i + 0) % 6]], w));
      line(c, [[.55, -.3], [.6, -.4], [.6, -.85], [.45, -1.0], [-.45, -1.0], [-.9, -.55], [-.9, .55], [-.45, 1.0], [-.36, 1.0]], WIDE);
      [.27, 0, -.27].forEach((x) => { disc(c, [x, -1.0], .105, 1); disc(c, [x, -1.0], .082, 0); line(c, [[x - .042, -1.0], [x - .01, -1.035], [x + .048, -.965]], w); });
      line(c, box(0, .99, .72, .34), w); line(c, [[-.36, 1.075], [.36, 1.075]], w); rect(c, -.21, .96, .18, .13, .8);
      [1.01, .955, .9].forEach((y, i) => line(c, [[-.05, y], [.29 - i * .06, y]], LINE, .8));
      line(c, [[.36, 1.0], PORT.back], WIDE);
      port(c, PORT.saved); port(c, PORT.back);
    },
    light: [[PORT.saved, [.98, -.1], [.723, -.1], HEX[2], HEX[3], [.6, -.4], [.6, -.85], [.45, -1.0], [-.45, -1.0], [-.9, -.55], [-.9, .55], [-.45, 1.0], [-.36, 1.0], [-.36, .82], [.36, .82], [.36, 1.0], PORT.back]],
  },
];

/** Calls fn(point, direction, distance) every `step` along a polyline; returns its length. */
export function along(pts, step, fn) {
  let done = 0, next = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], dx = pts[i][0] - ax, dy = pts[i][1] - ay, len = Math.hypot(dx, dy);
    for (; next <= done + len; next += step) { const t = (next - done) / len; fn?.([ax + dx * t, ay + dy * t], [dx / len, dy / len], next); }
    done += len;
  }
  return done;
}
/** Point a fraction t of the way along. */
export function at(pts, t) {
  let rest = along(pts, 9) * Math.min(1, Math.max(0, t));
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (rest <= len) return [a[0] + (b[0] - a[0]) * rest / len, a[1] + (b[1] - a[1]) * rest / len];
    rest -= len;
  }
  return pts.at(-1);
}

const board = (size, weight) => { // y up, one unit per unit of the letter, middle at the middle
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  c.fillStyle = '#fff'; c.fillRect(0, 0, size, size); c.setTransform(size / 2.6, 0, 0, size / 2.6, size / 2, size / 2); c.lineJoin = 'round'; c.weight = weight;
  return c;
};
const texture = (data, size) => {
  const t = new DataTexture(data, size, size, RGBAFormat);
  t.colorSpace = NoColorSpace; t.repeat.set(1 / 2.6, 1 / 2.6); t.offset.set(.5, .5);
  t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
};

/**
 * Two maps for one plate. relief: the normal of the cut surface, with the depth of the cut in alpha.
 * route: how far along its path the light is at each point (red), and how near that channel is (green).
 */
export function engraving({ draw, light }, { size, weight, grain, depth }) {
  const c = board(size, weight);
  draw(c);
  const px = c.getImageData(0, 0, size, size).data, g = grain?.getContext('2d').getImageData(0, 0, grain.width, grain.height).data, gw = grain?.width;
  // Heights, softened by one pixel each way so that the walls of a cut have a slope to catch the light.
  const h = new Float32Array(size * size), out = new Uint8Array(size * size * 4), k = depth * size / 1536;
  for (let y = 1; y < size - 1; y++) for (let x = 1; x < size - 1; x++) {
    const i = y * size + x, a = i * 4, r = size * 4;
    h[i] = (px[a] * 2 + px[a - 4] + px[a + 4] + px[a - r] + px[a + r]) / 1530 + (g ? (g[((y * gw / size | 0) * gw + (x * gw / size | 0)) * 4] - 140) * .0005 : 0);
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, edge = !x || !y || x > size - 2 || y > size - 2;
    const nx = edge ? 0 : (h[i - 1] - h[i + 1]) * k, ny = edge ? 0 : (h[i - size] - h[i + size]) * k, l = 127.5 / Math.sqrt(nx * nx + ny * ny + 1);
    out[i * 4] = nx * l + 127.5; out[i * 4 + 1] = ny * l + 127.5; out[i * 4 + 2] = l + 127.5; out[i * 4 + 3] = 255 - px[i * 4];
  }

  const s = 512, far = board(s, 1), near = board(s, 1);
  near.fillStyle = '#000'; near.fillRect(-2, -2, 4, 4); near.lineCap = 'round';
  light.forEach((path, n) => {
    const len = along(path, 9), tint = (d) => { const v = Math.round(12 + 238 * (n + .92 * d / len) / light.length); far.fillStyle = far.strokeStyle = `rgb(${v},${v},${v})`; };
    along(path, .02, ([x, y], _, d) => { tint(d); far.beginPath(); far.arc(x, y, .09, 0, 7); far.fill(); });
    far.lineWidth = .2;
    along(path, .01, ([x, y], [ux, uy], d) => { tint(d); far.beginPath(); far.moveTo(x - ux * .008, y - uy * .008); far.lineTo(x + ux * .008, y + uy * .008); far.stroke(); });
    [[.19, .06], [.15, .08], [.11, .12], [.085, .3], [.06, 1]].forEach(([w, a]) => { near.strokeStyle = `rgba(255,255,255,${a})`; near.lineWidth = w; near.beginPath(); path.forEach((p, i) => (i ? near.lineTo(...p) : near.moveTo(...p))); near.stroke(); });
  });
  const f = far.getImageData(0, 0, s, s).data, m = near.getImageData(0, 0, s, s).data, route = new Uint8Array(s * s * 4);
  for (let i = 0; i < route.length; i += 4) { route[i] = f[i]; route[i + 1] = m[i]; route[i + 3] = 255; }
  return { relief: texture(out, size), route: texture(route, s) };
}
