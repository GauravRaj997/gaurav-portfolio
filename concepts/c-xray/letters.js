// Draws Anek from its own outlines. The masters are point compatible, so the width axis is interpolated here
// and the solid letter and its construction can never drift apart.
import font from './glyphs.js';

const NS = 'http://www.w3.org/2000/svg';
const UPM = 2000;
const { x: XH, cap: CAP } = font.metrics['anek-latin'];
const mix = (a, b, t) => a + (b - a) * t;
const at = (m, w) => (w <= 100 ? mix(m[0], m[1], (w - 75) / 25) : mix(m[1], m[2], (w - 100) / 25));
const r = (n) => Math.round(n * 10) / 10;
export const svg = (tag, attrs = {}, parent) => {
  const el = document.createElementNS(NS, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  parent?.append(el);
  return el;
};

// Horizontal ink bounds of each line at the three masters, in font units.
const bounds = {};
const ink = (text, w) => {
  const b = (bounds[text] ??= [0, 1, 2].map((m) => {
    let lo = Infinity, hi = -Infinity;
    for (const g of font.lines[text].g) {
      const p = font.glyphs[g.g].p[m];
      for (let i = 0; i < p.length; i += 2) { const x = p[i] + g.x[m]; if (x < lo) lo = x; if (x > hi) hi = x; }
    }
    return [lo, hi];
  }));
  return [at(b.map((v) => v[0]), w), at(b.map((v) => v[1]), w)];
};
export const inkWidth = (text, w, fs) => { const [a, b] = ink(text, w); return ((b - a) * fs) / UPM; };
/** Width-axis value (75 to 125) at which the line's ink is `px` wide. */
export function solve(text, px, fs) {
  let lo = 75, hi = 125;
  if (inkWidth(text, hi, fs) <= px) return hi;
  if (inkWidth(text, lo, fs) >= px) return lo;
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (inkWidth(text, m, fs) < px) lo = m; else hi = m; }
  return lo;
}

/** x, y: left ink edge and baseline in px. grow: how far handles are extended, plotted: share of points shown. */
function build(text, { w, fs, x, y, grow = 1, plotted = 1, detail = true }) {
  const s = fs / UPM, x0 = x - ink(text, w)[0] * s;
  const outlines = [], boxes = [], k = Math.max(1.3, Math.min(3, fs / 95)); // k: half a point marker
  let handles = '', on = '', off = '';
  for (const g of font.lines[text].g) {
    const { p, f, e } = font.glyphs[g.g];
    const gx = x0 + at(g.x, w) * s, gy = y - at(g.y, w) * s, n = f.length;
    const px = new Array(n), py = new Array(n);
    for (let i = 0; i < n; i++) {
      px[i] = gx + at([p[0][2 * i], p[1][2 * i], p[2][2 * i]], w) * s;
      py[i] = gy - at([p[0][2 * i + 1], p[1][2 * i + 1], p[2][2 * i + 1]], w) * s;
    }
    let d = '', start = 0;
    for (const end of e) {
      const len = end - start + 1, idx = (i) => start + ((i + len) % len);
      const isOn = (i) => f[idx(i)] === '1';
      const X = (i) => px[idx(i)], Y = (i) => py[idx(i)];
      // Where the curve is anchored next to an off-curve point: the on-curve neighbour, or the implied midpoint.
      const anchor = (i, j) => (isOn(j) ? [X(j), Y(j)] : [(X(i) + X(j)) / 2, (Y(i) + Y(j)) / 2]);
      let first = 0;
      while (first < len && !isOn(first)) first++;
      d += `M${r(X(first))} ${r(Y(first))}`;
      for (let n = 1; n <= len; n++) {
        const i = first + n;
        if (isOn(i)) { if (isOn(i - 1)) d += `L${r(X(i))} ${r(Y(i))}`; } else { const [ax, ay] = anchor(i, i + 1); d += `Q${r(X(i))} ${r(Y(i))} ${r(ax)} ${r(ay)}`; }
      }
      d += 'Z';
      if (detail) for (let i = 0; i < len; i++) {
        if (i / len > plotted) break;
        const a = X(i), b = Y(i);
        if (isOn(i)) { on += `M${r(a - k)} ${r(b - k)}h${r(2 * k)}v${r(2 * k)}h${r(-2 * k)}z`; continue; }
        for (const j of [i - 1, i + 1]) { const [ax, ay] = anchor(i, j); handles += `M${r(ax)} ${r(ay)}L${r(mix(ax, a, grow))} ${r(mix(ay, b, grow))}`; }
        const hx = a, hy = b;
        if (grow > 0.98) off += `M${r(hx - k)} ${r(hy)}a${r(k)} ${r(k)} 0 1 0 ${r(2 * k)} 0a${r(k)} ${r(k)} 0 1 0 ${r(-2 * k)} 0`;
      }
      start = end + 1;
    }
    outlines.push(d);
    boxes.push({ key: g.g, x: gx, w: at(g.a, w) * s, units: Math.round(at(g.a, w)), points: n });
  }
  return { outlines, handles, on, off, boxes };
}

export class Word {
  constructor(text, solid, plan) {
    this.text = text;
    this.names = [...text].filter((c) => c.trim());
    if (solid) this.fill = svg('path', {}, solid);
    if (plan) {
      this.g = svg('g', { class: 'word' }, plan);
      this.bearings = svg('path', { class: 'bearing' }, this.g);
      this.lines = font.lines[text].g.map(() => svg('path', { class: 'outline', pathLength: 1 }, this.g));
      this.handles = svg('path', { class: 'handle' }, this.g);
      this.off = svg('path', { class: 'off' }, this.g);
      this.on = svg('path', { class: 'on' }, this.g);
      this.units = font.lines[text].g.map(() => svg('text', { class: 'units' }, this.g));
    }
  }
  render(o) {
    const b = build(this.text, { ...o, detail: !!this.g });
    this.boxes = b.boxes;
    this.fill?.setAttribute('d', b.outlines.join(''));
    if (!this.g) return;
    b.outlines.forEach((d, i) => this.lines[i].setAttribute('d', d));
    this.handles.setAttribute('d', b.handles);
    this.on.setAttribute('d', b.on);
    this.off.setAttribute('d', b.off);
    const top = o.y - (o.fs * CAP) / UPM, low = o.y + o.fs * 0.1;
    this.bearings.setAttribute('d', b.boxes.filter((c) => c.w > 1).map((c) => `M${r(c.x)} ${r(top)}V${r(low)}M${r(c.x + c.w)} ${r(top)}V${r(low)}`).join(''));
    b.boxes.forEach((c, i) => {
      const t = this.units[i];
      if (c.w < 1 || o.fs < 125) return void (t.textContent = '');
      t.setAttribute('x', r(c.x + 6)); t.setAttribute('y', r(low));
      t.textContent = c.units;
    });
  }
}
export const metric = (fs) => ({ cap: (fs * CAP) / UPM, x: (fs * XH) / UPM });
