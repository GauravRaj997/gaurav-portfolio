// The building. Shared by the page (main.js) and the light baker (light/bake.mjs), so painted light always matches the walls.
// Units: x and f (forward) are multiples of the lens distance P, y is a multiple of the stage height H.
// Eye level is y = 0 and y grows downwards. A plane exactly 1 P in front of a squared-up eye is drawn at scale 1.

export const FLOOR = 0.42;
export const C = {
  pink: '#F2AFBE', red: '#CF2A1E', concrete: '#CFC9BE', cobalt: '#1F49C8', white: '#F3F4F6', night: '#16224A',
  amber: '#F2A71B', magenta: '#C8246F', clinic: '#F1EFEA', ply: '#D8B27C', paper: '#FFFFFF',
};

const LETTER = '#B51E12'; // a shade under the wall red, so the name keeps 3:1 on lit pink

function builder() {
  const planes = [];
  const occ = []; // only for the baker: boards and screens that block or give light
  const add = (id, room, o, u, v, col, more = {}) => planes.push({ id: `${room}-${id}`, room, o, u, v, col, ...more });

  /** A room with its floor, ceiling and walls. `door` is cut in the far wall; `near` is the door you came in by. */
  function room(name, [x0, x1], [f0, f1], top, col, { door, near, lights = [], paint = {} }) {
    const w = x1 - x0, d = f1 - f0, h = FLOOR - top;
    const cut = (dr, flip) => dr && { a: (flip ? x1 - dr[1] : dr[0] - x0) / w, b: (flip ? x1 - dr[0] : dr[1] - x0) / w, t: (dr[2] - top) / h };
    add('floor', name, [x0, FLOOR, f1], [w, 0, 0], [0, 0, -d], col.floor);
    add('ceil', name, [x0, top, f0], [w, 0, 0], [0, 0, d], col.ceil);
    add('left', name, [x0, top, f0], [0, 0, d], [0, h, 0], col.left ?? col.wall, { paint: paint.left });
    add('right', name, [x1, top, f1], [0, 0, -d], [0, h, 0], col.right ?? col.wall, { paint: paint.right });
    add('far', name, [x0, top, f1], [w, 0, 0], [0, h, 0], col.far ?? col.wall, { door: cut(door), paint: paint.far });
    add('near', name, [x1, top, f0], [-w, 0, 0], [0, h, 0], col.near ?? col.wall, { door: cut(near, true) });
    lights.forEach(([lx0, lx1, lf0, lf1, power, tint], i) =>
      add(`lamp${i}`, name, [lx0, top + 0.004, lf0], [lx1 - lx0, 0, 0], [0, 0, lf1 - lf0], '#FFFFFF', { emit: power, tint, lamp: i }));
  }
  /** The thickness of the wall between two rooms. */
  function jamb(name, [x0, x1, top], [f0, f1], col, floorCol) {
    const d = f1 - f0, h = FLOOR - top;
    add('sill', name, [x0, FLOOR, f1], [x1 - x0, 0, 0], [0, 0, -d], floorCol);
    add('lintel', name, [x0, top, f0], [x1 - x0, 0, 0], [0, 0, d], col);
    add('jl', name, [x0, top, f0], [0, 0, d], [0, h, 0], col);
    add('jr', name, [x1, top, f1], [0, 0, -d], [0, h, 0], col);
  }
  /** A box on the floor or hanging. faces: any of f(ront) l r t(op) b(ottom). */
  function box(id, name, [x0, x1], [f0, f1], [y0, y1], col, faces = 'flrt', more = {}) {
    const w = x1 - x0, d = f1 - f0, h = y1 - y0;
    if (faces.includes('f')) add(`${id}-f`, name, [x0, y0, f0], [w, 0, 0], [0, h, 0], col, more);
    if (faces.includes('l')) add(`${id}-l`, name, [x0, y0, f1], [0, 0, -d], [0, h, 0], col, more);
    if (faces.includes('r')) add(`${id}-r`, name, [x1, y0, f0], [0, 0, d], [0, h, 0], col, more);
    if (faces.includes('t')) add(`${id}-t`, name, [x0, y0, f1], [w, 0, 0], [0, 0, -d], col, more);
    if (faces.includes('b')) add(`${id}-b`, name, [x0, y1, f0], [w, 0, 0], [0, 0, d], col, more);
    occ.push({ o: [x0, y0, f1], u: [w, 0, 0], v: [0, h, 0], col, emit: 0 }); // back
  }
  return { planes, occ, room, jamb, box, add };
}

/** Right and forward vectors for a heading in degrees (positive turns right). */
export const heading = (deg) => { const a = deg * Math.PI / 180; return { look: [Math.sin(a), Math.cos(a)], right: [Math.cos(a), -Math.sin(a)] }; };

