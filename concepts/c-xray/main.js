import { Word, solve, inkWidth, metric, svg } from './letters.js';
import * as traces from './traces.js';
import { generateSchedule, gate } from '../shared/mechanisms.js';

const { gsap, ScrollTrigger, SplitText, Lenis } = window;
gsap.registerPlugin(ScrollTrigger, SplitText);
window.ready = true;

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(location.search).has('still');
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const phone = matchMedia('(max-width: 767px)');
root.classList.add(still ? 'still' : 'motion');
const clamp = gsap.utils.clamp;
const px = (n) => `${n.toFixed(1)}px`;
const live = $('#live');

/* ---------- The inspector: a rectangle that clips the structure layer ---------- */

class Inspector {
  constructor(el, { rest, hint, size }) {
    this.el = el;
    this.plan = $('.structure', el);
    this.regions = [];
    this.rest = rest; // () => rect shown when nobody is moving it, or null
    this.size = size ?? (() => ({ w: 220, h: 150 }));
    this.hint = hint;
    this.cur = null;
    this.frame = Object.assign(document.createElement('button'), { type: 'button', className: 'frame' });
    this.frame.innerHTML = '<span class="tag"></span>';
    this.tag = this.frame.firstChild;
    this.frame.setAttribute('aria-label', 'Inspector. Arrow keys move it, Enter opens the whole structure.');
    el.append(this.frame);
    this.say(hint);
    this.listen();
    Inspector.all.push(this);
  }
  get W() { return this.el.offsetWidth; }
  get H() { return this.el.offsetHeight; }
  full() { return { x: 0, y: 0, w: this.W, h: this.H }; }
  say(t) { if (t !== this.said) this.tag.textContent = this.said = t; }
  local(e) { // pointer position in the element's own pixels, even while it is scaled
    const b = this.el.getBoundingClientRect();
    return { x: ((e.clientX - b.left) * this.W) / b.width, y: ((e.clientY - b.top) * this.H) / b.height };
  }
  hit(p) {
    return this.regions.filter((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h).sort((a, b) => a.w * a.h - b.w * b.h)[0];
  }
  fit(r, p) { // hug the region, leaning a little towards the pointer
    const pad = 10, w = Math.min(r.w + pad * 2, this.W), h = Math.min(r.h + pad * 2, this.H);
    const cx = r.x + r.w / 2 + (p ? clamp(-18, 18, (p.x - r.x - r.w / 2) * 0.22) : 0), cy = r.y + r.h / 2 + (p ? clamp(-18, 18, (p.y - r.y - r.h / 2) * 0.22) : 0);
    return { x: clamp(0, this.W - w, cx - w / 2), y: clamp(0, this.H - h, cy - h / 2), w, h };
  }
  around(p) { const { w, h } = this.size(); return { x: clamp(0, this.W - w, p.x - w / 2), y: clamp(0, this.H - h, p.y - h / 2), w, h }; }
  /** Glide to a rectangle. The ticker does the lag. */
  to(rect) {
    if (!rect) return this.hide();
    gsap.killTweensOf(this.cur ?? {});
    this.cur ??= { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2, w: 0, h: 0 };
    this.goal = rect;
    this.frame.classList.add('on');
    if (still) { Object.assign(this.cur, rect); this.goal = null; this.apply(); }
  }
  hide() {
    if (!this.cur) return;
    this.goal = null;
    const c = this.cur, end = () => { this.cur = null; this.frame.classList.remove('on'); this.plan.style.clipPath = ''; };
    if (still) return end();
    gsap.to(c, { x: c.x + c.w / 2, y: c.y + c.h / 2, w: 0, h: 0, duration: 0.45, ease: 'power3.in', overwrite: true, onUpdate: () => this.apply(), onComplete: end });
  }
  apply() {
    const { x, y, w, h } = this.cur;
    this.plan.style.clipPath = `inset(${px(y)} ${px(this.W - x - w)} ${px(this.H - y - h)} ${px(x)})`;
    const f = this.frame.style;
    f.transform = `translate(${px(x)},${px(y)})`; f.width = px(w); f.height = px(h);
    this.frame.classList.toggle('in', y + h > this.H - 44 && h < this.H - 2); this.frame.classList.toggle('all', h >= this.H - 2);
  }
  tick(dt) {
    const c = this.cur, g = this.goal;
    if (!c || !g) return;
    const k = 1 - Math.exp(-dt * (this.speed ?? 9));
    let left = 0;
    for (const p of ['x', 'y', 'w', 'h']) { c[p] += (g[p] - c[p]) * k; left += Math.abs(g[p] - c[p]); }
    if (left < 0.4) { Object.assign(c, g); this.goal = null; }
    this.apply();
  }
  open(on, { speak } = {}) {
    if (on === !!this.opened) return;
    this.opened = on;
    this.goal = null;
    const target = on ? this.full() : (this.last ?? this.rest());
    const buttons = $$(`[aria-controls="${this.el.id}"]`);
    for (const b of buttons) { b.setAttribute('aria-pressed', on); $('span', b).textContent = on ? 'See the surface' : 'See the structure'; }
    this.say(on ? (fine ? 'Press X to close' : 'Tap to close') : this.hint);
    if (speak) live.textContent = on ? 'Structure shown' : 'Surface shown';
    if (!target) return this.hide();
    this.frame.classList.add('on');
    this.cur ??= { x: this.W / 2, y: this.H / 2, w: 0, h: 0 };
    if (still) { Object.assign(this.cur, target); return this.apply(); }
    gsap.to(this.cur, { ...target, duration: 0.85, ease: 'expo.inOut', overwrite: true, onUpdate: () => this.apply() });
  }
  toggle(o) { this.open(!this.opened, o); }
  /** Move to a region by index, for the keyboard. */
  step(n) {
    if (!this.regions.length) return;
    this.i = ((this.i ?? -1) + n + this.regions.length) % this.regions.length;
    const r = this.regions[this.i];
    this.opened && this.open(false);
    this.held = true;
    this.to((this.last = this.fit(r)));
    this.say(r.label);
    live.textContent = r.label;
  }
  refresh() { // after a resize
    if (!this.cur) return;
    this.last = null;
    const r = this.opened ? this.full() : this.rest();
    if (r) { Object.assign(this.cur, r); this.goal = null; this.apply(); } else this.hide();
  }
  listen() {
    const { el, frame } = this;
    let from = null, moved = false;
    if (fine) {
      const follow = (e) => {
        if (this.opened || this.locked) return;
        this.held = this.over = true;
        const p = this.local(e), r = this.hit(p);
        this.last = r ? this.fit(r, p) : this.around(p);
        this.to(this.last);
        this.say(r ? r.label : 'Click to open');
      };
      el.addEventListener('pointermove', follow);
      el.addEventListener('pointerleave', () => { this.over = this.held = false; this.last = null; if (!this.opened && !this.locked) { this.to(this.rest()); this.say(this.label?.() ?? this.hint); } });
      el.addEventListener('click', (e) => { if (!e.target.closest('a, button')) this.toggle(); });
    }
    frame.addEventListener('pointerdown', (e) => {
      if (this.opened || e.pointerType === 'mouse') return;
      frame.setPointerCapture(e.pointerId);
      const p = this.local(e); from = { dx: p.x - this.cur.x, dy: p.y - this.cur.y }; moved = false;
      gsap.killTweensOf(this.cur); this.held = true;
    });
    frame.addEventListener('pointermove', (e) => {
      if (!from) return;
      moved = true;
      const p = this.local(e), { w, h } = this.cur;
      this.speed = 26;
      const floor = phone.matches && el.id === 'x-igri' ? this.H * 0.838 - 46 : this.H; // that screen is cropped on phones
      this.to((this.last = { x: clamp(0, this.W - w, p.x - from.dx), y: clamp(0, floor - h, p.y - from.dy), w, h }));
      this.say(this.hit({ x: this.last.x + w / 2, y: this.last.y + h / 2 })?.label ?? 'Drag me');
    });
    const drop = () => { from = null; this.speed = undefined; };
    frame.addEventListener('pointerup', drop);
    frame.addEventListener('pointercancel', drop);
    frame.addEventListener('click', (e) => { e.stopPropagation(); if (moved) { moved = false; return; } this.toggle({ speak: true }); });
    frame.addEventListener('focus', () => { if (frame.matches(':focus-visible') && !this.cur) this.step(1); });
    frame.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (d) { e.preventDefault(); this.step(d); }
    });
  }
}
Inspector.all = [];
gsap.ticker.add((t, ms) => { for (const i of Inspector.all) i.tick(Math.min(ms, 50) / 1000); });

