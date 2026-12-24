import { generateSchedule, gate } from '/shared/mechanisms.js';
import { xray } from './xray.js';
import { scoring } from './score.js';

const { gsap, ScrollTrigger, SplitText, Lenis } = window;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const still = root.classList.contains('still');
const phoneQuery = matchMedia('(max-width: 899px) and (max-aspect-ratio: 1/1)'); // the tall composition; same query in style.css
const flat = () => root.classList.contains('flat');                               // nothing pinned: reduced motion or a very short screen
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
gsap.registerPlugin(ScrollTrigger, SplitText);
// A different layout is a different set of plates, so the page starts again; what the visitor saved comes with it.
const relayout = () => { score.keep(); location.reload(); };
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', relayout);

/* ---------- Page furniture: notice, menu, navigation, small product mechanisms ---------- */

const notice = $('.notice');
let noticeTimer;
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-later]')) return;
  notice.textContent = 'This page gets built once you choose a direction.';
  notice.classList.add('on');
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => notice.classList.remove('on'), 3600);
});

let lenis;
/** Scrolls, then looks again: if something above changed height on the way, it corrects the landing. */
const scrollToY = (where, then) => {
  const land = () => { if (Math.abs(where() - scrollY) > 3) { if (lenis) lenis.scrollTo(where(), { immediate: true, force: true }); else scrollTo(0, where()); } then?.(); };
  if (lenis) lenis.scrollTo(where(), { duration: 1.4, onComplete: land }); else { scrollTo(0, where()); requestAnimationFrame(land); }
};
const topOf = (el) => Math.min(el.getBoundingClientRect().top + scrollY, root.scrollHeight - innerHeight);
const goTo = (hash) => {
  const el = $(hash);
  if (!el) return;
  if (location.hash !== hash) history.pushState(null, '', hash); // so Back undoes the jump
  scrollToY(() => topOf(el));
  el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true });
};

let lastY = scrollY;
addEventListener('scroll', () => {
  // An open plate owns the screen: the header stays away until it is shut or scrolled past.
  if ($$('.open .bed').some((b) => { const { top, bottom } = b.getBoundingClientRect(); return top < innerHeight * .7 && bottom > 80; })) { root.classList.add('down'); lastY = scrollY; return; }
  const down = root.classList.contains('down'), d = scrollY - lastY;
  if (down ? d > 0 : d < 0) lastY = scrollY;               // still going the same way: move the mark along
  else if (Math.abs(d) > (down ? 60 : 8)) { root.classList.toggle('down', d > 0); lastY = scrollY; }
}, { passive: true });

const menu = $('.menu'), menuButton = $('.btn-menu'), menuPlates = $$('.menu nav a');
const deal = gsap.timeline({ paused: true })
  .fromTo(menuPlates, { xPercent: 104, rotationY: -38, z: 160 }, { xPercent: 0, rotationY: 0, z: 0, duration: .75, stagger: .065, ease: 'expo.out' })
  .fromTo('.menu-close', { yPercent: -200 }, { yPercent: 0, duration: .4, ease: 'expo.out' }, .3);
menuButton.addEventListener('click', () => { menu.showModal(); lenis?.stop(); if (still) deal.progress(1); else deal.timeScale(1).play(0); });
const closeMenu = (then) => {
  const done = () => { menu.close(); lenis?.start(); then?.(); };
  if (still) return done();
  deal.timeScale(1.9).reverse().eventCallback('onReverseComplete', () => { deal.eventCallback('onReverseComplete', null); done(); });
};
$('.menu-close').addEventListener('click', () => closeMenu());
menu.addEventListener('cancel', (e) => { e.preventDefault(); closeMenu(); });
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || a.classList.contains('skip')) return;
  e.preventDefault();
  if (menu.open) closeMenu(() => goTo(a.hash)); else goTo(a.hash);
});

