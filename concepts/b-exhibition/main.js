// The walk: builds the rooms from scene.js, moves the eye with the scroll position, and keeps the floor plan honest.
import { desktop, phone, heading, C } from './scene.js';
import { layoutDay, layoutBench } from './exhibits.js';

const { gsap, ScrollTrigger, SplitText, Lenis } = window;
gsap.registerPlugin(ScrollTrigger, SplitText);
const root = document.documentElement, mode = root.dataset.mode;
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const stage = $('.stage'), lens = $('.lens'), world = $('.world'), main = $('#walk'), video = $('.phone video');
const COLOURS = { hall: C.pink, igri: '#2E5BE6', winter: C.amber, medread: '#E03A86', shop: C.ply, exit: '#E23A2C' };

let go = null; // walk to a stop, set below when there is a building

await Promise.race([document.fonts.load('900 100px "Cabinet Grotesk"').then(() => document.fonts.ready), new Promise((r) => setTimeout(r, 1200))]);

if (mode) await building(mode === 'd' ? desktop() : phone(), mode === 'd');
else flat();
layoutDay(); layoutBench();
menu();

function flat() {
  // Someone who asked for less motion can still press play on nothing: the poster frame is the finished state.
  addEventListener('resize', () => { layoutDay(); layoutBench(); });
}