/* ---------- Hero: the name, solid and constructed ---------- */

const hero = $('.hero');
const [solidSvg, planSvg] = $$('.name', hero);
const H = { words: [], guides: svg('g', { class: 'guide' }, planSvg), names: svg('g', { class: 'guide' }), clips: svg('defs', {}, solidSvg), clips2: svg('defs', {}, planSvg) };
let scripts = 0; // 0 Latin, 1 Devanagari, animated in between

function setHero() {
  const W = hero.offsetWidth, HH = hero.offsetHeight, small = W < HH * 0.85; // portrait screens get three lines
  const nav = parseFloat(getComputedStyle(root).getPropertyValue('--nav')), pad = phone.matches ? 16 : clamp(16, 32, W * 0.017), wide = W - pad * 2;
  const lines = small ? [['Gaurav', 'गौरव'], ['Raj', 'राज'], ['Gurjar', 'गुर्जर']] : [['Gaurav', 'गौरव'], ['Raj Gurjar', 'राज गुर्जर']];
  const foot = small ? 300 : clamp(236, 310, HH * 0.27), room = HH - nav - 18 - foot;
  const pitch = small ? 0.79 : 0.76;
  const fs = Math.min(room / (0.64 + pitch * (lines.length - 1) + (small ? 0.12 : 0.2)), wide / Math.max(...lines.map(([l]) => inkWidth(l, 75, 1))));
  const first = nav + 18 + fs * 0.64;
  if (H.key !== lines.length) {
    H.key = lines.length;
    for (const w of H.words) w.gs.forEach((g) => g.remove());
    H.clips.replaceChildren(); H.clips2.replaceChildren();
    H.words = lines.map((pair, i) => {
      const rects = [H.clips, H.clips2].map((d, k) => svg('rect', { x: 0, width: '100%' }, svg('clipPath', { id: `line-${k}-${i}` }, d)));
      const gs = [solidSvg, planSvg].map((s, k) => svg('g', { 'clip-path': `url(#line-${k}-${i})` }, s));
      const parts = pair.map((t) => { const inner = gs.map((g) => svg('g', {}, g)); return { t, inner, word: new Word(t, inner[0], inner[1]) }; });
      return { gs, rects, parts, k: scripts };
    });
  }
  H.words.forEach((l, i) => {
    const y = first + i * pitch * fs, raj = small && i === 1;
    const target = raj ? wide * 0.5 : wide;
    const dfs = fs * (small ? 0.86 : i ? 0.9 : 0.82);
    l.fit = [
      { fs, y, w: solve(lines[i][0], target, fs) },
      { fs: dfs, y: i ? y : y + fs * 0.1, w: solve(lines[i][1], target, dfs) },
    ];
    l.x = pad;
    l.top = i ? y - fs * 0.86 : 0;
    l.travel = fs * 1.35;
    l.rects.forEach((r) => { r.setAttribute('y', l.top.toFixed(1)); r.setAttribute('height', (y + fs * 0.36 - l.top).toFixed(1)); });
  });
  const last = first + (lines.length - 1) * pitch * fs, m = metric(fs);
  H.guides.innerHTML = H.words.map((l) => {
    const y = l.fit[0].y;
    return `<path d="M0 ${y}H${W}M0 ${y - m.x}H${W}M0 ${y - m.cap}H${W}"/>`;
  }).join('');
  H.names.innerHTML = H.words.map((l) => {
    const y = l.fit[0].y;
    return `<text x="${W - pad - 62}" y="${y - 5}">baseline</text><text x="${W - pad - 62}" y="${y - m.x - 5}">x-height</text>`;
  }).join('');
  const set = (k, v) => hero.style.setProperty(k, px(v));
  if (small) {
    const raj = H.words[1];
    set('--rx', pad + wide * 0.5 + 18); set('--ry', raj.fit[0].y - m.cap + 2);
    const ly = last + fs * 0.12 + 58, sy = ly + $('.lead', hero).offsetHeight + 14; // the inspector's label hangs in the gap
    set('--ly', ly); set('--sy', sy);
    root.style.setProperty('--peek', px(clamp(100, 420, HH - sy - 66)));
  } else {
    set('--rx', pad); set('--ry', HH - foot + 26); set('--ly', HH - foot + 26 + clamp(32, 66, W * 0.035) + 14); set('--sy', HH - 66);
  }
  planSvg.append(H.names); // labels stay on top of the letters
  drawHero();
}
function drawHero(o = {}) {
  H.words.forEach((l) => {
    l.parts.forEach((p, s) => {
      const off = s === 0 ? -l.k : 1 - l.k, hidden = Math.abs(off) > 0.999, f = l.fit[s];
      p.inner.forEach((g) => { g.style.display = hidden ? 'none' : ''; g.style.transform = `translateY(${px(off * l.travel)})`; });
      if (!hidden) p.word.render({ x: l.x, y: f.y, fs: f.fs, w: gsap.utils.interpolate(f.w, 75, clamp(0, 1, Math.abs(off) * 1.25)), ...o });
    });
  });
  heroRegions();
}
function heroRegions() {
  if (!inspect.hero) return;
  inspect.hero.regions = H.words.flatMap((l) => {
    const s = l.k > 0.5 ? 1 : 0, p = l.parts[s], f = l.fit[s];
    return p.word.boxes.filter((b) => b.w > 1).map((b) => {
      const tall = f.fs * (s ? 0.9 : 0.72), low = /:(j|uni0941)$/.test(b.key) ? 0.22 : 0.09;
      return { x: b.x, w: b.w, y: Math.max(0, f.y - tall), h: tall + f.fs * low, label: `${b.points} points` };
    });
  });
}
function swap(to) {
  if (to === scripts) return;
  scripts = to;
  const b = $('.swap'), text = to ? ['en', 'Gaurav Raj Gurjar', 'Show my name in Latin letters'] : ['hi', 'गौरव राज गुर्जर', 'Show my name in Devanagari'];
  b.firstElementChild.lang = text[0]; b.firstElementChild.textContent = text[1]; b.lastElementChild.textContent = text[2];
  b.classList.toggle('deva', !!to); b.setAttribute('aria-pressed', !!to);
  if (still) { H.words.forEach((l) => (l.k = to)); return drawHero(), inspect.hero.refresh(); }
  gsap.to(H.words, { k: to, duration: 1.15, ease: 'expo.inOut', stagger: 0.08, overwrite: true, onUpdate: drawHero, onComplete: () => { if (!inspect.hero.held && !inspect.hero.opened) inspect.hero.to(inspect.hero.rest()); } });
}