const rail = $('.rail');
const setActive = (id) => {
  $$('a', rail).forEach((a) => (a.hash === '#' + id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  const a = $('[aria-current]', rail);
  rail.classList.toggle('lit', Boolean(a));
  if (a) rail.style.setProperty('--nx', `${a.offsetLeft + a.offsetWidth / 2}px`);
};
['layers', 'work', 'building', 'background', 'contact'].forEach((id) =>
  ScrollTrigger.create({ trigger: '#' + id, start: 'top 55%', end: 'bottom 55%', onToggle: (t) => t.isActive && setActive(id) }));
ScrollTrigger.create({ trigger: '.hero', start: 'top top', end: 'bottom 55%', onToggle: (t) => t.isActive && setActive('') });

// Winter Arc's own schedule rule.
const day = $('.day');
const drawDay = () => {
  if (!day.checkValidity()) return;
  $('.day-out').replaceChildren(...generateSchedule(Object.fromEntries(new FormData(day))).map(({ time, label }) => {
    const li = document.createElement('li'), b = document.createElement('b');
    b.textContent = time; li.append(b, label); return li;
  }));
};
day.addEventListener('input', drawDay); day.addEventListener('submit', (e) => e.preventDefault()); drawDay();

// MedRead's own review rule.
const conf = $('#conf');
const judge = () => {
  $('#conf-out').textContent = `${conf.value}%`;
  const text = gate($('.gate-text').textContent, conf.value / 100).stop === null ? 'Clear enough. The typed copy is released.' : 'Too unclear. It goes to a person first.';
  if ($('.verdict').textContent !== text) $('.verdict').textContent = text;
};
conf.addEventListener('input', judge); $('.gate').addEventListener('submit', (e) => e.preventDefault()); judge();

// Videos play only on screen, and each has a pause button.
const videoGate = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
  if (isIntersecting && !target.dataset.held) target.play().catch(() => {}); else target.pause();
}), { threshold: .25 });
$$('video').forEach((v) => {
  const b = $$('[data-video]').find((x) => $(x.dataset.video) === v);
  const label = () => { $('.face', b).textContent = v.paused ? 'Play video' : 'Pause video'; };
  if (still) v.dataset.held = 1;
  v.addEventListener('play', label); v.addEventListener('pause', label); label();
  b.addEventListener('click', () => { if (v.paused) { delete v.dataset.held; v.play(); } else { v.dataset.held = 1; v.pause(); } });
  videoGate.observe(v);
});

// The light that crosses the MedRead screen: scroll moves it until the visitor takes hold of it.
const pass = $('.pass'), passInput = $('#pass');
let passHeld = false;
passInput.addEventListener('input', () => { passHeld = true; pass.style.setProperty('--cut', `${passInput.value}%`); });

/* ---------- The object ---------- */

const POSES = {
  wide: {
    hero: { az: -.44, el: .1, light: .5, lay: 0, bench: 1 },
    open: { az: .74, el: .2, span: 6.3, x: .61, y: .365, light: -.06, lay: 0, bench: 1 },
    foot: { az: -.34, el: .05, span: 2.15, x: .5, y: 1.17, light: .55, lay: 0, bench: 0 },
  },
  tall: {
    hero: { az: -.44, el: .1, light: .5, lay: 0, bench: 1 },
    open: { az: .62, el: .46, span: 11.5, x: .5, y: .46, light: .1, lay: 1, bench: 0 },
    foot: { az: -.34, el: .05, span: 3.9, x: .5, y: 1.05, light: .55, lay: 0, bench: 0 },
  },
};
const STEPS = [.04, .28, .52, .76];                 // where in the layers chapter each plate gets its turn
const scroll = { enter: 0, open: 0, stage: true, foot: false, footP: 0 };
const spring = { x: 0, v: 0, to: 0 };             // manual separation, 0 to 1
const ride = { trip: -1, rest: 0, rank: 0, on: 0, plate: 0 };  // one saved result on its way through the plates
const tilt = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
const lifts = [0, 0, 0, 0];
const slot = { span: 5, x: .5, y: .5 };            // hero pose, read from the space the type leaves for it
const stageSet = $('.stage .set'), footSet = $('.foot-set'), canvas = $('.set canvas');
const leaders = $$('.leaders polyline'), labels = $$('.plates li');
leaders.forEach((l) => l.setAttribute('pathLength', 1));
let born = 0; // when the live object took over: its light starts from the still's
let gl = null, host = null, frame = 0, active = -1;

let layersTop = 0;
function measure() {
  anchors = null;
  layersTop = $('#layers').offsetTop;
  const b = $('.slot').getBoundingClientRect(), top = b.top + scrollY;
  Object.assign(slot, { span: 2.79 * innerHeight / b.height, x: b.left / innerWidth, y: (top + b.height / 2) / innerHeight });
}

function mount(next) {
  if (!gl) return;
  if (host !== next) { host?.classList.remove('live'); next.append(canvas); host = next; }
  next.classList.add('live'); measure();
  gl.resize(next.clientWidth, next.clientHeight, Math.min(devicePixelRatio, phoneQuery.matches ? 1.75 : 1.5));
  frame = 0; pose(); gl.render(); // resizing empties the canvas; never show it empty
}

