// The X-ray: a product built like the monogram. The screenshot is the interface plate; under it, same size and in
// register, sit a copper logic plate and a blued-steel data plate.
// Geometry is in the original screenshot's pixels, traced in ../c-xray/traces.js. Wording checked there against the sources.
import { generateSchedule } from '/shared/mechanisms.js';

const { gsap } = window;
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const NS = 'http://www.w3.org/2000/svg';
const POINTS = [15, 12, 10, 8, 6, 5, 4, 3, 2, 1];
const HEADER = [[0, 0, 1500, 86], [43, 12, 60, 62], [643, 32, 58, 24], [730, 32, 101, 24], [860, 32, 66, 24], [955, 32, 138, 24], [1122, 32, 161, 24], [1313, 18, 144, 49], [43, 250, 131, 46], [182, 250, 205, 46], [395, 250, 140, 46], [543, 250, 180, 46]];

/** cells: [x, y, w, h, [lines], class, size]; pockets: [x, y, w, h]; runs: path data, drawn source first */
const drawings = {
  // The rows, their steppers, the rule and the buttons on these two are live: see score.js.
  igriLogic: () => ({
    w: 1500, h: 850, metal: 'copper', name: 'Logic plate',
    pockets: [...HEADER.slice(0, 8), [43, 317, 1414, 393], ...[364, 450, 537, 623].map((y) => [43, y, 1414, 0])],
    cells: [[43, 128, 760, 100, ['Change match 2, then save'], 'big', 44],
      ...[['Team', 135, 215], ['Match 1', 360, 205], ['Match 2, place', 575, 252, 'mid'], ['Match 2, kills', 850, 252, 'mid'], ['Place + kills', 1125, 332, 'mid']].map(([t, x, w, c = '']) => [x, 317, w, 47, [t], `plain b ${c}`, 21]),
      [43, 714, 640, 38, ['Points for finishing 1st to 10th'], 'plain', 21], ...POINTS.map((p, i) => [43 + i * 62, 758, 58, 70, [String(p)], 'raised b mid value', 26]), [693, 758, 190, 70, ['+ 1 per kill'], 'raised b mid', 23]],
    runs: ['M663 793H693', 'M788 758V734H1291V710', 'M1291 317V246', 'M1457 793H1480V179H1457'],
  }),
  igriData: () => ({
    w: 1500, h: 850, metal: 'steel', name: 'Data plate',
    pockets: [...HEADER, ...[364, 450, 537, 623].map((y) => [1020, y, 437, 0])],
    cells: [[43, 140, 640, 64, ['Where the table comes from'], 'big', 36], [830, 112, 627, 134, ['Match results', 'Saved as one transaction'], 'copper', 26],
      [43, 317, 1414, 393, ['The leaderboard is a database view', 'One query, already sorted. The page only shows it.'], 'raised view', 42],
      [43, 742, 690, 90, ['Access rules', 'Anyone can read. Only admins can write.'], 'raised', 23], [767, 742, 690, 90, ['Change log', 'Every change, recorded by triggers'], 'raised', 23]],
    runs: ['M900 246V317', 'M1050 246V317', 'M1200 246V317', 'M1350 246V317', 'M1457 182H1480V786H1457', 'M388 742V710'],
  }),
  igriLogicTall: () => ({
    w: 780, h: 1150, metal: 'copper', name: 'Logic plate',
    pockets: [[40, 572, 700, 574], ...[626, 756, 886, 1016].map((y) => [40, y, 700, 0])],
    cells: [[40, 18, 700, 78, ['Change match 2, then save'], 'big', 46], [112, 572, 330, 54, ['Pick a team'], 'plain b', 29], [452, 572, 280, 54, ['Both matches'], 'plain b mid', 29]],
    runs: ['M740 384H760V508H740', 'M390 564V572'],
  }),
  igriDataTall: () => ({
    w: 780, h: 1150, metal: 'steel', name: 'Data plate',
    pockets: [[0, 0, 780, 122], [44, 20, 80, 88], [686, 53, 31, 27]],
    cells: [[40, 146, 700, 156, ['Match results', 'Saved as one transaction'], 'copper', 32], [40, 340, 700, 180, ['Access rules', 'Anyone can read. Only admins can write.'], 'raised', 30],
      [40, 556, 700, 410, ['A database view', 'One query, already sorted. The page only shows it.'], 'raised view', 48], [40, 990, 700, 150, ['Change log', 'Every change, recorded by triggers'], 'raised', 30]],
    runs: ['M40 224H20V761H40', 'M740 224H760V1065H740', 'M390 520V556'],
  }),
  winter: () => {
    const items = generateSchedule({ wakeTime: '05:15', leaveHomeTime: '08:30', returnHomeTime: '20:30', bedTime: '22:30' });
    const from = { wake: 'you set 5:15', workout: 'wake + 20 min', cooldown: 'wake + 1 h 5', breakfast: 'wake + 1 h 45', leave: 'you set 8:30', 'snack-am': 'leave + 2 h', lunch: 'leave + 5 h', 'snack-pm': 'home − 3 h 30', home: 'you set 20:30', dinner: 'home + 15 min', walk: 'home + 45 min', prep: 'home + 1 h 15', 'phone-down': 'sleep − 15 min', sleep: 'you set 22:30' };
    const anchor = { wake: 'wake', workout: 'wake', cooldown: 'wake', breakfast: 'wake', leave: 'leave', 'snack-am': 'leave', lunch: 'leave', 'snack-pm': 'home', home: 'home', dinner: 'home', walk: 'home', prep: 'home', 'phone-down': 'sleep', sleep: 'sleep' };
    const y = (i) => 168 + i * 156, set = (id) => id === anchor[id];
    return {
      w: 1170, h: 2532, metal: 'copper', name: 'Logic plate, with storage below',
      pockets: items.slice(0, -1).map((_, i) => [50, y(i) + 78, 1070, 0]),
      cells: [[50, 4, 1070, 86, ['One TypeScript function'], 'plain b', 52],
        ...items.flatMap((it, i) => [[150, y(i) - 66, 512, 132, [it.id === 'prep' ? 'Prepare' : it.id === 'cooldown' ? 'Cool down' : it.label.replace('Morning ', 'AM ').replace('AM workout', 'Workout')], set(it.id) ? 'plain b' : 'plain', 50], [600, y(i) - 54, 536, 108, [from[it.id]], set(it.id) ? 'raised b mid' : 'plain end', 50]]),
        [36, 2312, 1098, 186, ['Stored on the phone'], 'steel mid b', 56]],
      runs: ['wake', 'leave', 'home', 'sleep'].flatMap((a) => { const r = items.flatMap((it, i) => (anchor[it.id] === a ? [y(i)] : [])); return [`M104 ${Math.min(...r)}V${Math.max(...r)}`, ...r.map((v) => `M104 ${v}H138`)]; }),
    };
  },
  medWide: () => ({
    w: 2420, h: 1405, metal: 'copper', name: 'Logic plate',
    pockets: [[0, 0, 2420, 134], [296, 37, 60, 60], [1759, 52, 142, 30], [1934, 52, 88, 30], [2057, 34, 66, 66], [296, 354, 295, 20], [296, 822, 948, 88], [296, 978, 208, 28], [538, 978, 264, 28], [1338, 269, 785, 820], [1386, 318, 688, 434], [1442, 377, 125, 18], [1442, 636, 576, 56]],
    cells: [[400, 30, 900, 74, ['Public app'], 'plain b', 46], [296, 420, 950, 354, ['Three separate programs', 'The public app, the worker and the private admin'], 'big', 66],
      [1442, 418, 560, 70, ['Upload'], 'plain b', 44], [1442, 513, 577, 96, ['A photo goes in here'], 'raised b', 38], [1386, 803, 688, 110, ['Consent, asked first'], 'raised', 36], [1386, 954, 688, 88, ['Sends it to the queue'], 'raised b', 38],
      [80, 1122, 430, 232, ['Queue', 'Holds each photo until the worker is free'], 'raised', 38],
      [590, 1106, 1050, 270, ['Worker'], 'steel head', 40], [630, 1186, 400, 168, ['Reading', 'The photo becomes text'], 'steelcell', 36], [1150, 1186, 450, 168, ['75% gate', 'Below it, no copy'], 'steelcell', 36],
      [1730, 1106, 610, 126, ['Typed copy', 'Clear enough'], 'raised', 38], [1730, 1250, 610, 126, ['Private admin', 'A person reviews it'], 'steel', 38]],
    runs: ['M1700 1042V1074H290V1122', 'M510 1270H630', 'M1030 1270H1150', 'M1600 1230H1680V1169H1730', 'M1600 1313H1730'],
  }),
  medTall: () => ({
    w: 1170, h: 2165, metal: 'copper', name: 'Logic plate',
    pockets: [[73, 0, 370, 40], [506, 0, 470, 40], [73, 193, 1071, 1470], [136, 256, 946, 727], [210, 340, 224, 24], [210, 800, 732, 98], [136, 1074, 38, 36]],
    cells: [[73, 70, 900, 100, ['Public app'], 'plain b', 60], [210, 400, 800, 90, ['Upload'], 'plain b', 60], [211, 580, 796, 172, ['A photo goes in here'], 'raised b', 54], [210, 1100, 860, 240, ['Consent, asked first'], 'raised', 54], [135, 1488, 948, 156, ['Sends it to the queue'], 'raised b', 52],
      [73, 1686, 450, 142, ['Queue', 'Holds photos'], 'raised', 50], [573, 1686, 571, 142, ['Worker', 'Reads the photo'], 'steel', 50],
      [73, 1852, 1071, 142, ['75% gate', 'Below it, no copy'], 'steel', 50], [73, 2018, 450, 136, ['Typed copy', 'Clear enough'], 'raised', 50], [573, 2018, 571, 136, ['Private admin', 'A person looks'], 'steel', 50]],
    runs: ['M298 1644V1686', 'M523 1757H573', 'M858 1828V1852', 'M298 1994V2018', 'M858 1994V2018'],
  }),
};