async function building(scene, wide) {
  const { stops, boards, rooms } = scene;
  let W, H, P, main0, unit; // px sizes, see scene.js
  const planes = [], shells = {};
  const roomNames = rooms.filter((r) => !/^j\d/.test(r));
  const homeOf = (r) => (/^j\d/.test(r) ? roomNames[+r[1] - 1] : r);

  // ---------------------------------------------------------------- build
  // Surfaces are canvases painted once at a size we choose. The compositor only ever moves finished pictures, so walking costs no repainting.
  const styles = getComputedStyle(root), pictures = {};
  const load = async (key, src) => { const img = new Image(); img.src = src; await img.decode(); pictures[key] = await createImageBitmap(img); };
  const jobs = [load('ply', 'light/ply.webp'), load('concrete', 'light/concrete.webp')];
  for (const p of scene.planes) if (!p.emit) {
    const states = p.room === 'hall' ? ['', '-s0', '-s1', '-s2', '-s3', '-s4'] : [''];
    for (const s of states) for (const k of p.paint ? ['', '-paint'] : ['']) { const url = styles.getPropertyValue(`--l-${p.id}${k}${s}`).match(/url\("?(.*?)"?\)/)?.[1]; if (url) jobs.push(load(p.id + k + s, url)); }
  }
  await Promise.allSettled(jobs);
  const texture = (p) => (/^shop-(?!floor|ceil)|^j4-(?!sill)/.test(p.id) ? 'ply' : /-floor$/.test(p.id) ? 'concrete' : '');
  function paint(p, state = '') {
    const { w, h, w0, h0, g } = p.size, c = p.node, x = c.getContext('2d'), kx = c.width / w, ky = c.height / h;
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.imageSmoothingQuality = 'high'; x.fillStyle = p.col; x.fillRect(0, 0, c.width, c.height);
    const light = pictures[p.id + state]; if (light) x.drawImage(light, 0, 0, c.width, c.height);
    const tex = pictures[texture(p)];
    if (tex) {
      const tile = P * (texture(p) === 'ply' ? .34 : .6), pattern = x.createPattern(tex, 'repeat'), sheet = P * .62;
      pattern.setTransform(new DOMMatrix().scale(tile / tex.width * kx, tile / tex.height * ky));
      x.globalCompositeOperation = 'multiply'; x.fillStyle = pattern; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'source-over';
      if (/^shop-(left|right|far|near)$/.test(p.id)) { x.fillStyle = 'rgb(90 58 18 / .75)'; for (let i = sheet; i < w; i += sheet) x.fillRect(i * kx, 0, 3 * kx, c.height); }
    }
    for (const t of p.words) {
      const sx = (t.u1 - t.u0) * w0 / t.ink, sy = (t.v1 - t.v0) * h0 / t.cap, ox = g + t.u0 * w0 - t.left * sx, oy = g + t.v1 * h0;
      const pic = pictures[`${p.id}-paint${state}`], fill = x.createPattern(pic, 'no-repeat');
      x.setTransform(sx * kx, 0, 0, sy * ky, ox * kx, oy * ky);
      fill.setTransform(new DOMMatrix().scale(1 / (sx * kx), 1 / (sy * ky)).translate(-ox * kx, -oy * ky).scale(c.width / pic.width, c.height / pic.height));
      x.font = '900 100px "Cabinet Grotesk"'; x.fillStyle = fill; x.fillText(t.text, 0, 0); x.setTransform(1, 0, 0, 1, 0, 0);
    }
    if (p.door) x.clearRect((p.door.a * w0 + g) * kx, (p.door.t * h0 + g) * ky, (p.door.b - p.door.a) * w0 * kx, c.height);
  }
  for (const name of roomNames) { const s = shells[name] = document.createElement('div'); s.className = 'shell'; s.ariaHidden = 'true'; document.getElementById(name).prepend(s); }
  for (const p of scene.planes) {
    const node = document.createElement(p.emit ? 'div' : 'canvas');
    node.className = p.emit ? 'plane lamp' : 'plane'; node.dataset.id = p.id;
    shells[homeOf(p.room)].append(node); planes.push({ ...p, node, words: [] });
  }
  const words = wide ? {
    'hall-left': [['GAURAV', .582, .985, .2177, .5]], 'hall-far': [['RAJ', .15, .85, .2177, .5]], 'hall-right': [['GURJAR', .015, .4, .2177, .5]],
    'igri-left': [['IGRI', .47, .995, .235, .98]], 'exit-left': [['GRG', .07, .985, .22, .98]],
    'medread-right': [['MedRead', .05, .8, .12, .5]],
  } : {
    'hall-left': [['G', .872, .985, 0.125, 0.2535], ['G', .872, .985, 0.4236, 0.5521]], 'hall-right': [['V', .015, .128, 0.125, 0.2535], ['R', .015, .128, 0.4236, 0.5521]],
    'hall-far': [['AURA', .03, .97, 0.125, 0.2535], ['RAJ', .13, .87, 0.2743, 0.4028], ['URJA', .03, .97, 0.4236, 0.5521]],
  };
  const ruler = document.createElement('canvas').getContext('2d'); ruler.font = '900 100px "Cabinet Grotesk"';
  for (const p of planes) for (const [text, u0, u1, v0, v1] of words[p.id] ?? []) {
    const m = ruler.measureText(text);
    p.words.push({ text, u0, u1, v0, v1, left: -m.actualBoundingBoxLeft, ink: m.actualBoundingBoxLeft + m.actualBoundingBoxRight, cap: ruler.measureText('H').actualBoundingBoxAscent });
  }
  const items = Object.entries(boards).map(([id, b]) => ({ id, ...b, node: $(`[data-board="${id}"]`), stop: stops.findIndex((s) => s.id === b.at) }));
  for (const n of $$('.board', world)) if (!items.some((b) => b.node === n)) n.remove(); // not hung in this building

  const m3 = (a) => `matrix3d(${a.map((n) => +n.toFixed(6)).join(',')})`;
  const vec = ([x, y, f]) => [x * P, y * H, -f * P];
  const len = (a) => Math.hypot(...a);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  // The first two rooms are painted straight away, the rest one wall at a time in the pauses that follow, or when you get there first.
  const painted = new Set(), shown = [];
  const once = (p) => { if (!p.emit && !painted.has(p)) { painted.add(p); paint(p); } };
  const ensure = (room) => planes.forEach((p) => homeOf(p.room) === room && once(p));

  function layout() {
    W = stage.clientWidth; H = stage.clientHeight;
    P = wide ? Math.round(Math.min(W * .8, H * 1.3)) : Math.round(Math.min(W * 1.5, H * .95));
    root.style.fontSize = `${wide ? 16 * clamp(Math.min(P / 1152, H / 900), .82, 1.5) : 16 * clamp(Math.min(P / 585, (H - 130) / 624), .84, 1.6)}px`;
    lens.style.perspective = `${P}px`; lens.style.perspectiveOrigin = `${Math.floor(W / 2)}px ${Math.floor(H / 2)}px`;
    world.style.left = `${Math.floor(W / 2)}px`; world.style.top = `${Math.floor(H / 2)}px`;
    for (const s of stops) { s.px = Math.round(s.x * P); s.pf = Math.round(s.f * P); }
    for (const p of planes) {
      // Every surface runs a little past the corner, behind its neighbour, so no light leaks between two planes.
      const u = vec(p.u), v = vec(p.v), w0 = len(u), h0 = len(v), g = /-(floor|ceil|left|right|far|near)$/.test(p.id) ? 2 : /^j\d-/.test(p.id) ? 1 : .6;
      const U = u.map((n) => n / w0), V = v.map((n) => n / h0), N = cross(U, V), w = w0 + 2 * g, h = h0 + 2 * g, o = vec(p.o).map((n, i) => n - (U[i] + V[i]) * g);
      Object.assign(p.node.style, { width: `${w}px`, height: `${h}px`, transform: m3([...U, 0, ...V, 0, ...N, 0, ...o, 1]) });
      if (p.emit) continue;
      // Bare walls carry only soft light and need very few pixels. Lettering, doorways and wood need enough to stay crisp.
      const dpr = Math.min(devicePixelRatio, 2), r = p.words.length ? (p.room === 'hall' ? .75 + .3 * dpr : .5 * dpr) : p.id.endsWith('-near') ? .5 : p.door || texture(p) === 'ply' ? .4 + .2 * dpr : texture(p) ? .5 : Math.min(1, 380 / Math.max(w, h));
      p.size = { w, h, w0, h0, g }; p.node.width = Math.min(4096, Math.round(w * r)); p.node.height = Math.min(4096, Math.round(h * r));
    }
    painted.clear(); ['hall', 'igri'].forEach(ensure); if (shown.length) shown.forEach((on, i) => on && ensure(roomNames[i]));
    for (const b of items) {
      const s = stops[b.stop], { look, right } = heading(s.yaw), w = 2 * Math.round(b.w * P / 2), h0 = b.hgt ? b.hgt * H : b.img ? Math.round(w * b.img[1] / b.img[0]) : 0;
      b.node.style.width = `${w}px`; b.node.style.setProperty('--dw', `${w}px`); if (h0) b.node.style.height = `${h0}px`;
      const h = h0 || b.node.offsetHeight;
      let x, y, f;
      if (b.x0 !== undefined) { x = Math.round(b.x0 * P); y = Math.round(b.y0 * H); f = Math.round(b.d * P) - 1; }
      else {
        const d = Math.round(b.d * P), dx = Math.round(b.dx * P) - w / 2;
        x = s.px + look[0] * d + right[0] * dx; f = s.pf + look[1] * d + right[1] * dx;
        y = Math.round(b.bottom !== undefined ? b.bottom * H - h : b.y * H - h / 2);
      }
      b.m = [right[0], 0, -right[1], 0, 0, 1, 0, 0, -look[0], 0, look[1], 0, x, y, -f, 1]; b.h = h; b.w0 = w;
      b.mid = [(x + right[0] * w / 2) / P, (f + right[1] * w / 2) / P];
      b.node.style.transform = m3(b.m); b.lift = 0;
    }
    main.style.setProperty('--walk', `${Math.round(H * (total + 1))}px`);
    unit = H; main0 = main.offsetTop;
    layoutDay(); layoutBench();
  }

  // ---------------------------------------------------------------- the route
  // Scroll is measured in screens. Every stop holds still for a while, then the walk to the next one begins.
  const HOLD = wide ? .34 : .3, WALK = wide ? .66 : .5;
  let total = 0;
  stops.forEach((s, i) => { s.from = total; s.hold = (i === 0 ? .06 : HOLD) * (s.live ? 1.25 : 1); total += s.hold; s.to = total; if (i < stops.length - 1) total += WALK * (1 + .18 * s.via.length); });
  const eye = { x: 0, f: 0, yaw: 0, hz: .5, dolly: 0, px: 0, py: 0 };
  const spline = (pts, t) => { // Catmull-Rom through the stop, the via points and the next stop
    const n = pts.length - 1, k = Math.min(n - 1, Math.floor(t * n)), u = t * n - k, g = (i) => pts[clamp(i, 0, n)];
    const c = (a, b, c2, d) => .5 * (2 * b + (c2 - a) * u + (2 * a - 5 * b + 4 * c2 - d) * u * u + (3 * b - a - 3 * c2 + d) * u * u * u);
    return [0, 1].map((j) => c(g(k - 1)[j], g(k)[j], g(k + 1)[j], g(k + 2)[j]));
  };
  function where(s) {
    let i = stops.findIndex((x) => s < x.to); if (i < 0) i = stops.length - 1;
    const b = stops[i], a = stops[i - 1];
    if (s >= b.from || !a) return { i, t: 1, x: b.px, f: b.pf, yaw: b.yaw, hz: b.hz };
    const t = (s - a.to) / (b.from - a.to), e = smooth(t);
    const [x, f] = spline([[a.px, a.pf], ...b.via.map(([vx, vf]) => [vx * P, vf * P]), [b.px, b.pf]], e);
    const turn = smooth(b.live && b.yaw ? clamp((t - .22) / .78) : clamp(t / .72));
    return { i, t, x, f, yaw: mix(a.yaw, b.yaw, turn) + (wide ? 0 : Math.sin(t * Math.PI) * (i % 2 ? 5 : -5)), hz: mix(a.hz, b.hz, e) };
  }

  // ---------------------------------------------------------------- draw
  const state = { s: 0 }; let dirty = true, current = '', now = 0;
  const marker = plan(scene, wide);
  function draw() {
    dirty = false;
    const c = where(state.s), a = c.yaw * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a), f = c.f + eye.dolly * P;
    // Parallax slides the eye sideways and the picture back, so anything at reading distance stays exactly still.
    const ox = Math.round(eye.px), oy = Math.round(eye.py), ex = c.x + cos * ox, ef = f - sin * ox;
    world.style.transform = m3([cos, 0, -sin, 0, 0, 1, 0, 0, sin, 0, cos, 0, -cos * ex + sin * ef, -oy, sin * ex + cos * ef + P, 1]);
    lens.style.transform = `translate(${ox}px,${Math.round((c.hz - .5) * H) + oy}px)`;
    for (const b of items) if (b.fly) {
      let k = 0;
      if (c.t < 1 && c.i === b.stop + 1 && b.fly !== 'in') k = clamp(c.t / .62) ** 2;
      else if (c.i > b.stop + 1 || (c.i === b.stop + 1 && c.t === 1)) k = b.fly === 'in' ? 0 : 1;
      if (b.fly === 'both' || b.fly === 'in') { if (c.i === b.stop && c.t < 1) k = clamp((1 - c.t) / .7) ** 2; else if (c.i < b.stop) k = 1; }
      if (k !== b.lift) { b.lift = k; const m = [...b.m]; m[13] += (b.fly === 'down' ? .75 : -1.35 * b.d) * k * H; b.node.style.transform = m3(m); }
      b.gone = k === 1;
    }
    const fu = f / P, idx = rooms.length && roomNames.findLastIndex((r) => fu >= bounds[r][0]), at = Math.max(0, idx);
    const deep = bounds[roomNames[at]][1] - fu < 1.3;
    roomNames.forEach((r, i) => {
      const on = i === at || i === at + 1 || (deep && i === at + 2) || (i === at - 1 && fu - bounds[roomNames[at]][0] < .9);
      if (on !== shown[i]) { shown[i] = on; if (on) ensure(r); shells[r].classList.toggle('off', !on); }
      for (const b of items) if (b.roomIndex === i) { const off = !on || !!b.gone || (b.mid[0] * P - ex) * sin + (b.mid[1] * P - ef) * cos < .04 * P; // or behind the eye
         if (off !== b.off) { b.off = off; b.node.classList.toggle('off', off); } }
    });
    now = c.t < .5 ? c.i - 1 : c.i;
    marker(roomNames[at], c.x / P, fu, c.yaw);
    if (roomNames[at] !== current) enter(current = roomNames[at]);
    arrive(c.t > .55 ? c.i : c.i - 1);
  }
  const bounds = {};
  for (const r of roomNames) { const fl = scene.planes.find((p) => p.id === `${r}-floor`); bounds[r] = [fl.o[2] + fl.v[2], fl.o[2]]; }
  items.forEach((b) => { b.roomIndex = roomNames.indexOf(b.node.closest('.room').id); });

  function enter(room) {
    if (video) { if (room === 'winter' && !document.hidden) { video.preload = 'auto'; video.play().catch(() => {}); } else video.pause(); }
  }
  document.addEventListener('visibilitychange', () => enter(document.hidden ? '' : current));

  // ---------------------------------------------------------------- lettering that arrives with you, a different way in each room
  const waiting = new Map();
  const reveal = (stop, sel, from) => { const node = $(sel); if (!node) return; const i = stops.findIndex((s) => s.id === stop); const tw = from(node); tw.pause(0); waiting.set(tw, i); };
  function arrive(i) { for (const [tw, k] of waiting) if (i >= k) { waiting.delete(tw); tw.play(); } }
  const split = (n, type) => { // room under the mask, so a "y" or "g" keeps its tail
    const st = SplitText.create(n, { type, mask: type, aria: 'none' });
    for (const m of st.masks) Object.assign(m.style, { paddingBottom: '.2em', marginBottom: '-.2em' });
    return st[type];
  };
  function reveals() {
    reveal('igri', '#h-igri', (n) => gsap.from(split(n, 'chars'), { yPercent: 125, duration: .8, stagger: .07, ease: 'expo.out' }));
    reveal('winter', '#h-winter', (n) => gsap.from(split(n, 'words'), { xPercent: -105, duration: .9, stagger: .12, ease: 'expo.out' }));
    reveal('medread', '#h-medread', (n) => gsap.fromTo(n, { clipPath: 'inset(-10% 100% -10% 0)' }, { clipPath: 'inset(-10% -5% -10% 0)', duration: .9, ease: 'power3.inOut' }));
    reveal('shop', '#h-shop', (n) => gsap.from(split(n, 'chars'), { opacity: 0, duration: .01, stagger: .035 })); // stencilled one letter at a time
    reveal('exit', '.directory ul', (n) => gsap.from(n.children, { rotateX: -88, transformOrigin: '50% 0', transformPerspective: 700, duration: .7, stagger: .09, ease: 'back.out(1.6)' }));
    reveal('contact', '.contact h2', (n) => gsap.from(split(n, 'lines'), { yPercent: 125, duration: .9, stagger: .1, ease: 'expo.out' }));
  }

  // ---------------------------------------------------------------- opening: the lamps come on away from you
  const lamps = planes.filter((p) => p.room === 'hall' && p.emit), lit = planes.filter((p) => p.room === 'hall' && !p.emit);
  function light(n) { // n lamps on
    const tail = n >= lamps.length ? '' : `-s${n}`;
    for (const p of lit) paint(p, tail);
    lamps.forEach((p, i) => p.node.classList.toggle('lit', i < n));
  }
  function opening() {
    const h1 = $('.desk h1'), rest = $$('.desk-row > *');
    if (scrollY > innerHeight * .3 || location.hash) { light(5); root.classList.remove('dark'); return; }
    const lines = split(h1, 'lines');
    light(0);
    const tl = gsap.timeline({ onComplete: () => root.classList.remove('dark') });
    [[.12, 1], [.17, 0], [.24, 1], [.5, 2], [.72, 3], [.92, 4], [.98, 3], [1.04, 4], [1.22, 5]].forEach(([t, n]) => tl.call(light, [n], t));
    tl.fromTo(eye, { dolly: wide ? -.34 : -.2 }, { dolly: 0, duration: 2.1, ease: 'power3.out', onUpdate: () => { dirty = true; } }, 0)
      .from(lines, { yPercent: 125, duration: .7, ease: 'expo.out' }, .45)
      .from(rest, { opacity: 0, y: 14, duration: .5, stagger: .1, ease: 'power2.out' }, .8);
  }

  // ---------------------------------------------------------------- wire up
  layout(); reveals();
  const lenis = matchMedia('(hover: hover) and (pointer: fine)').matches ? new Lenis({ lerp: .1 }) : null;
  if (lenis) { lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0); }
  const track = () => gsap.to(state, { s: total, ease: 'none', onUpdate: () => { dirty = true; }, scrollTrigger: { trigger: main, start: 'top top', end: 'bottom bottom', scrub: lenis ? true : .35 } });
  let walk = track();
  gsap.ticker.add(() => { if (dirty) draw(); });
  ScrollTrigger.create({ trigger: main, start: 'top top', end: () => `+=${innerHeight * .25}`, onLeave: () => $('.hint').classList.add('gone'), onEnterBack: () => $('.hint').classList.remove('gone') });

  ScrollTrigger.create({ trigger: '.plinth', start: 'top 82%', onEnter: () => root.classList.add('leaving'), onLeaveBack: () => root.classList.remove('leaving') });

  if (lenis) {
    const px = gsap.quickTo(eye, 'px', { duration: .9, ease: 'power3.out' }), py = gsap.quickTo(eye, 'py', { duration: .9, ease: 'power3.out', onUpdate: () => { dirty = true; } });
    addEventListener('pointermove', (e) => { px((e.clientX / innerWidth - .5) * W * .055); py((e.clientY / innerHeight - .5) * H * .03); }, { passive: true });
  }

  let lastW = innerWidth;
  addEventListener('resize', () => {
    if (!wide && innerWidth === lastW) return; // the browser bar sliding away is not a resize
    lastW = innerWidth; clearTimeout(resize.t);
    resize.t = setTimeout(() => {
      const next = innerWidth >= 1000 && innerWidth > innerHeight && innerHeight >= 600 ? 'd' : innerWidth < 900 && innerHeight > innerWidth ? 'p' : '';
      if (next !== mode) return location.reload(); // ponytail: a reload swaps buildings; rebuild in place if this ever matters
      const s = state.s; layout(); ScrollTrigger.refresh(); scrollTo(0, main0 + s * unit); dirty = true;
    }, 160);
  });
  const resize = {};

  go = (id, { focus } = {}) => {
    const s = stops.find((x) => x.id === id); if (!s) return;
    const y = main0 + (s === stops[0] ? 0 : (s.from + s.to) / 2) * unit, far = Math.abs(y - scrollY) / unit;
    const done = () => { if (focus) $(focus)?.focus({ preventScroll: true }); };
    if (lenis) lenis.scrollTo(y, { duration: clamp(.9 + far * .28, 1, 3.4), easing: (t) => 1 - (1 - t) ** 3 * (1 + 0 * t), force: true, onComplete: done }); else { scrollTo({ top: y, behavior: 'smooth' }); setTimeout(done, 700); }
  };
  document.addEventListener('focusin', (e) => { // Tab walks you to the exhibit you are about to use
    const board = e.target.closest('.board'); if (!board || !e.target.matches(':focus-visible')) return;
    const b = items.find((x) => x.node === board), s = stops[b.stop];
    if (state.s < s.from - .03 || state.s > s.to + .03) go(s.id);
  });
  const jump = location.hash && stops.find((s) => s.id === location.hash.slice(1));
  draw(); root.classList.add('built'); opening();
  const idle = window.requestIdleCallback ?? ((f) => setTimeout(f, 60)), rest = planes.filter((p) => !p.emit), next = () => { let p; do p = rest.shift(); while (p && painted.has(p)); if (p) { once(p); idle(next); } };
  setTimeout(next, 2200);
  setTimeout(() => { for (const img of $$('img', world)) { img.loading = 'eager'; img.decode().catch(() => {}); } }, 1800); // ready before you reach the next door
  if (jump) requestAnimationFrame(() => scrollTo(0, main0 + (jump.from + jump.to) / 2 * unit));
  window.__walk = { stops, state, get total() { return total; }, y: (id) => { const s = stops.find((x) => x.id === id); return main0 + (s.from + s.to) / 2 * unit; } }; // for the capture script
}