function pose() {
  const set = POSES[phoneQuery.matches ? 'tall' : 'wide'], s = gl.state;
  s.trip = ride.trip; s.rest = ride.rest; s.rank = ride.rank;
  if (scroll.foot) {
    s.trip = -1; s.rank = 0;
    Object.assign(s, set.foot); s.explode = 0;
    s.az += tilt.x * .1; s.el += tilt.y * .05; s.light += (scroll.footP - .5) * .9; s.lift.fill(0);
    return;
  }
  // One column (tall): the object leaves with the hero and comes back with its own chapter, so no text ever crosses it.
  // Wide: it stays put while the page moves past, and turns towards its open pose on the way.
  const p = scroll.open, tall = phoneQuery.matches, gone = scrollY / innerHeight, due = Math.max(0, layersTop - scrollY) / innerHeight;
  const t = flat() ? 0 : tall ? +(gone > .7) : smooth(scroll.enter);
  // Narrow desktops: back away so the open object keeps its place beside the heading.
  const wide = tall ? 1 : Math.max(1, 1.5 * innerHeight / innerWidth), short = tall ? Math.max(0, 820 / innerHeight - 1) : 0;
  const from = { ...set.hero, ...slot }, to = { ...set.open, span: set.open.span * wide * (1 + short), y: set.open.y - .18 * short };
  if (tall) { from.y -= gone; to.y += due; }
  for (const k in from) s[k] = lerp(from[k], to[k], t);
  const pulled = spring.x * (1 - t);
  s.explode = Math.max(pulled * .62, ride.on * (tall ? 1 : 1.25), t * (tall ? .34 * clamp(1 - due) : .34) + .66 * smooth(clamp(p / .3)));
  s.az += -.36 * pulled + tilt.x * lerp(.17, .06, t) + (p - .4) * (tall ? .5 : .34) * t;
  s.el += tilt.y * lerp(.07, .03, t) + .08 * pulled;
  s.span *= (1 + .34 * pulled) * (1 + (tall ? 0 : .16) * ride.on); s.y -= (tall ? 0 : .02) * ride.on; s.x -= (tall ? 0 : .03) * pulled;
  s.light += (.5 - p) * .5 * t + Math.sin((performance.now() - born) / 2600) * .09;
  // Each plate rises as its text arrives and sinks as the next takes over, so the scroll is always moving something.
  // On a journey the plates are level again while the light is between two of them, so their holes line up.
  lifts.forEach((_, i) => { lifts[i] = t * (tall ? .16 : .26 + .16 * ride.on) * smooth(clamp(lerp(1 - Math.abs(p - STEPS[i] - .11) / .19, 1 - Math.min(Math.abs(ride.plate - i), i ? 9 : 4 - ride.plate) * 2.2, ride.on))); });
  lifts.forEach((v, i) => { s.lift[i] = v; });
}

// Where the four plates sit in img/open.webp (rendered 1500 by 900), for when there is no live object to ask.
const STILL_ANCHORS = [[468, 602], [732, 578], [895, 548], [1049, 514]];
const stillAnchor = (i) => { const h = innerHeight; return [innerWidth * .6 + (STILL_ANCHORS[i][0] - 750) / 900 * h, (STILL_ANCHORS[i][1] / 900 - .04) * h]; }; // the picture hangs 4% high, clear of the captions

let anchors = null; // where each caption's rule starts; fixed inside the pin, so read once per layout
function drawLeaders() {
  const phone = phoneQuery.matches;
  if (!anchors) {
    const box = $('.layers-pin').getBoundingClientRect();
    anchors = labels.map((li) => { const r = li.getBoundingClientRect(); return [r.left - box.left, r.top - box.top - (phone ? 0 : 16), r.width]; });
  }
  anchors.forEach(([lx, ly, w], i) => {
    const [x, y] = phone ? gl.project(i, -1.2, -.9) : gl ? gl.project(i, [-.2, .5, .7, .8][i], -1.28, .08) : stillAnchor(i);
    leaders[i].setAttribute('points', `${x.toFixed(1)},${y.toFixed(1)} ${phone ? lx : x.toFixed(1)},${phone ? (y + Math.abs(x - lx) * .5).toFixed(1) : ly} ${lx},${ly}${phone ? '' : ` ${lx + w * .92},${ly}`}`);
  });
}

function focus(p) {
  let n = -1;
  STEPS.forEach((at, i) => { if (p >= at) n = i; });
  if (n === active) return;
  active = n;
  if (!gl && !phoneQuery.matches) drawLeaders();
  [labels, leaders].forEach((set) => set.forEach((el, i) => { el.classList.toggle('on', i <= n); el.classList.toggle('now', i === n); }));
}

const settle = (o, x, v, to, k, c, dt) => { o[v] += ((to - o[x]) * k - o[v] * c) * dt; o[x] += o[v] * dt; };
function tick(_, ms) {
  if (!gl || document.hidden || !(scroll.stage || scroll.foot)) return;
  const dt = Math.min(ms, 34) / 1000;
  settle(spring, 'x', 'v', spring.to, 130, 13, dt);
  settle(tilt, 'x', 'vx', tilt.tx, 22, 7, dt); settle(tilt, 'y', 'vy', tilt.ty, 22, 7, dt);
  const key = `${phoneQuery.matches && !scroll.foot ? scrollY | 0 : ''} ${scroll.enter.toFixed(4)}${scroll.open.toFixed(4)}${scroll.footP.toFixed(3)}${spring.x.toFixed(3)} ${ride.trip.toFixed(3)}${ride.rest.toFixed(2)}${ride.on.toFixed(2)}${ride.rank.toFixed(2)}${tilt.x.toFixed(3)}${tilt.y.toFixed(3)}`;
  // Nothing moving but the slow light: half rate is enough. In the footer the light follows scroll, so nothing to draw.
  if (key === tick.key && frame > 3 && (scroll.foot || frame++ % 2)) return;
  tick.key = key; frame++;
  pose(); gl.render();
  if (!scroll.foot && scroll.enter > .9) drawLeaders();
}