export function desktop() {
  const b = builder();
  const dHall = [-0.13, 0.6, -0.175], dIgri = [-0.8, -0.1, -0.24], dWinter = [0.6, 1.2, -0.24], dMed = [0.62, 1.2, -0.24], dShop = [2.3, 2.85, -0.24];

  b.room('hall', [-0.6, 0.66], [-0.75, 2.2], -0.82, { wall: C.pink, floor: C.concrete, ceil: '#F7DCDD' }, {
    door: dHall, paint: { left: LETTER, far: LETTER, right: LETTER },
    lights: [0.1, 0.55, 1.0, 1.45, 1.9].map((f) => [-0.42, 0.48, f, f + 0.09, 9]),
  });
  b.box('desk', 'hall', [-0.56, -0.035], [1, 1.3], [0.125, FLOOR], C.red, 'frt');
  b.jamb('j1', dHall, [2.2, 2.3], C.red, C.red);

  b.room('igri', [-1.5, 1.35], [2.3, 5.2], -0.8, { wall: C.cobalt, floor: '#E4E8F0', ceil: C.white }, {
    door: dIgri, near: dHall, lights: [[-1.15, -1.02, 2.6, 4.9, 9], [-0.12, 0.01, 2.6, 4.9, 9], [0.95, 1.08, 2.6, 4.9, 9]], paint: { left: '#3E6BF0' },
  });
  b.box('slab', 'igri', [-0.42, 0.04], [3.453, 3.52], [-0.4, FLOOR], C.cobalt, 'flrt');
  b.box('mono', 'igri', [0.1, 0.92], [3.7, 3.78], [-0.3, FLOOR], C.white, 'flrt');
  b.jamb('j2', dIgri, [5.2, 5.3], C.red, C.red);

  b.room('winter', [-1.3, 1.35], [5.3, 7.6], -0.78, { wall: C.night, floor: '#2B3866', ceil: '#101A3C', far: C.amber }, {
    door: dWinter, near: dIgri, lights: [[-1.1, 0.35, 7.2, 7.32, 15], [-0.6, 0.3, 5.9, 5.98, 5], [1.0, 1.08, 5.7, 7.1, 7]],
  });
  b.box('slab', 'winter', [-1.05, -0.62], [6.503, 6.56], [-0.36, FLOOR], C.night, 'frt');
  b.box('p1', 'winter', [-0.6, -0.32], [6.6, 6.78], [0.26, FLOOR], C.amber, 'flrt');
  b.box('p2', 'winter', [-0.29, -0.01], [6.78, 6.96], [0.14, FLOOR], C.amber, 'flrt');
  b.box('p3', 'winter', [-0.005, 0.255], [6.62, 6.8], [0.35, FLOOR], C.amber, 'flrt');
  b.jamb('j3', dWinter, [7.6, 7.7], C.magenta, C.magenta);

  b.room('medread', [-0.48, 2.45], [7.7, 10.1], -0.8, { wall: C.clinic, floor: '#DDE3E2', ceil: C.white, right: C.magenta }, {
    door: dMed, near: dWinter, lights: [[-0.3, 0.65, 8.4, 8.5, 8], [-0.3, 0.65, 9.4, 9.5, 8], [1.1, 2.15, 8.4, 8.5, 9], [1.1, 2.15, 9.4, 9.5, 9]], paint: { right: '#FFE3EE' },
  });
  b.jamb('j4', dMed, [10.1, 10.2], C.ply, C.ply);

  b.room('shop', [0.2, 2.95], [10.2, 12.2], -0.74, { wall: C.ply, floor: '#B9A07A', ceil: '#E6CDA0' }, {
    door: dShop, near: dMed, lights: [[0.45, 1.6, 11.2, 11.27, 11], [1.8, 2.7, 11.2, 11.27, 11]],
  });
  b.box('crate', 'shop', [1.72, 2.2], [11.72, 12.06], [-0.2, FLOOR], '#B98440', 'flrt');
  b.jamb('j5', dShop, [12.2, 12.3], C.red, C.red);

  b.room('exit', [1.6, 3.9], [12.3, 15], -0.8, { wall: C.red, floor: C.concrete, ceil: '#F7DCDD' }, {
    near: dShop, lights: [[2.0, 3.5, 12.9, 13.0, 11], [2.0, 3.5, 13.75, 13.85, 11], [2.0, 3.5, 14.5, 14.6, 9]], paint: { left: '#E8503F' },
  });

  // Where the eye rests. hz is the height of the horizon on screen, live is an operable exhibit.
  const stops = [
    { id: 'hall', room: 'hall', x: 0, f: 0, yaw: 0, hz: 0.64 },
    { id: 'igri', room: 'igri', x: 0.2, f: 2.45, yaw: 0, via: [[0.23, 1.3]] },
    { id: 'igri-x', room: 'igri', x: -0.46, f: 4.66, yaw: -90, live: true, via: [[-0.62, 2.95], [-0.72, 3.9]] },
    { id: 'winter', room: 'winter', x: -0.45, f: 5.5, yaw: 0, via: [[-0.45, 5.15]] },
    { id: 'winter-x', room: 'winter', x: 0.31, f: 7.04, yaw: 90, live: true, via: [[0.3, 6.05], [0.55, 6.6]] },
    { id: 'medread', room: 'medread', x: 0.85, f: 7.92, yaw: 30, via: [[0.78, 7.42]] },
    { id: 'medread-x', room: 'medread', x: 0.1, f: 9.06, yaw: 0, live: true, via: [[0.55, 8.45]] },
    { id: 'shop', room: 'shop', x: 0.93, f: 11.16, yaw: 0, live: true, via: [[0.55, 9.6], [0.92, 10.15]] },
    { id: 'shop-qa', room: 'shop', x: 1.96, f: 10.717, yaw: 0, live: true },
    { id: 'exit', room: 'exit', x: 2.68, f: 13.4, yaw: -90, live: true, via: [[2.57, 12.2]] },
    { id: 'contact', room: 'exit', x: 2.75, f: 13.96, yaw: 0, live: true },
  ];

  // Things the visitor reads or uses. at: stop they face, dx: sideways, d: distance, y: centre, w: width (P) when fixed by the scene,
  // bare: lettering straight on the wall, so it throws no shadow. shade: the part (top, height) that does.
  const boards = {
    desk: { at: 'hall', x0: -0.56, y0: 0.125, w: 0.525, hgt: FLOOR - 0.125, d: 1 },
    'igri-label': { at: 'igri', dx: -0.39, y: 0.0, w: 0.46, d: 1, bare: true },
    'igri-screen': { at: 'igri', dx: 0.31, y: 0.03, w: 0.82, d: 1.248, img: [1920, 1080], glow: '#EAF2F4' },
    'igri-x': { at: 'igri-x', dx: 0, y: -0.02, w: 0.98, d: 1 },
    'winter-label': { at: 'winter', dx: -0.385, y: 0.0, w: 0.43, d: 1, bare: true },
    'phone-1': { at: 'winter', dx: -0.01, bottom: 0.26, d: 1.12, w: 0.225, img: [1170, 2532], glow: '#2A6C96' },
    'phone-2': { at: 'winter', dx: 0.3, bottom: 0.14, d: 1.3, w: 0.225, img: [1170, 2532], glow: '#2A6C96' },
    'phone-3': { at: 'winter', dx: 0.575, bottom: 0.35, d: 1.14, w: 0.225, img: [1170, 2532], glow: '#2A6C96' },
    'winter-x': { at: 'winter-x', dx: 0, y: -0.02, w: 1.02, d: 1, bare: true },
    'medread-label': { at: 'medread', dx: -0.37, y: 0.0, w: 0.44, d: 1 },
    'medread-screen': { at: 'medread', dx: 0.3, y: 0.0, w: 0.86, d: 1.34, img: [2880, 1800], glow: '#EAF3EA' },
    'medread-x': { at: 'medread-x', dx: 0, y: -0.02, w: 0.96, d: 1, bare: true },
    'shop-screen': { at: 'shop', dx: -0.39, y: 0.02, w: 0.44, d: 1, img: [1200, 850], glow: '#1B2A33' },
    shop: { at: 'shop', dx: 0.235, y: 0.02, w: 0.74, d: 1, shade: [-0.18, 0.5] },
    'shop-qa': { at: 'shop-qa', dx: 0, y: 0.09, w: 0.46, d: 1, bare: true },
    exit: { at: 'exit', dx: -0.2, y: -0.02, w: 0.66, d: 1 },
    background: { at: 'exit', dx: 0.36, y: 0.0, w: 0.38, d: 1 },
    contact: { at: 'contact', dx: 0, y: -0.02, w: 1.05, d: 1, bare: true },
  };
  return finish(b, stops, boards, 1);
}