/* ---------- Structure drawings ---------- */

let times = { wakeTime: '05:15', leaveHomeTime: '08:30', returnHomeTime: '20:30', bedTime: '22:30' };
const inspect = {};
function drawTrace(el) {
  const t = traces[(phone.matches && el.dataset.traceTall) || el.dataset.trace];
  $('.structure', el).innerHTML = `<svg viewBox="0 0 ${t.w} ${t.h}" preserveAspectRatio="none">${t.svg(generateSchedule(times))}</svg>`;
  return t;
}
function setShot(ins) {
  const t = drawTrace(ins.el), s = ins.W / t.w;
  ins.regions = t.regions.map((r) => ({ ...r, x: r.x * s, y: r.y * s, w: r.w * s, h: r.h * s }));
}
const byId = (ins, id) => ins.regions.find((r) => r.id === id);

function setup() {
  const letter = () => { const r = inspect.hero.regions; return inspect.hero.fit(r[H.key === 3 ? 13 : 4] ?? r[1]); };
  inspect.hero = new Inspector(hero, { rest: letter, hint: fine ? 'Move me' : 'Drag me' });
  heroRegions();
  const touchRest = (ins, y) => () => (fine ? null : { x: ins.W * 0.06, y: ins.H * y, w: ins.W * 0.72, h: Math.min(ins.H * 0.24, 230) });
  const make = (id, y, rest) => { const i = (inspect[id] = new Inspector($(`#x-${id}`), { hint: fine ? 'Move me' : 'Drag me', rest: () => (rest ? rest(i) : null) ?? touchRest(i, y)() })); setShot(i); if (!fine || still) i.to(still ? i.fit(i.regions[1]) : i.rest()); return i; };
  make('igri', 0.42, (i) => i.auto?.());
  make('winter', 0.3, (i) => (still || !fine ? null : i.fit(i.regions[2])));
  make('med', 0.24, (i) => (still || !fine ? null : i.fit(i.regions[1])));
  if (still) for (const id of ['igri', 'winter', 'med']) { const i = inspect[id]; i.rest = () => i.fit(i.regions[1]); }
  $$('.build-shot').forEach(drawTrace);
}