/* One click, followed through the four plates and back. Facts checked against the project; wording is plain on purpose. */
const HOPS = [
  [0, 'In IGRI, an admin saves a match result.'],
  [1, 'Two teams on one place? Nothing is saved.'],
  [2, 'Saved all or nothing, and logged. The ranking comes from the results.'],
  [3, 'The site\u2019s pages are refreshed.'],
  [0, 'The next visitor sees the new ranking.'],
];
// Where the light is on object.js's route when each stop begins its gap, lands, and ends; then the seconds for the gap,
// the run, and the rest: a caption stays for a little over three seconds, most of it with the light waiting at its plate.
const LEGS = [[0, 0, .999, 0, .9, 1.9], [1, 2, 2.999, .35, 1.5, 1.4], [3, 4, 4.999, .35, 1.5, 1.4], [5, 6, 6.999, .35, 1.4, 1.2], [7, 8, 8.999, .6, .9, 2.2]];
const chapter = $('#layers'), goButton = $('.trip .go'), stepButtons = $$('.trip .step'), tryButton = $('.trip [data-expose]'), hopLines = labels.map((li) => $('.hop', li));
let hop = -1, auto = false, tripFrom = 0, tripRun;
function showHop(n) {
  // A button that is about to go must not take the keyboard's place on the page with it.
  if (n < 0 && stepButtons.includes(document.activeElement)) goButton.focus({ preventScroll: true });
  hop = n;
  const on = n >= 0, plate = on ? HOPS[n][0] : -1;
  chapter.classList.toggle('tripping', on);
  hopLines.forEach((p, i) => {
    const last = HOPS.findLastIndex(([at], k) => at === i && k <= n);
    p.hidden = !on || last < 0; if (last >= 0) p.textContent = HOPS[last][1];
    labels[i].classList.toggle('been', on && last >= 0); labels[i].classList.toggle('here', i === plate);
    leaders[i].classList.toggle('been', on && last >= 0); leaders[i].classList.toggle('here', i === plate);
  });
  stepButtons.forEach((b) => { b.hidden = !on; });
  // Not disabled: a button that goes dead under the keyboard drops the focus.
  stepButtons[0].setAttribute('aria-disabled', String(n <= 0)); stepButtons[1].setAttribute('aria-disabled', String(n >= HOPS.length - 1));
  tryButton.hidden = !(flat() && n === HOPS.length - 1);
  $('.face', goButton).textContent = on ? 'From the start' : 'Follow one click';
}
const say = (text) => { $('.trip-say').textContent = text; };
/** Runs stop n and, while `auto`, carries on to the last one. Without a live object the captions still take their turns. */
function runHop(n) {
  const [gap, land, end, wait, run, rest] = LEGS[n], plate = HOPS[n][0];
  tripRun?.kill(); gsap.killTweensOf(ride);
  if (flat()) { showHop(n); say(`${$('h3', labels[plate]).textContent}. ${HOPS[n][1]}`); return; } // plain steps, no light
  ride.trip = gap; if (n < 4) ride.rank = 0;
  gsap.to(ride, { on: 1, rest: .9, duration: .5, ease: 'power2.out' });
  if (!n) { ride.plate = 0; showHop(0); }
  tripRun = gsap.timeline() // plate 4 is the interface again
    .to(ride, { trip: land, plate: n, duration: wait, ease: 'power1.inOut' })
    .call(() => { if (hop !== n) showHop(n); })
    .to(ride, { trip: end, duration: run, ease: 'sine.inOut' });
  if (n === 4) tripRun.to(ride, { rank: 1, duration: .7, ease: 'power3.inOut' }, '-=.15');
  tripRun.call(() => { if (n === 4) endTrip(true); else if (auto) runHop(n + 1); }, null, `+=${rest}`);
}
/** The light goes out and every plate has its own text back, at once. After a whole journey the visitor is offered a turn. */
function endTrip(whole) {
  if (hop < 0) return;
  tripRun?.kill(); gsap.killTweensOf(ride);
  gsap.to(ride, { on: 0, rest: 0, rank: whole ? 1 : 0, duration: flat() ? 0 : .5, onComplete: () => { ride.trip = -1; } });
  showHop(-1); active = -1; if (!still) focus(scroll.open);
  if (whole) { tryButton.hidden = false; $('.face', goButton).textContent = 'Play it again'; } else say('');
}
const startTrip = () => { tripFrom = scrollY; auto = true; say(HOPS.map((h) => h[1]).join(' ')); runHop(0); };
goButton.addEventListener('click', () => {
  // The button shows before the chapter has settled, when the plates are still together and the captions are off screen.
  const room = chapter.offsetHeight - innerHeight, at = () => topOf(chapter) + .34 * room;
  if (flat() || (scrollY >= at() - .04 * room && scrollY <= topOf(chapter) + room)) return startTrip();
  if (lenis) return scrollToY(at, startTrip);
  scrollTo({ top: at(), behavior: 'smooth' });
  setTimeout(startTrip, 900); // ponytail: fixed wait, use scrollend once every target browser has it
});
// Next skips ahead and the journey carries on; Back stops it, and from there Next goes one stop at a time.
stepButtons.forEach((b) => b.addEventListener('click', () => {
  const by = Number(b.dataset.hop), n = hop + by;
  if (n < 0 || n >= HOPS.length) return;
  if (by < 0) auto = false;
  tripFrom = scrollY; showHop(n); say(HOPS[n][1]); runHop(n);
}));
// Scrolling is never held. Once the visitor moves on, the chapter carries on as before.
addEventListener('scroll', () => { if (hop >= 0 && Math.abs(scrollY - tripFrom) > (flat() ? innerHeight * 1.2 : 60)) endTrip(); }, { passive: true });