// ---------------------------------------------------------------- floor plan
function plan(scene, wide) {
  const svg = $('.plan svg'), map = $('.plan-map'), NS = 'http://www.w3.org/2000/svg', links = $$('.plan-map a'), label = $('.plan-now span');
  const floors = scene.planes.filter((p) => p.id.endsWith('-floor')).map((p) => ({ room: p.room, x: p.o[0], w: p.u[0], f0: p.o[2] + p.v[2], f1: p.o[2] }));
  const sills = scene.planes.filter((p) => p.id.endsWith('-sill')).map((p) => ({ x: p.o[0], w: p.u[0], f0: p.o[2] + p.v[2], f1: p.o[2] }));
  const fMin = floors[0].f0, fMax = floors.at(-1).f1, xs = floors.flatMap((r) => [r.x, r.x + r.w]), x0 = Math.min(...xs), x1 = Math.max(...xs);
  const bw = wide ? 300 : 92, bh = wide ? 98 : 30, k = Math.min(bw / (fMax - fMin), bh / (x1 - x0)), ky = wide ? k : 14, X = (f) => (f - fMin) * k, Y = (x) => (x - x0) * ky + (bh - (x1 - x0) * ky) / 2; // the phone building is one straight line, so its strip is drawn wider than true
  svg.setAttribute('viewBox', `0 0 ${bw} ${bh}`);
  const make = (tag, attrs, to = svg) => { const n = document.createElementNS(NS, tag); for (const a in attrs) n.setAttribute(a, attrs[a]); to.append(n); return n; };
  const groups = {};
  for (const r of floors) { const g = groups[r.room] = make('g', {}); make('rect', { class: 'r', x: X(r.f0), y: Y(r.x), width: (r.f1 - r.f0) * k, height: r.w * ky, style: `--k:${COLOURS[r.room]}` }, g); }
  for (const s of sills) make('rect', { x: X(s.f0) - .5, y: Y(s.x), width: (s.f1 - s.f0) * k + 1, height: s.w * ky, fill: '#fff' });
  const you = make('g', {}); make('path', { class: 'cone', d: wide ? 'M0 0 17-10.500V10.500Z' : 'M0 0 10-6V6Z' }, you); make('circle', { class: 'you', r: wide ? 4.5 : 3 }, you);
  let here = '';
  const names = Object.fromEntries(links.map((a) => [a.dataset.room, a.textContent]));
  links.forEach((a) => {
    const r = floors.find((q) => q.room === a.dataset.room), room = a.dataset.room;
    Object.assign(a.style, { left: `${X(r.f0)}px`, width: `${(r.f1 - r.f0) * k}px` });
    const over = (on) => () => { groups[room].classList.toggle('over', on); label.textContent = on ? `Walk to ${names[room]}` : names[here]; };
    a.addEventListener('pointerenter', over(true)); a.addEventListener('pointerleave', over(false)); a.addEventListener('focus', over(true)); a.addEventListener('blur', over(false));
  });
  return (room, x, f, yaw) => {
    you.setAttribute('transform', `translate(${X(f).toFixed(2)} ${Y(x).toFixed(2)}) rotate(${yaw.toFixed(1)})`);
    if (room === here) return;
    groups[here]?.classList.remove('on'); groups[room].classList.add('on'); here = room;
    gsap.fromTo(label, { yPercent: 110 }, { yPercent: 0, duration: .4, ease: 'power3.out' }); label.textContent = names[room];
    for (const a of $$('[data-room]')) { a.toggleAttribute('aria-current', a.dataset.room === room); if (a.closest('.menu')) a.classList.toggle('here', a.dataset.room === room && !a.dataset.stop); }
  };
}