/* ---------- Words that are half built, and the footer ---------- */

const halves = $$('.half').map((s, i) => {
  const text = s.dataset.word, plan = svg('g', {}, s);
  const rect = svg('rect', { x: 0, width: '100%' }, svg('clipPath', { id: `half-${i}` }, svg('defs', {}, s)));
  const solid = svg('g', { class: 'solid', 'clip-path': `url(#half-${i})` });
  s.insertBefore(solid, plan);
  return { s, text, rect, word: new Word(text, solid, plan), level: still ? 0.5 : 0 };
});
function setHalves() {
  for (const h of halves) {
    const W = h.s.parentElement.clientWidth, fs = Math.min(W / inkWidth(h.text, phone.matches ? 75 : 100, 1), innerHeight * 0.62);
    const top = 0.7 * fs;
    Object.assign(h, { fs, H: top + fs * 0.12 });
    h.s.setAttribute('viewBox', `0 0 ${W} ${h.H}`); h.s.style.height = px(h.H);
    h.word.render({ x: 2, y: top, fs, w: solve(h.text, W - 4, fs) });
    fillHalf(h);
  }
}
function fillHalf(h) { const top = h.fs * 0.7 - h.fs * 0.66 * h.level; h.rect.setAttribute('y', px(top).replace('px', '')); h.rect.setAttribute('height', Math.max(0, h.H - top).toFixed(1)); }

const foot = { el: $('.foot'), plan: $('.foot .plan'), solid: $('.foot .solid'), words: [] };
function setFoot() {
  const W = foot.el.clientWidth, HH = foot.el.offsetHeight, small = W < HH * 0.85, pad = phone.matches ? 16 : clamp(16, 32, W * 0.017), wide = W - pad * 2;
  const lines = small ? ['Gaurav', 'Raj', 'Gurjar'] : ['Gaurav', 'Raj Gurjar'];
  foot.plan.replaceChildren(); foot.solid.replaceChildren();
  const fs = Math.min(small ? (HH - (phone.matches ? 400 : 250)) / 2.4 : (HH - 230) / 1.6, wide / Math.max(...lines.map((l) => inkWidth(l, 75, 1))));
  lines.forEach((t, i) => {
    const y = HH - fs * 0.24 - (lines.length - 1 - i) * fs * (small ? 0.79 : 0.76);
    const m = metric(fs);
    svg('path', { class: 'bearing', d: `M0 ${y}H${W}M0 ${y - m.x}H${W}M0 ${y - m.cap}H${W}`, stroke: '#141412', opacity: 0.5 }, foot.plan);
    new Word(t, foot.solid, foot.plan).render({ x: pad, y, fs, w: solve(t, wide, fs) });
  });
}

/* ---------- Product controls ---------- */