// The same action as a plain button: for phones, and for reduced motion, where it swaps two finished pictures.
const tap = $('.pull-tap');
const tapState = (apart) => { tap.setAttribute('aria-pressed', String(apart)); $('.face', tap).textContent = apart ? 'Put it together' : 'Pull the G apart'; };
if (still) tap.addEventListener('click', () => { const apart = tap.getAttribute('aria-pressed') !== 'true'; tapState(apart); $('.poster.lit').src = `img/hero${apart ? '-apart' : ''}.webp`; });

function handle() {
  const pull = $('#pull'), grab = $('.grab');
  const pullTo = (v) => { spring.to = v; pull.value = v * 100; tapState(v > .5); };
  pull.addEventListener('input', () => { spring.to = pull.value / 100; tapState(spring.to > .5); });
  tap.addEventListener('click', () => { if (!still) pullTo(spring.to > .5 ? 0 : 1); });
  let from = null, base = 0;
  grab.addEventListener('pointerdown', (e) => { from = e.clientX; base = spring.to; grab.setPointerCapture(e.pointerId); });
  grab.addEventListener('pointermove', (e) => {
    if (from === null) return;
    const d = Math.abs(e.clientX - from) / (phoneQuery.matches ? 170 : 300);
    spring.to = base > .5 ? Math.exp(-1.3 * d) : 1 - Math.exp(-1.3 * d); // the further it goes, the harder it pulls
    pull.value = spring.to * 100;
  });
  const drop = () => { if (from === null) return; from = null; pullTo(spring.to > .5 ? 1 : 0); };
  grab.addEventListener('pointerup', drop); grab.addEventListener('pointercancel', drop);
  if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', (e) => { tilt.tx = e.clientX / innerWidth * 2 - 1; tilt.ty = e.clientY / innerHeight * 2 - 1; }, { passive: true });
}

async function startObject() {
  try {
    const { createObject } = await import('./object.min.js');
    const o = createObject(canvas, { phone: phoneQuery.matches });
    canvas.addEventListener('webglcontextlost', () => { gl = null; host?.classList.remove('live'); });
    gl = o;
    const h = scroll.foot ? footSet : stageSet;
    gl.resize(h.clientWidth, h.clientHeight, Math.min(devicePixelRatio, phoneQuery.matches ? 1.75 : 1.5));
    pose(); await gl.compile(); gl.render(); // the shadow map and shaders are warm before anyone sees it
    born = performance.now(); mount(h);
    root.classList.add('gl');
    if (phoneQuery.matches && scrollY < 40) spring.v = 2.6; // it gives a little by itself, once: a hint that it comes apart
  } catch (err) {
    gl = null; root.classList.add('nogl'); // the rendered stills stay in place
    $('.pull').hidden = tap.hidden = true;
  }
}

/* ---------- The X-ray ---------- */

const arrivals = []; // [element, ScrollTrigger]: things that are still turning into place until the trigger ends
const tallNow = phoneQuery.matches;
const onChange = (open) => { if (open) root.classList.add('down'); };
const deckEl = $('.deck'), rear = $$('.fwd');
const igriX = xray($('.igri-pin'), {
  plates: tallNow ? ['igriLogicTall', 'igriDataTall'] : ['igriLogic', 'igriData'], still, turn: tallNow ? 68 : 64,
  place: (a) => deckEl.style.setProperty('--a', a.toFixed(4)),
  onChange: (open) => { onChange(open); rear.forEach((b) => { b.toggleAttribute('inert', open); b.setAttribute('aria-pressed', 'false'); }); },
  onReveal: (n) => { if (!n) gsap.delayedCall(still ? 0 : .7, () => score.nudge()); },
});
const score = scoring($('.igri-pin'), igriX.plates[0], { tall: tallNow, still, light: igriX.light });
// These are not pinned, so opening one moves the page, by the least that shows the whole plate and its control.
const reframe = (host, above) => (open) => {
  onChange(open);
  if (!open) return;
  const b = $('.bed', host).getBoundingClientRect(), room = innerHeight - b.height - 70, low = Math.max(8, Math.min(above, room));
  const by = b.top - clamp(b.top, low, Math.max(low, room));
  if (Math.abs(by) < 3) return;
  if (lenis) lenis.scrollTo(scrollY + by, { duration: 1 }); else scrollTo({ top: scrollY + by, behavior: still ? 'auto' : 'smooth' });
};
const mid = $('.phone.mid'), passEl = $('.pass'), medPhone = $('.med-phone');
const lean = (host) => (a) => host.style.setProperty('--a', a.toFixed(4));
xray(mid, { plates: ['winter'], side: 'left', still, place: lean(mid), onChange: reframe(mid, 12) });
xray(passEl, { plates: ['medWide'], still, turn: 68, place: lean(passEl), onChange: reframe(passEl, 110) });
xray(medPhone, { plates: ['medTall'], side: 'left', still, place: lean(medPhone), onChange: reframe(medPhone, 12) });
phoneQuery.addEventListener('change', ({ matches }) => { if (matches !== tallNow) relayout(); }); // the plates are cut for one format; a rotated tablet gets the other set