// ---------------------------------------------------------------- the plan as a full-screen menu, and links that walk
function menu() {
  const dialog = $('.menu'), rows = $$('.menu-rooms li');
  const on = { hall: '#8E150D', winter: '#0E1630', shop: '#3A2508' }, doors = ['22%', '52%', '30%', '62%', '26%', '56%'];
  rows.forEach((li, i) => { const a = li.firstElementChild, r = a.dataset.room; a.style.setProperty('--k', r === 'medread' ? C.magenta : r === 'exit' ? C.red : r === 'igri' ? C.cobalt : COLOURS[r]); if (on[r]) a.style.setProperty('--on', on[r]); li.style.setProperty('--k', a.style.getPropertyValue('--k')); if (doors[i]) li.style.setProperty('--door', doors[i]); });
  const open = () => {
    dialog.showModal();
    if (!mode) return;
    // The building goes up from the entrance.
    gsap.timeline()
      .fromTo(dialog, { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: .38, ease: 'power3.out' })
      .fromTo([...rows].reverse(), { scaleY: 0 }, { scaleY: 1, duration: .5, stagger: .055, ease: 'expo.out' }, .08)
      .fromTo(rows.map((r) => r.firstElementChild.children).reverse().flatMap((c) => [...c]), { opacity: 0, x: -24 }, { opacity: 1, x: 0, duration: .4, stagger: .025, ease: 'power3.out' }, .25);
  };
  const close = (then) => {
    const end = () => { dialog.close(); gsap.set(dialog, { clearProps: 'clipPath' }); then?.(); };
    if (mode) gsap.to(dialog, { clipPath: 'inset(100% 0 0 0)', duration: .32, ease: 'power3.in', onComplete: end }); else end();
  };
  $('.plan-open').onclick = open; $('.menu-close').onclick = () => close();
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const id = a.dataset.stop ?? a.hash.slice(1), focus = a.matches('.skip') ? '[data-board="igri-label"] a' : undefined;
    const move = () => { if (go) go(id, { focus }); else document.getElementById(id)?.scrollIntoView(); };
    if (go || a.closest('.menu')) e.preventDefault();
    if (a.closest('.menu')) close(move); else if (go) move();
  });
}