const hhmm = (m) => `${String(Math.floor((m % 1440) / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const form = $('.times');
const readTimes = () => {
  for (const i of $$('input', form)) {
    times[i.name] = hhmm(+i.value);
    const h = Math.floor(i.value / 60);
    const label = `${h % 12 || 12}:${String(i.value % 60).padStart(2, '0')} ${h % 24 < 12 ? 'AM' : 'PM'}`;
    i.parentElement.querySelector('output').textContent = label;
    i.setAttribute('aria-valuetext', label);
  }
};
readTimes();
form.addEventListener('input', () => { readTimes(); drawTrace(inspect.winter.el); inspect.winter.open(true); });

const SAMPLE = 'Sample Clinic Dr. A Example Date 1 January Rx Paracetamol 500 mg twice a day';
const conf = $('#conf'), track = $('.gate-track');
const setGate = () => {
  const { stop } = gate(SAMPLE, conf.value / 100), pass = stop === null;
  track.style.setProperty('--v', `${conf.value}%`);
  $('b', track).textContent = `${Math.round(conf.value)}% sure`;
  track.classList.toggle('pass', pass);
  for (const b of $$('.gate-out b')) b.classList.toggle('is', (b.dataset.r === 'copy') === pass);
  conf.setAttribute('aria-valuetext', `${conf.value}% sure. ${pass ? 'Typed copy' : 'A person checks it'}`);
};
let gateTween;
conf.addEventListener('input', () => { gateTween?.kill(); setGate(); });
setGate();

let rowTimer; // rows differ a little in height
for (const b of $$('.row button')) {
  const pick = () => { clearTimeout(rowTimer); rowTimer = setTimeout(() => ScrollTrigger.refresh(), 700); for (const r of $$('.row')) { const on = r.contains(b); r.classList.toggle('open', on); $('button', r).setAttribute('aria-expanded', on); } };
  b.addEventListener('click', pick);
  b.addEventListener('focus', () => b.matches(':focus-visible') && pick());
  if (fine) b.addEventListener('pointerenter', pick);
}

let toastTimer;
for (const b of $$('[data-later]')) b.addEventListener('click', () => {
  const t = $('.toast'); t.textContent = 'This page gets built once you choose a direction.'; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 4000);
});

/* ---------- Navigation ---------- */

const bar = $('.bar'), grounds = $$('[data-ground]').filter((e) => e !== bar);
const under = new Set();
const spy = () => new IntersectionObserver((es) => {
  for (const e of es) under[e.isIntersecting ? 'add' : 'delete'](e.target);
  const top = grounds.filter((g) => under.has(g)).pop();
  if (!top) return;
  bar.dataset.ground = top === foot.el && foot.poured ? 'orange' : top.dataset.ground;
  for (const a of $$('.links a')) a.hash === `#${top.dataset.nav}` ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
}, { rootMargin: `-40px 0px ${-(innerHeight - 42)}px 0px` });
let io;
const watch = () => { io?.disconnect(); under.clear(); io = spy(); grounds.forEach((g) => io.observe(g)); };

const menu = $('.menu');
const wave = (level, W, HH, amp) => { // hard-edged liquid line, level 0 (empty) to 1 (full)
  const y0 = HH * (1 - level), pts = [];
  for (let i = 0; i <= 28; i++) { const t = i / 28; pts.push(`${(t * W).toFixed(1)} ${(y0 + Math.sin(t * 7 + level * 9) * amp + Math.sin(t * 15 - level * 13) * amp * 0.4).toFixed(1)}`); }
  return pts;
};
const pour = (el, dir, done) => {
  const s = { l: dir ? 0 : 1 };
  gsap.to(s, { l: dir ? 1 : 0, duration: dir ? 0.7 : 0.45, ease: dir ? 'power3.inOut' : 'power3.in', onUpdate() {
    const amp = Math.sin(Math.PI * s.l) * 26;
    el.style.clipPath = `path("M${wave(s.l * 1.08 - 0.04, innerWidth, innerHeight, amp).join('L')}L${innerWidth} ${innerHeight + 60}L0 ${innerHeight + 60}Z")`;
  }, onComplete() { el.style.clipPath = ''; done?.(); } });
};
$('.menu-open').addEventListener('click', () => {
  menu.showModal();
  if (still) return;
  pour(menu, true);
  gsap.fromTo($$('nav a', menu), { fontVariationSettings: "'wdth' 75", xPercent: -30, opacity: 0 }, { fontVariationSettings: "'wdth' 100", xPercent: 0, opacity: 1, duration: 0.8, ease: 'expo.out', stagger: 0.05, delay: 0.25, clearProps: 'transform,opacity' });
});
const closeMenu = (then) => { if (still) { menu.close(); then?.(); } else pour(menu, false, () => { menu.close(); then?.(); }); };
$('.menu-close').addEventListener('click', () => closeMenu());
menu.addEventListener('cancel', (e) => { e.preventDefault(); closeMenu(); });