rear.forEach((b) => b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; rear.forEach((x) => x.setAttribute('aria-pressed', String(x === b && on))); }));

$$('[data-expose]').forEach((b) => b.addEventListener('click', () => {
  history.pushState(null, '', '#igri');
  const settled = arrivals.find(([el]) => el.matches('.igri-track'))?.[1];
  scrollToY(() => (settled && !flat() ? settled.end + 4 : topOf($('.igri-pin'))), () => igriX.set(true, { plate: +b.dataset.expose }));
}));

// Whatever takes the keyboard's focus has to be uncovered and in place.
document.addEventListener('focusin', ({ target }) => {
  if (still || target.tabIndex < 0 || !target.matches(':focus-visible')) return; // sections focused by goTo have their own landing
  const jump = (y) => { if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo(0, y); };
  const li = target.closest('.plates li');
  if (li && !flat()) { const pin = $('#layers'); jump(topOf(pin) + (STEPS[labels.indexOf(li)] + .1) * (pin.offsetHeight - innerHeight)); return; }
  const arrival = arrivals.find(([el]) => el.contains(target))?.[1];
  if (arrival && arrival.progress < 1) jump(arrival.end + 4);
  const below = target.getBoundingClientRect().bottom - innerHeight + 24;
  if (below > 0) jump(scrollY + below);
  ScrollTrigger.getAll().forEach((t) => { if (t.animation && !t.vars.scrub && t.trigger.contains(target)) t.animation.progress(1); });
});

/* ---------- Motion ---------- */

/** Reveals an element behind a hard edge with a copper glint riding on it. */
function lightCut(tl, box, at, dur, ease = 'none') {
  const media = $('img, video', box);
  let bar = $('.glint', box);
  if (!bar) { bar = document.createElement('i'); bar.className = 'glint'; bar.setAttribute('aria-hidden', 'true'); box.append(bar); }
  tl.fromTo(media, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: dur, ease }, at)
    .fromTo(bar, { x: 0 }, { x: () => box.clientWidth, duration: dur, ease }, at)
    .set(bar, { opacity: 1 }, at).set(bar, { opacity: 0 }, at + dur);
}

/** Start values that gather plates into one stack over the deck's pivot. */
const gather = (deck, plates, cx, cy, width) => ({
  x: (_, el) => deck.clientWidth * cx - (el.offsetLeft + el.offsetWidth / 2),
  y: (_, el) => deck.clientHeight * cy - (el.offsetTop + el.offsetHeight / 2),
  scale: (_, el) => width() / el.offsetWidth,
});