export function phone() {
  const b = builder();
  const X = [-0.46, 0.46], door = [-0.29, 0.29, -0.2], top = -0.66, D = 2.55;
  const at = [2, 4.65, 7.3, 9.95, 12.6]; // near wall of each room after the hall
  const lamps = (f, p = 9, n = 3) => Array.from({ length: n }, (_, i) => [-0.3, 0.3, f + 0.45 + i * 0.8, f + 0.53 + i * 0.8, p]);

  b.room('hall', X, [-0.5, 1.9], -1.02, { wall: C.pink, floor: C.concrete, ceil: '#F7DCDD' }, {
    door, paint: { left: LETTER, far: LETTER, right: LETTER }, lights: [0, 0.4, 0.8, 1.2, 1.6].map((f) => [-0.3, 0.3, f, f + 0.08, 9]),
  });
  b.jamb('j1', door, [1.9, 2], C.red, C.red);
  const rooms = [
    ['igri', { wall: C.cobalt, floor: '#E4E8F0', ceil: C.white }, C.red],
    ['winter', { wall: C.night, floor: '#2B3866', ceil: '#101A3C', far: C.amber, right: C.amber }, C.magenta],
    ['medread', { wall: C.clinic, floor: '#DDE3E2', ceil: C.white, left: C.magenta, far: C.clinic }, C.ply],
    ['shop', { wall: C.ply, floor: '#B9A07A', ceil: '#E6CDA0' }, C.red],
    ['exit', { wall: C.red, floor: C.concrete, ceil: '#F7DCDD' }, null],
  ];
  rooms.forEach(([name, col, next], i) => {
    const f = at[i];
    b.room(name, X, [f, f + D], top, col, { near: door, door: next ? door : undefined, lights: lamps(f, name === 'winter' ? 11 : 9) });
    if (next) b.jamb(`j${i + 2}`, door, [f + D, f + D + 0.1], next, next);
  });

  const [ig, wi, me, sh, ex] = at;
  const stops = [{ id: 'hall', room: 'hall', x: 0, f: 0, yaw: 0, hz: 0.63 }];
  for (const [name, f, live] of [['igri', ig], ['winter', wi], ['medread', me], ['shop', sh, true]]) {
    stops.push({ id: name, room: name, x: 0, f: f + 0.1, yaw: 0, live }, { id: name === 'shop' ? 'shop-qa' : `${name}-x`, room: name, x: 0, f: f + 1.25, yaw: 0, live: true });
  }
  stops.push({ id: 'exit', room: 'exit', x: 0, f: ex + 0.1, yaw: 0, live: true }, { id: 'background', room: 'exit', x: 0, f: ex + 0.75, yaw: 0, live: true }, { id: 'contact', room: 'exit', x: 0, f: ex + D - 1.04, yaw: 0, live: true });

  // fly: 'out' lifts away when you move on, 'in' is lowered as you arrive, 'both'.
  const w = 0.62;
  const boards = {
    desk: { at: 'hall', dx: 0, bottom: 0.3, w: 0.64, d: 1, fly: 'down' },
    'igri-label': { at: 'igri', dx: 0, bottom: 0.41, w, d: 1, fly: 'out' },
    'igri-screen': { at: 'igri', dx: 0, y: -0.165, w: 0.5, d: 1.3, img: [780, 1688], glow: '#EAF2F4', fly: 'out' },
    'igri-x': { at: 'igri-x', dx: 0, y: 0, w, d: 1, fly: 'both' },
    'winter-label': { at: 'winter', dx: 0, bottom: 0.41, w, d: 1, fly: 'out' },
    'phone-1': { at: 'winter', dx: -0.255, y: -0.14, d: 1.42, w: 0.27, img: [1170, 2532], glow: '#2A6C96', fly: 'out' },
    'phone-2': { at: 'winter', dx: 0.03, y: -0.2, d: 1.34, w: 0.27, img: [1170, 2532], glow: '#2A6C96', fly: 'out' },
    'phone-3': { at: 'winter', dx: 0.3, y: -0.09, d: 1.46, w: 0.27, img: [1170, 2532], glow: '#2A6C96', fly: 'out' },
    'winter-x': { at: 'winter-x', dx: 0, y: 0, w, d: 1, fly: 'both' },
    'medread-label': { at: 'medread', dx: 0, bottom: 0.41, w, d: 1, fly: 'out' },
    'medread-screen': { at: 'medread', dx: 0, y: -0.165, w: 0.5, d: 1.3, img: [1170, 2532], glow: '#EAF3EA', fly: 'out' },
    'medread-x': { at: 'medread-x', dx: 0, y: 0, w, d: 1, fly: 'both' },
    shop: { at: 'shop', dx: 0, y: 0, w, d: 1, fly: 'out' },
    'shop-qa': { at: 'shop-qa', dx: 0, y: 0, w, d: 1, fly: 'both' },
    exit: { at: 'exit', dx: 0, y: -0.01, w, d: 1, fly: 'out' },
    background: { at: 'background', dx: 0, y: 0, w, d: 1, fly: 'both' },
    contact: { at: 'contact', dx: 0, y: 0, w, d: 1, bare: true },
  };
  return finish(b, stops, boards, 1.5);
}

function finish(b, stops, boards, lens) {
  for (const s of stops) { s.hz ??= 0.5; s.via ??= []; }
  const rooms = [...new Set(b.planes.map((p) => p.room))];
  return { planes: b.planes, occ: b.occ, stops, boards, rooms, lens };
}