let lenis;
if (!still && fine) {
  lenis = new Lenis({ lerp: 0.12 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
const go = (hash, jump = still) => {
  const el = $(hash);
  const y = Math.round(el.getBoundingClientRect().top + scrollY + (el.classList.contains('wipe') && !still ? innerHeight * 0.02 : 0));
  lenis ? lenis.scrollTo(y, { duration: 1.2, immediate: jump }) : scrollTo({ top: y, behavior: jump ? 'auto' : 'smooth' });
  el.tabIndex = -1; el.focus({ preventScroll: true }); history.replaceState(null, '', location.pathname + location.search + hash);
};
for (const a of $$('a[href^="#"]')) a.addEventListener('click', (e) => { e.preventDefault(); if (!menu.open) return go(a.hash); go(a.hash, true); closeMenu(() => $(a.hash).focus({ preventScroll: true })); /* travel behind the menu, then lift it */ });

for (const b of $$('.toggle')) {
  const ins = () => Inspector.all.find((i) => i.el.id === b.getAttribute('aria-controls'));
  let byFocus = false;
  b.addEventListener('focus', () => { if (b.matches(':focus-visible') && !ins().opened) { byFocus = true; ins().open(true, { speak: true }); } });
  b.addEventListener('blur', () => { if (byFocus) ins().open(false); byFocus = false; });
  b.addEventListener('click', () => { byFocus = false; ins().toggle({ speak: true }); });
}
addEventListener('keydown', (e) => {
  if (menu.open || e.metaKey || e.ctrlKey || e.altKey) return;
  const target = Inspector.all.find((i) => i.over) ?? Inspector.all.find((i) => i.el.contains(document.activeElement)) ??
    Inspector.all.map((i) => { const b = i.el.getBoundingClientRect(); return [i, Math.min(b.bottom, innerHeight) - Math.max(b.top, 0)]; }).sort((a, b) => b[1] - a[1])[0][0];
  if (e.key.toLowerCase() === 'x') target.toggle({ speak: true });
  if (e.key === 'Escape') for (const i of Inspector.all) if (i.opened) i.open(false, { speak: true });
});
$('.swap').addEventListener('click', () => swap(scripts ? 0 : 1));

/* ---------- Choreography ---------- */

function enter() {
  const ins = inspect.hero, W = hero.offsetWidth, HH = hero.offsetHeight, s = { grow: 0, plotted: 0, level: 0 };
  const outlines = H.words.flatMap((l) => l.parts[0].word.lines), units = $$('.units, .guide', planSvg);
  const box = ins.rest();
  ins.locked = true;
  ins.plan.style.clipPath = 'inset(0)';
  gsap.set(outlines, { strokeDasharray: 1, strokeDashoffset: 1, fillOpacity: 0 });
  const clip = () => {
    const amp = Math.sin(Math.PI * s.level) * HH * 0.035, line = wave(s.level * 1.1 - 0.05, W, HH, amp);
    const b = box, hole = `M${b.x} ${b.y}v${b.h}h${b.w}v${-b.h}Z`;
    ins.plan.style.clipPath = `path("M0 -80L${line.join('L')}L${W} -80Z${s.level > 0.1 ? hole : ''}")`;
  };
  return gsap.timeline({ onComplete() {
    ins.locked = false; ins.cur = { ...box }; ins.frame.classList.add('on'); ins.apply();
    gsap.set(outlines, { clearProps: 'all' });
    if (!fine) pass();
  } })
    .to(s, { plotted: 1, duration: 0.5, ease: 'none', onUpdate: () => drawHero(s) }, 0)
    .to(s, { grow: 1, duration: 0.55, ease: 'power3.out', onUpdate: () => drawHero(s) }, 0.25)
    .to(outlines, { strokeDashoffset: 0, duration: 0.75, ease: 'power2.inOut', stagger: 0.02 }, 0.15)
    .from(units, { opacity: 0, duration: 0.3 }, 0.5)
    .from($$('.structure .role, .structure .lead, .swap', hero), { opacity: 0, duration: 0.3, stagger: 0.08 }, 0.4)
    .to(s, { level: 1, duration: 0.95, ease: 'power2.inOut', onUpdate: clip }, 0.95)
    .to(outlines, { fillOpacity: 1, duration: 0.2 }, 1.5)
    .add(() => { ins.cur = { ...box }; ins.frame.classList.add('on'); const f = ins.frame.style; f.transform = `translate(${px(box.x)},${px(box.y)})`; f.width = px(box.w); f.height = px(box.h); }, 1.6)
    .from(ins.tag, { scaleX: 0, transformOrigin: '0 0', duration: 0.4, ease: 'expo.out' }, 1.65);
}
function pass() { // touch: one slow pass over the name, then it waits to be dragged
  const ins = inspect.hero, stops = [0, 6, 9, 10, 11, 13].map((i) => ins.regions[i]).filter(Boolean);
  const tl = gsap.timeline();
  stops.forEach((r) => tl.add(() => { if (!ins.held && !ins.opened) { ins.speed = 5; ins.to(ins.fit(r)); } }, '+=0.55'));
  tl.add(() => { ins.speed = undefined; });
}

function choreograph() {
  // IGRI: its screenshot is already rising in the first screen, then grows to the full width while the ground wipes over.
  const mm = gsap.matchMedia();
  mm.add('(min-width: 768px)', () => {
    const shot = $('#x-igri'), beats = $$('.beats p'), ins = inspect.igri;
    const peek = () => clamp(150, 260, innerHeight * 0.22);
    gsap.fromTo(shot, { scale: 0.5, y: () => -(shot.offsetTop + peek()), transformOrigin: '100% 0' }, { scale: 1, y: 0, ease: 'none', scrollTrigger: { trigger: '.igri', start: 'top bottom', end: 'top top', scrub: true, invalidateOnRefresh: true } });
    gsap.fromTo('.t-igri', { fontVariationSettings: "'wdth' 125" }, { fontVariationSettings: "'wdth' 75", ease: 'none', scrollTrigger: { trigger: '.igri', start: 'top 60%', end: 'top top', scrub: true } });
    const splits = beats.map((p) => SplitText.create(p, { type: 'lines', mask: 'lines', linesClass: 'ln', aria: 'none' }));
    gsap.set(splits.slice(1).flatMap((s) => s.lines), { yPercent: 130 });
    let beat = 0, auto = false;
    const areas = ['filter', 'results', 'access', null];
    ins.auto = () => (ins.running ? (areas[beat] ? ins.fit(byId(ins, areas[beat])) : ins.full()) : null);
    ins.label = () => (ins.running && areas[beat] ? byId(ins, areas[beat]).label : null);
    const set = (n) => {
      if (n === beat) return;
      const dir = n > beat ? 1 : -1;
      gsap.to(splits[beat].lines, { yPercent: -130 * dir, duration: 0.5, ease: 'power3.inOut', stagger: 0.03, overwrite: true });
      gsap.fromTo(splits[n].lines, { yPercent: 130 * dir }, { yPercent: 0, duration: 0.7, ease: 'expo.out', stagger: 0.05, delay: 0.2, overwrite: true });
      beat = n;
      if (n === 3) { if (!ins.opened) { ins.open(true); auto = true; } } else if (auto) { auto = false; ins.held || (ins.last = null); ins.open(false); }
      move();
    };
    const move = () => { if (ins.held || ins.opened) return; ins.speed = 5; ins.to(ins.auto()); ins.say(ins.label() ?? ins.hint); };
    ScrollTrigger.create({ trigger: '.track', start: 'top 12%', end: 'bottom bottom', onToggle: (t) => { ins.running = t.isActive || t.progress === 1; move(); }, onUpdate: (t) => set(Math.min(3, Math.floor(t.progress * 4))) });
    return () => { ins.auto = ins.label = null; splits.forEach((s) => s.revert()); };
  });
  mm.add('(max-width: 767px)', () => {
    gsap.from('.t-igri', { fontVariationSettings: "'wdth' 110", xPercent: 40, ease: 'none', scrollTrigger: { trigger: '.t-igri', start: 'top bottom', end: 'top 55%', scrub: true } });
  });

  // Ground changes: hard edges, a different cut each time.
  const cuts = { '.winter': 'inset(0% 100% 0% 0%)', '.med': 'inset(0% 46% 0% 46%)', '.caps': 'inset(0% 0% 0% 100%)', '.build': 'polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)', '.about': 'inset(0% 12% 0% 80%)' };
  for (const [s, from] of Object.entries(cuts)) if (from.startsWith('inset')) gsap.fromTo(s, { clipPath: from }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none', scrollTrigger: { trigger: s, start: 'top 96%', end: 'top 46%', scrub: true } });
  const steps = [0, 0.22, 0.1, 0.34, 0.16, 0.28]; // Building: six columns drop at their own pace
  const col = { t: 0 }, build = $('.build');
  gsap.to(col, { t: 1, ease: 'none', scrollTrigger: { trigger: build, start: 'top 98%', end: 'top 46%', scrub: true }, onUpdate() {
    const pts = steps.flatMap((s, i) => { const y = (clamp(0, 1, (col.t - s) / (1 - 0.34)) * innerHeight * 1.05).toFixed(0); return [`${(i / 6) * 100}% ${y}px`, `${((i + 1) / 6) * 100}% ${y}px`]; });
    build.style.clipPath = col.t >= 0.999 ? '' : `polygon(0% 0%, ${pts.join(',')}, 100% 0%)`;
  } });
  build.style.clipPath = 'polygon(0 0, 0 0, 0 0)';

  gsap.fromTo('.igri-more img', { clipPath: 'inset(18% 42% 34% 14%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none', scrollTrigger: { trigger: '.igri-more', start: 'top 85%', end: 'top 25%', scrub: true } });
  SplitText.create('.igri-more h3', { type: 'lines', mask: 'lines', linesClass: 'ln', aria: 'none', autoSplit: true, onSplit: (s) => gsap.from(s.lines, { yPercent: 130, duration: 0.9, ease: 'expo.out', stagger: 0.07, scrollTrigger: { trigger: '.igri-more h3', start: 'top 82%' } }) });

  // Winter Arc: the title gains weight, phones travel at their own speeds.
  gsap.fromTo('.t-winter', { fontVariationSettings: "'wght' 100" }, { fontVariationSettings: "'wght' 800", ease: 'none', scrollTrigger: { trigger: '.winter', start: 'top 55%', end: 'top 0%', scrub: true } });
  mm.add('(min-width: 768px)', () => {
    gsap.fromTo('.p-day', { y: 160 }, { y: -90, ease: 'none', scrollTrigger: { trigger: '.winter', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.fromTo('.p-set', { y: 260 }, { y: -40, ease: 'none', scrollTrigger: { trigger: '.winter', start: 'top bottom', end: 'bottom top', scrub: true } });
  });
  ScrollTrigger.create({ trigger: '#x-winter', start: 'top 45%', once: true, onEnter: () => inspect.winter.held || inspect.winter.to(inspect.winter.rest()) });
  ScrollTrigger.create({ trigger: '#x-med', start: 'top 45%', once: true, onEnter: () => inspect.med.held || inspect.med.to(inspect.med.rest()) });

  // MedRead: the title narrows as the screen slides in.
  gsap.fromTo('.t-med', { fontVariationSettings: "'wdth' 75" }, { fontVariationSettings: phone.matches ? "'wdth' 88" : "'wdth' 112", ease: 'none', scrollTrigger: { trigger: '.med', start: 'top 70%', end: 'top 0%', scrub: true } });
  mm.add('(min-width: 768px)', () => { gsap.from('#x-med', { xPercent: -22, ease: 'none', scrollTrigger: { trigger: '#x-med', start: 'top bottom', end: 'top 35%', scrub: true } }); });
  ScrollTrigger.create({ trigger: '.gate-track', start: 'top 75%', once: true, onEnter: () => {
    gateTween = gsap.timeline().to(conf, { value: 91, duration: 1.3, ease: 'power2.inOut', onUpdate: setGate }).to(conf, { value: 68, duration: 1.1, ease: 'power2.inOut', onUpdate: setGate }, '+=0.7');
  } });

  gsap.from('.row', { clipPath: 'inset(0% 100% 0% 0%)', duration: 0.9, ease: 'expo.out', stagger: 0.07, scrollTrigger: { trigger: '.rows', start: 'top 80%' } });
  halves.forEach((h) => gsap.to(h, { level: 0.5, ease: 'none', onUpdate: () => fillHalf(h), scrollTrigger: { trigger: h.s, start: 'top 85%', end: 'top 25%', scrub: true } }));
  gsap.fromTo('.build-shot img', { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: phone.matches ? 'inset(0% 68.75% 0% 0%)' : 'inset(0% 50% 0% 0%)', ease: 'none', scrollTrigger: { trigger: '.build-shot', start: 'top 85%', end: 'top 20%', scrub: true } });
  gsap.fromTo('.deva', { fontVariationSettings: "'wdth' 75" }, { fontVariationSettings: "'wdth' 125", ease: 'none', scrollTrigger: { trigger: '.deva', start: 'top 80%', end: 'top 12%', scrub: true } });
  /* split by lines too, so thin words cannot re-wrap */ SplitText.create('.about h2', { type: 'lines,words', autoSplit: true, onSplit: (s) => gsap.from(s.words, { fontWeight: 200, opacity: 0.35, ease: 'none', stagger: 0.1, scrollTrigger: { trigger: '.about h2', start: 'top 96%', end: 'top 56%', scrub: true } }) });
  SplitText.create('.contact h2', { type: 'lines', mask: 'lines', linesClass: 'ln', aria: 'none', autoSplit: true, onSplit: (s) => gsap.from(s.lines, { yPercent: 130, duration: 1.1, ease: 'expo.out', stagger: 0.1, scrollTrigger: { trigger: '.contact h2', start: 'top 78%' } }) });

  // Footer: the drawing fills with colour as the page ends.
  const flood = $('.flood'), f = { l: 0 };
  gsap.to(f, { l: 1, ease: 'none', scrollTrigger: { trigger: '.foot', start: 'top 42%', end: 'bottom bottom', scrub: true }, onUpdate() {
    const W = foot.el.offsetWidth, HH = foot.el.offsetHeight;
    flood.style.clipPath = `path("M${wave(f.l * 1.1 - 0.05, W, HH, Math.sin(Math.PI * f.l) * 22).join('L')}L${W} ${HH + 60}L0 ${HH + 60}Z")`;
    foot.poured = f.l > 0.93;
    if (under.has(foot.el)) bar.dataset.ground = foot.poured ? 'orange' : 'frost';
  } });

  // The name changes script as the hero leaves, and changes back on return.
  ScrollTrigger.create({ start: () => innerHeight * 0.1, end: 'max', onEnter: () => swap(1), onLeaveBack: () => swap(0) });
}

/* ---------- Start ---------- */

if (!still) for (const s of ['.winter', '.med', '.caps', '.build', '.about']) { const el = $(s); el.classList.add('wipe'); el.previousElementSibling.classList.add('pre-wipe'); }

await Promise.race([Promise.all([document.fonts.load('800 40px Anek'), document.fonts.load('800 40px "Anek Deva"', 'गौरव')]), new Promise((r) => setTimeout(r, 1200))]);
setHero();
setup();
setHalves();
setFoot();
watch();
if (still) { foot.poured = true; $('.flood').style.clipPath = 'none'; inspect.hero.to(inspect.hero.rest()); } else {
  choreograph();
  if (scrollY < innerHeight * 0.1) enter(); else inspect.hero.to(inspect.hero.rest());
}
let width = innerWidth, timer;
addEventListener('resize', () => {
  if (innerWidth === width && !fine) return; // phone address bar
  width = innerWidth;
  clearTimeout(timer);
  timer = setTimeout(() => { setHero(); for (const k of ['igri', 'winter', 'med']) setShot(inspect[k]); $$('.build-shot').forEach(drawTrace); setHalves(); setFoot(); watch(); Inspector.all.forEach((i) => i.refresh()); ScrollTrigger.refresh(); }, 150);
});