function motion() {
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    lenis = new Lenis({ lerp: .11 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // Hero: one strip light crosses from the left. It finds the object's edges and cuts the name out as it passes.
  const letters = $$('.n1, .n2 > span').map((el) => SplitText.create(el, { type: 'chars', aria: 'none' }).chars);
  const lit = $('.hero .lit'), rim = $('.hero .rim');
  const intro = gsap.timeline({ defaults: { ease: 'expo.out' } })
    .set('.hero, .strip', { visibility: 'visible' })
    .fromTo('.sweep', { x: () => innerWidth * -.34, skewX: -8, opacity: 1 }, { x: () => innerWidth * 1.06, duration: 1.2, ease: 'power1.inOut' }, 0)
    .fromTo(rim, { '--m': '0%' }, { '--m': '132%', duration: .8, ease: 'none' }, .4)
    .to(lit, { opacity: 1, duration: .8, ease: 'power2.inOut' }, .8)
    .from(letters.flat(), { xPercent: -42, clipPath: 'inset(-5% 100% -5% 0%)', duration: .8, stagger: { each: .038 } }, .1)
    .set(letters.flat(), { clearProps: 'clipPath,transform' })
    .from('.role', { clipPath: 'inset(0% 100% 0% 0%)', duration: .7 }, .5)
    .from('.pitch', { clipPath: 'inset(0% 100% 0% 0%)', duration: .9 }, .62)
    .from('.who .btn, .pull', { opacity: 0, duration: .5, ease: 'none', stagger: .07 }, .85)
    .from('.top > *', { yPercent: -190, duration: .8, stagger: .08 }, .5)
    .from('.chip-plate', { y: () => innerHeight * .24, duration: 1, stagger: .09 }, .75);
  // Three.js arrives only after the picture is finished, and takes over from an identical still.
  addEventListener('keydown', () => intro.progress(1), { once: true });
  intro.eventCallback('onComplete', () => (window.requestIdleCallback ?? setTimeout)(() => startObject().then(() => ScrollTrigger.refresh())));

  ScrollTrigger.create({ trigger: '.stage', start: 'top bottom', end: 'bottom top', onToggle: (t) => { scroll.stage = t.isActive; } });
  ScrollTrigger.create({ trigger: '.strip', start: 'top 70%', endTrigger: '#layers', end: () => (phoneQuery.matches ? 'top 85%' : 'top 12%'), onUpdate: (t) => { scroll.enter = t.progress; if (!gl) gsap.set([lit, rim], { opacity: 1 - clamp(t.progress * 2.4) }); } });
  ScrollTrigger.create({ trigger: '#layers', start: 'top top', end: 'bottom bottom', onUpdate: (t) => { scroll.open = t.progress; focus(t.progress); } });
  ScrollTrigger.create({
    trigger: '.foot', start: 'top bottom', end: 'bottom bottom',
    onUpdate: (t) => { scroll.footP = t.progress; },
    onToggle: (t) => { if (t.isActive || t.progress === 1) { scroll.foot = true; mount(footSet); } else { scroll.foot = false; mount(stageSet); } },
  });
  handle();
  gsap.ticker.add(tick);
  let w = innerWidth;
  addEventListener('resize', () => { measure(); if (host && (innerWidth !== w || !phoneQuery.matches)) mount(host); w = innerWidth; });

  const mm = gsap.matchMedia();
  mm.add({ tall: '(max-width: 899px) and (max-aspect-ratio: 1/1)', short: '(max-height: 559px) and (min-aspect-ratio: 1/1)', all: 'all' }, ({ conditions: { tall, short } }) => {
    const drive = (trigger, start, end, extra) => gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger, start, end, scrub: tall ? .4 : true, invalidateOnRefresh: true, ...extra } });

    // The name's two lines part at different speeds as the products come up between them.
    if (!short) drive('.hero', 'top top', 'bottom top').to('.n1', { y: () => innerHeight * .2 }, 0).to('.n2', { y: () => innerHeight * -.1 }, 0).to('.who, .pull', { opacity: 0, duration: .3 }, .2);
    drive('.strip', 'top bottom', 'bottom top').fromTo('.s1', { y: 0 }, { y: -30 }, 0).fromTo('.s2', { y: 0 }, { y: tall ? -44 : -110 }, 0).fromTo('.s3', { y: 0 }, { y: tall ? -40 : -60 }, 0);

    // IGRI, pinned: three finished screens arrive as one block, already lit, turn to face you and slide apart.
    const deck = $('.deck-turn'), board = $('.p-board'), results = $('.p-results'), log = $('.p-log');
    if (!short) {
      const start = gather(deck, null, .5, tall ? .56 : .54, () => innerWidth * (tall ? .62 : .5)), gap = tall ? 60 : 150;
      const igri = drive('.igri-track', 'top 88%', tall ? 'top -34%' : 'top -46%');
      igri.fromTo(deck, { rotationX: tall ? 40 : 46, rotationZ: tall ? -16 : -24 }, { rotationX: 0, rotationZ: 0, duration: 1, ease: 'power1.inOut' }, 0);
      [[board, 1], [results, 0], [log, -1]].forEach(([el, side]) => igri.fromTo(el, { ...start, z: side * gap }, { x: 0, y: 0, scale: 1, z: 0, duration: 1, ease: 'power2.inOut' }, 0));
      igri.fromTo('.igri figcaption, .igri .lift', { opacity: 0 }, { opacity: 1, duration: .16 }, .84);
      arrivals.push([$('.igri-track'), igri.scrollTrigger]);
      drive('.igri-track', 'top bottom', 'bottom bottom').fromTo('.igri .beam', { x: () => -innerWidth * .5 }, { x: () => innerWidth * 1.3 });
    }
    gsap.from('.igri h2, .igri .lead', { clipPath: 'inset(-10% 100% -10% 0%)', duration: 1, stagger: .12, ease: 'expo.out', scrollTrigger: { trigger: '.igri-copy', start: 'top 78%' } });

    // Winter Arc: the phones start as one deck and are dealt out sideways. Depth sets their speed afterwards.
    const row = $('.row-turn'), phones = $$('.row .phone').filter((p) => p.offsetWidth);
    const fan = drive('.row', 'top 92%', tall ? 'top 28%' : 'top 22%');
    arrivals.push([$('.phone.mid'), fan.scrollTrigger]);
    fan.fromTo(row, { rotationX: 48, rotationZ: -30 }, { rotationX: 0, rotationZ: 0, ease: 'power2.inOut', duration: 1 }, 0);
    phones.forEach((p, i) => {
      const mid = (phones.length - 1) / 2;
      fan.fromTo(p, { x: () => row.clientWidth / 2 - (p.offsetLeft + p.offsetWidth / 2), y: () => row.clientHeight / 2 - (p.offsetTop + p.offsetHeight / 2), z: (mid - i) * (tall ? 60 : 90) }, { x: 0, y: 0, z: 0, ease: 'power2.inOut', duration: 1 }, 0);
      const k = parseFloat(getComputedStyle(p).getPropertyValue('--k')) - 1;
      if (!p.classList.contains('mid')) drive('.row', 'top 20%', 'bottom top').fromTo(p, { yPercent: 0 }, { yPercent: k * -46 }, 0);
    });
    gsap.from(SplitText.create('.arc h2', { type: 'chars', mask: 'chars' }).chars, { yPercent: 105, rotationX: -80, transformOrigin: '50% 100%', duration: .9, stagger: .04, ease: 'expo.out', scrollTrigger: { trigger: '.arc h2', start: 'top 82%' } });

    // MedRead: two plates close onto each other, then the light crosses and turns the dark screen light.
    const close = drive('.pass', 'top 96%', 'top 30%');
    arrivals.push([$('.pass'), close.scrollTrigger]);
    close
      .fromTo('.pass-turn', { rotationX: 46, rotationZ: 16, scale: .74 }, { rotationX: 0, rotationZ: 0, scale: 1, ease: 'power2.inOut' }, 0)
      .fromTo('.before', { z: tall ? -70 : -190 }, { z: 0, ease: 'power2.in' }, 0).fromTo('.after, .pass-bar', { z: tall ? 70 : 190 }, { z: 0, ease: 'power2.in' }, 0);
    const cut = { v: 0 };
    if (!passHeld) pass.style.setProperty('--cut', '0%');
    drive('.pass', 'top 50%', 'bottom 62%').fromTo(cut, { v: 0 }, { v: 88, onUpdate() { if (passHeld) return; pass.style.setProperty('--cut', `${cut.v.toFixed(2)}%`); passInput.value = cut.v; } });
    if (!tall) drive('.pass', 'top 40%', 'bottom top').fromTo('.med-phone', { y: () => innerHeight * .24 }, { y: 0 });
    gsap.from('.med h2', { clipPath: 'inset(-10% 100% -10% 0%)', duration: 1, ease: 'expo.inOut', scrollTrigger: { trigger: '.med h2', start: 'top 80%' } });

    // The one moment here: copper is poured along the milled title.
    drive('.milled', 'top 96%', 'top 34%').fromTo('.melt', { '--p': '0%' }, { '--p': '138%' });

    // Bench: the video is cut in by the light, the blank gets its toolpath milled.
    const flare = gsap.timeline({ scrollTrigger: { trigger: '.flare', start: 'top 72%' } });
    lightCut(flare, $('.flare .shot'), 0, 1.15, 'power3.inOut');
    drive('.blank', 'top 92%', 'top 35%').fromTo('.toolpath path', { strokeDashoffset: 1 }, { strokeDashoffset: 0 });

    // Ivory plate: the sentence lights up line by line, the slots slide in from their own edge.
    SplitText.create('.bg-line', { aria: 'none', type: 'lines', mask: 'lines', autoSplit: true, onSplit: (s) => gsap.from(s.lines, { xPercent: -101, duration: 1.1, stagger: .09, ease: 'expo.out', scrollTrigger: { trigger: '.bg-line', start: 'top 78%' } }) });
    SplitText.create('.contact h2', { aria: 'none', type: 'lines', mask: 'lines', linesClass: 'ln', autoSplit: true, onSplit: (s) => gsap.from(s.lines, { yPercent: 102, duration: 1, stagger: .1, ease: 'expo.out', scrollTrigger: { trigger: '.contact h2', start: 'top 80%' } }) });
    gsap.from('.slots li.open', { clipPath: 'inset(0% 100% 0% 0%)', duration: .8, stagger: .1, ease: 'expo.inOut', scrollTrigger: { trigger: '.slots', start: 'top 88%' } });
    gsap.from('.foot-name', { clipPath: 'inset(-10% 100% -10% 0%)', duration: 1.1, ease: 'expo.inOut', scrollTrigger: { trigger: '.foot', start: 'top 55%' } });
  });
}

function begin() {
  if (still) {
    deal.progress(1);
    const draw = () => { anchors = null; if (!phoneQuery.matches && innerHeight > 559) drawLeaders(); };
    [...leaders, ...labels].forEach((l) => l.classList.add('on')); draw(); addEventListener('resize', draw);
    return;
  }
  motion();
  root.classList.add('run');
}
// Type is measured by SplitText, so wait for it, but never long enough to be noticed.
Promise.race([document.fonts.load('600 80px "Clash Display"').then(() => document.fonts.load('400 17px "General Sans"')), new Promise((r) => setTimeout(r, 700))]).finally(begin);
