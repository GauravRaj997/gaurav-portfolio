// A seal is a guilloché rosette computed from a SHA-256 hash. Same hash, same figure. Pure except for mount().
const SAMPLES = 300;
const BANDS = [
  { r: 400, amp: [38, 82], petals: [9, 25], copies: 14 },
  { r: 246, amp: [50, 120], petals: [3, 13], copies: 16 },
  { r: 104, amp: [34, 92], petals: [2, 8], copies: 12 },
];
const bytes = (hex) => hex.match(/../g).map((h) => parseInt(h, 16));
const between = ([lo, hi], b) => lo + (b / 255) * (hi - lo);

/** hash -> one closed curve per band, plus the angle between its rotated copies */
export function figure(hex) {
  const b = bytes(hex);
  return BANDS.map((band, i) => {
    const o = i * 6;
    const k = Math.round(between(band.petals, b[o]));
    const amp = between(band.amp, b[o + 1]);
    const j = 1 + (b[o + 2] % 6);
    const wobble = (b[o + 3] / 255) * 0.55;
    const phase = (b[o + 4] / 255) * Math.PI * 2;
    const step = (360 / k / band.copies) * (1 + (b[o + 5] % 3));
    const radii = Float32Array.from({ length: SAMPLES }, (_, n) => {
      const t = (n / SAMPLES) * Math.PI * 2;
      return band.r + amp * Math.cos(k * t + phase) * (1 + wobble * Math.cos(j * t));
    });
    return { radii, step };
  });
}
const mix = (a, b, f) => a.map((x, i) => ({
  step: x.step + (b[i].step - x.step) * f,
  radii: x.radii.map((r, n) => r + (b[i].radii[n] - r) * f),
}));
const d = (radii) => {
  let s = '';
  for (let n = 0; n < SAMPLES; n++) {
    const t = (n / SAMPLES) * Math.PI * 2;
    s += `${n ? 'L' : 'M'}${(radii[n] * Math.cos(t)).toFixed(1)} ${(radii[n] * Math.sin(t)).toFixed(1)}`;
  }
  return s + 'Z';
};

const NS = 'http://www.w3.org/2000/svg';
const el = (name, attrs, parent) => {
  const e = document.createElementNS(NS, name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return parent?.appendChild(e) ?? e;
};
let uid = 0;
function plate(svg, cls, density) {
  const g = el('g', { class: `plate ${cls}` }, svg);
  const bands = BANDS.map((band) => {
    const id = `s${uid++}`;
    const path = el('path', { id }, g);
    const n = Math.max(3, Math.round(band.copies * density));
    const uses = Array.from({ length: n - 1 }, () => el('use', { href: `#${id}` }, g));
    return { path, uses, stride: band.copies / n };
  });
  return {
    draw: (fig) => fig.forEach((f, i) => {
      bands[i].path.setAttribute('d', d(f.radii));
      bands[i].uses.forEach((u, c) => u.setAttribute('transform', `rotate(${((c + 1) * f.step * bands[i].stride).toFixed(3)})`));
    }),
  };
}
const still = matchMedia('(prefers-reduced-motion: reduce)');

/** Two plates: what was recorded, and what the text on screen gives now. In register they read as one. */
export function mount(host, recordedHash, { density = 1 } = {}) {
  const svg = el('svg', { viewBox: '-500 -500 1000 1000', 'aria-hidden': 'true', focusable: 'false' });
  const rec = plate(svg, 'recorded', density), cur = plate(svg, 'current', density);
  let shown = figure(recordedHash), frame;
  rec.draw(shown); cur.draw(shown);
  host.replaceChildren(svg);
  new IntersectionObserver((entries, io) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect(); host.classList.add('checked');
  }, { threshold: 0.25 }).observe(host);
  const setCurrent = (hash) => {
    const from = shown, to = figure(hash), t0 = performance.now();
    cancelAnimationFrame(frame);
    if (still.matches) { shown = to; cur.draw(to); return; }
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / 450), e = 1 - (1 - p) ** 3;
      shown = mix(from, to, e); cur.draw(shown);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  };
  return {
    current: (hash, matches) => { host.classList.toggle('void', !matches); setCurrent(hash); },
    reset: (hash) => { rec.draw(figure(hash)); host.classList.remove('void'); setCurrent(hash); },
  };
}