function plate(key) {
  const d = drawings[key]();
  const p = el('div', `under ${d.metal}`);
  p.tabIndex = -1; p.setAttribute('role', 'group'); p.setAttribute('aria-label', d.name);
  const draw = (html) => {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${d.w} ${d.h}`); svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = html; p.append(svg);
  };
  // Every cut is drawn twice: its shadowed wall, and its lit wall a pixel lower. Runs go over the pads, pockets under.
  const pockets = d.pockets.map(([x, y, w, h]) => `M${x} ${y}h${w}v${h}h${-w}z`).join(''), runs = d.runs.join('');
  draw(`<path class="cut-lit" d="${pockets}"/><path class="cut" d="${pockets}"/>`);
  d.cells.forEach(([x, y, w, h, lines, cls, size]) => {
    const c = el('div', `cell ${cls}`);
    c.style.cssText = `left:${x / d.w * 100}%;top:${y / d.h * 100}%;width:${w / d.w * 100}%;height:${h / d.h * 100}%;--s:${size / d.w * 100}cqw`;
    lines.forEach((t, i) => c.append(el(lines.length > 1 && !i ? 'strong' : 'span', '', t)));
    p.append(c);
  });
  draw(`<path class="groove-lit" d="${runs}"/><path class="groove" d="${runs}"/>${d.runs.map((r) => `<path class="run" pathLength="1" d="${r}"/>`).join('')}`);
  p.append(el('i', 'pass-light'));
  return p;
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));

/**
 * host holds .bed > .lid (the screen), .lift (the tab you pull) and .xbar (controls once it is open).
 * side 'top': plates rise and lie back above the exposed one. side 'left': the screen stands off to the left.
 */
export function xray(host, { plates, side = 'top', still = false, turn = 74, place, onChange, onReveal } = {}) {
  const lid = host.querySelector('.lid'), lift = host.querySelector('.lift'), bar = host.querySelector('.xbar') ?? document.querySelector(host.dataset.bar), bed = lid.parentElement;
  const unders = plates.map(plate);
  bed.prepend(...unders.slice().reverse()); // data at the bottom, logic directly under the screen
  const s = { a: 0, b: 0 };
  let open = false, shown = 0, drag = null, moved = false;

  const pose = (node, t, level, depth) => {
    // The free edge lifts first, then the weight follows.
    const tip = Math.pow(clamp01(t), .75) + Math.max(0, t - 1), go = t * t * (3 - 2 * t);
    const h = bed.offsetHeight, w = bed.offsetWidth, top = side === 'top', size = top ? h : w;
    const angle = tip * (top ? turn : 58), rad = angle * Math.PI / 180, moved = size * go * (top ? 1.035 : 1.05);
    // Held clear of the plate below: whatever part of the leaning screen is still over it stays in front of it.
    // When the next plate comes up as well, the screen steps forward to let it in underneath.
    const z = depth - level * 40 + Math.sin(clamp01(level) * Math.PI) * h * .6 + Math.sin(rad) * Math.min(size, Math.max(0, size - moved) / Math.cos(rad));
    node.style.transform = top
      ? `translate3d(0, ${-moved - level * h * .085}px, ${z}px) rotateX(${angle}deg)`
      : `translate3d(${-moved}px, ${-h * .02 * go}px, ${z}px) rotateY(${-angle}deg)`;
  };
  function draw() {
    const live = s.a > .0005;
    host.classList.toggle('lifting', live);
    unders.forEach((u, i) => { u.style.visibility = live && (i === 0 || s.b > .0005) ? 'visible' : 'hidden'; });
    if (live || lid.style.transform) pose(lid, s.a, s.b, 2);
    if (unders[1]) pose(unders[0], s.b, 0, 1);
    place?.(s.a);
  }
  function settleOn(n) {
    shown = n;
    bar.querySelectorAll('[data-plate]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.plate === n)));
    bar.querySelectorAll('[data-for]').forEach((c) => { c.hidden = +c.dataset.for !== n; });
    unders.forEach((u, i) => u.toggleAttribute('inert', i !== n));
  }
  /** A light crosses the exposed plate while the copper runs fill, from the source to the region it feeds. */
  function reveal() {
    const u = unders[shown], runs = u.querySelectorAll('.run');
    onReveal?.(shown);
    if (still) { runs.forEach((r) => { r.style.strokeDashoffset = 0; }); return; }
    gsap.fromTo(runs, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.1, stagger: .08, ease: 'power2.inOut', delay: .3, overwrite: true });
    gsap.fromTo(u.querySelector('.pass-light'), { xPercent: -140 }, { xPercent: 420, duration: 1.6, ease: 'power2.inOut', delay: .15, overwrite: true });
  }
  function set(next, { plate: n = 0, focus = true } = {}) {
    const was = open;
    open = next;
    lift.setAttribute('aria-expanded', String(open));
    host.classList.toggle('open', open);
    bar.classList.toggle('up', open);
    bar.toggleAttribute('inert', !open); lift.toggleAttribute('inert', open);
    onChange?.(open);
    if (open) { settleOn(Math.min(n, unders.length - 1)); reveal(); }
    const to = { a: open ? 1 : 0, b: open ? shown : 0 };
    if (still) { gsap.killTweensOf(s); Object.assign(s, to); draw(); }
    // It seats with a little give when it opens, and drops back with its own weight.
    else gsap.to(s, { ...to, duration: open ? 1.15 : .8, ease: open ? 'back.out(1.15)' : 'power3.inOut', onUpdate: draw, onComplete: draw, overwrite: true });
    // A plate with controls takes the focus itself, so the next Tab is its first control and the way back comes after them.
    if (open) unders[shown].style.visibility = 'visible'; // draw() gets there a frame later; a hidden plate cannot take the focus
    if (focus && was !== open) (!open ? lift : unders[shown].querySelector('button') ? unders[shown] : bar.querySelector('.shut')).focus({ preventScroll: true });
  }

  const start = (e) => {
    // Only a mouse pulls. Under a finger the tab and the screen are taps, so that a swipe always scrolls the page.
    if (open || e.button || e.pointerType !== 'mouse') return;
    drag = [e.clientX, e.clientY]; moved = false; e.currentTarget.setPointerCapture(e.pointerId); gsap.killTweensOf(s);
  };
  const move = (e) => {
    if (!drag) return;
    const up = drag[1] - e.clientY, d = side === 'top' ? up : Math.max(drag[0] - e.clientX, up);
    if (Math.abs(d) > 5 && !moved) { moved = true; settleOn(0); }
    if (!moved) return;
    s.a = 1 - Math.exp(-1.35 * Math.max(0, d) / (side === 'top' ? Math.min(bed.offsetHeight * .5, innerHeight * .36) : bed.offsetWidth * .7)); // heavier the higher it goes
    draw();
  };
  const end = () => { if (!drag) return; drag = null; if (moved) set(s.a > .5); };
  [lift, ...(lid.dataset.grab === undefined ? [] : [lid])].forEach((h) => { h.addEventListener('pointerdown', start); h.addEventListener('pointermove', move); h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end); });
  lift.addEventListener('click', () => { if (moved) { moved = false; return; } set(true); });
  // A click or tap on the screen itself lifts it too. A drag or a swipe is not a click, and neither is moving the light.
  let at = [0, 0];
  lid.addEventListener('pointerdown', (e) => { at = [e.clientX, e.clientY]; });
  lid.addEventListener('click', (e) => { if (!open && lift.offsetParent && Math.hypot(e.clientX - at[0], e.clientY - at[1]) < 6) set(true); });
  bar.querySelector('.shut').addEventListener('click', () => set(false));
  bar.querySelectorAll('[data-plate]').forEach((b) => b.addEventListener('click', () => {
    const n = +b.dataset.plate;
    if (n === shown) return;
    settleOn(n); reveal();
    if (still) { s.b = n; draw(); } else gsap.to(s, { a: 1, b: n, duration: 1.05, ease: n ? 'back.out(1.1)' : 'power3.inOut', onUpdate: draw, overwrite: true });
  }));
  [host, bar].forEach((n) => n.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); set(false); } }));
  bar.toggleAttribute('inert', true); lift.setAttribute('aria-expanded', 'false');
  settleOn(0); draw();
  /**
   * The journey from the layers chapter, in one second: a light leaves Save, runs to the rule, the plate tips to show the
   * data plate taking the result, and the light climbs into the screen. `stopped`: refused at the rule, it goes no further.
   */
  function light(then, stopped) {
    const [logic, data] = unders, hot = (u, d, t) => {
      const svg = u.querySelector('svg:last-of-type'), p = document.createElementNS(NS, 'path');
      p.setAttribute('class', 'hot'); p.setAttribute('pathLength', 1); p.setAttribute('d', d); svg.append(p);
      return tl.fromTo(p, { strokeDashoffset: .3 }, { strokeDashoffset: -1, duration: .42, ease: 'power1.inOut', onComplete: () => p.remove() }, t);
    };
    const tl = gsap.timeline(), last = (u) => [...u.querySelectorAll('.run')].map((r) => r.getAttribute('d')), way = last(logic);
    hot(logic, side === 'top' && way.length > 2 ? way[3] : way[0], 0);
    if (stopped) return tl;
    tl.to(s, { b: .34, duration: .3, ease: 'power2.out', onUpdate: draw }, .22).to(s, { b: 0, duration: .3, ease: 'power2.in', onUpdate: draw }, .52);
    last(data).forEach((d, i) => hot(data, d, .3 + (i % 2) * .06));
    if (way.length > 2) hot(logic, way[2], .62);
    tl.call(then, null, .74).fromTo(lid, { '--glow': 1 }, { '--glow': 0, duration: .6, ease: 'power2.out', immediateRender: false }, .78);
    return tl;
  }
  return { set, draw, light, plates: unders, get open() { return open; } };
}
