// The front plate as a machine: nine bodies of real thickness, the joints between them, the display under them, the four arms that hold it, and four captive screws.
// At rest it is the letter, to the engraving. src/object/mechanism.ts says where everything is; this file only builds it and puts it there.
import { BufferAttribute, BufferGeometry, CylinderGeometry, Float32BufferAttribute, Group, type Material, Mesh, type MeshPhysicalMaterial, Path, ShapeGeometry, Vector2 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Point } from './engrave';
import { BOLTS, circle, hole, pathOf, shapeOf, slab } from './geometry';
import type { Cut, Glass } from './materials';
import { ARM, armAt, BEZEL, type Body, BODIES, BRACKET, CAP, CORNERS, deep, DISPLAY, displayOutline, type Frame, GLASS_BACK, HEELS, HOLLOW, JOINT, JOINTS, NAMES, outlineOf, PINS, ridges, RIM, runIn, SCREW, type Shape, SHOE, shoeAt, shortened, turned } from './mechanism';

/** The triangles of one group (0 the flat faces, 1 the edges), as a geometry of their own. */
function only(g: BufferGeometry, group: 0 | 1): BufferGeometry {
  const { start = 0, count = 0 } = g.groups[group] ?? {}, out = new BufferGeometry();
  for (const name of ['position', 'normal', 'uv', 'trim']) { const a = g.getAttribute(name); if (a instanceof BufferAttribute) out.setAttribute(name, new Float32BufferAttribute(a.array.slice(start * a.itemSize, (start + count) * a.itemSize), a.itemSize)); }
  return out;
}
const flat = (g: BufferGeometry): BufferGeometry[] => [only(g, 0), only(g, 1)];
const joined = (parts: BufferGeometry[]) => { const g = mergeGeometries(parts); parts.forEach((p) => { p.dispose(); }); return g; };
/** A slab whose front lies at `front`. */
const plank = (outline: readonly Point[], front: number, back: number, bevel: number, seg: number, holes: Path[] = []) => slab(shapeOf(outline, holes), front - back, bevel, seg).translate(0, 0, back);
const rect = ([x0, y0, x1, y1]: readonly [number, number, number, number], d = 0): Point[] => [[x0 + d, y0 + d], [x1 - d, y0 + d], [x1 - d, y1 - d], [x0 + d, y1 - d]];
const boltsIn = (name: Body, r: number) => { const i = CORNERS.findIndex((c) => c === name), [x, y] = BOLTS[i] ?? []; return x === undefined || y === undefined ? [] : [hole(x, y, r)]; };
/** Two fine grooves along a conductor. */
const grooves = ([x0, y0, x1, y1]: readonly [number, number, number, number]): Path[] => {
  const lying = x1 - x0 > y1 - y0, end = .045, thin = .0045;
  return [.32, .68].map((k) => { const c = lying ? y0 + (y1 - y0) * k : x0 + (x1 - x0) * k, r: Point[] = lying ? rect([x0 + end, c - thin, x1 - end, c + thin]) : rect([c - thin, y0 + end, c + thin, y1 - end]); return new Path(r.map(([x, y]) => new Vector2(x, y))); });
};

export interface Front {
  /** Everything the front plate is made of, the display included. */ plate: Group;
  set(frame: Frame, screwsOut: (i: number) => number): void;
  /** For the viewer: names on screen, edges, one body alone. */ readonly bodies: Record<Body, Group>;
}
interface Metals { polished: Material; enamel: Material; copper: MeshPhysicalMaterial; graphite: Material; bed: Material; bezel: Material; gasket: Material }

export function front({ polished, enamel, copper, graphite, bed, bezel, gasket }: Metals, face: Cut, display: Glass, seg: number, shape: Shape): Front {
  const plate = new Group(), bodies = {} as Record<Body, Group>, inner = {} as Record<Body, Group>, lips = new Map<'left' | 'top' | 'bottom', Mesh>();
  const mesh = (parent: Group, g: BufferGeometry, m: Material) => { const o = new Mesh(g, m); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  /** Deep in a hollow nobody sees a shadow of it. */
  const quiet = (o: Mesh) => { o.castShadow = false; return o; };
  const band = (run: readonly Point[]) => [...run, ...runIn(run, RIM.wide).reverse()];

  for (const name of NAMES) {
    const body = new Group(), core = new Group(), { outer } = BODIES[name], thick = deep(name);
    // The rim: a polished ridge along the outside, whole above and hollow below where a sleeve runs. Never along a seam.
    if (outer.length) {
      const rim = [plank(band(outer), 0, -RIM.thick, .012, seg + 1)], hollow = HOLLOW[name];
      if (hollow) rim.push(plank(band(shortened(outer, ...hollow)), -RIM.thick - .001, -RIM.deep, .006, 1));
      mesh(body, joined(rim.flatMap(flat)), enamel);
    }
    const rest: BufferGeometry[] = [];
    for (const [i, o] of ridges(name).entries()) {
      if (i === 0 && (name === 'left' || name === 'top' || name === 'bottom')) { lips.set(name, mesh(body, plank(o, 0, -CAP, .012, seg), enamel)); rest.push(plank(o, -CAP, -thick, .001, 1)); } else rest.push(plank(o, 0, -thick, .012, seg));
    }
    const panel = plank(outlineOf(name, .092), -.004, -.104, .0015, seg, boltsIn(name, .105));
    if (name === 'left') rest.push(plank(outlineOf(name, .045), -.142, -.17, .003, 1));
    if (name === 'arm') rest.push(plank(outlineOf(name, .045), -.112, -thick, .003, 1));
    mesh(core, only(panel, 0), face.material); mesh(core, joined([only(panel, 1), ...rest.flatMap(flat)]), enamel);
    body.add(core); plate.add(body); bodies[name] = body; inner[name] = core;
  }

  // Current climbs the frame's copper once it is shut. The height is the room's: the same for every part.
  const charge = { value: 0 }, run = { value: 0 }, wire = copper.clone(); wire.onBeforeCompile = (s, r) => {
    copper.onBeforeCompile(s, r); Object.assign(s.uniforms, { charge, run });
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float charge, run;\nvoid main() {')
      .replace('#include <emissivemap_fragment>', 'float up = (vRoom.y + 1.75) / 3.3, tip = up - run; totalEmissiveRadiance += vec3(1.5, .46, .12) * charge * (.45 + .55 * bright) * (tip > 0. ? exp(-tip * 24.) : .32 + .9 * exp(tip * 9.));');
  };
  wire.customProgramCacheKey = () => 'worked-wire';

  const joints = JOINTS.map((j) => {
    const down = j.low ? JOINT.low : 0, { bar, bed: base, sleeve: ring } = JOINT, floor = new Group(), sleeve = new Group();
    quiet(mesh(floor, plank(rect(j.bed), base[0] + down, base[1] + down, .003, 1), bed));
    quiet(mesh(floor, joined(j.bars.flatMap((b) => {
      // A bar with a raised collar at each end, where it is clamped.
      const lying = b[2] - b[0] > b[3] - b[1], collar = (at: number): Point[] => (lying ? rect([at - .016, b[1] - .008, at + .016, b[3] + .008]) : rect([b[0] - .008, at - .016, b[2] + .008, at + .016]));
      return [plank(rect(b), bar[0] - .004 + down, bar[1] + down, .003, 2, grooves(b)), ...(lying ? [b[0] + .02, b[2] - .02] : [b[1] + .02, b[3] - .02]).map((p) => plank(collar(p), bar[0] + down, bar[1] + down, .002, 1))].flatMap(flat);
    })), wire));
    mesh(sleeve, plank(rect(j.sleeve), ring[0], ring[1], .008, 2), enamel); plate.add(floor, sleeve);
    return { ...j, floor, sleeve };
  });
  quiet(mesh(inner.bottomRight, plank(BRACKET.shape, BRACKET.front, BRACKET.back, .003, 1), bed));

  // The display: one pane, a dark carrier behind it, and the bezel that no gap interrupts.
  const d = DISPLAY[shape], screen = new Group(), ring = plank(displayOutline(d, BEZEL.wide), BEZEL.proud, -GLASS_BACK, .008, seg, [pathOf(displayOutline(d))]);
  mesh(screen, joined(flat(ring)), bezel); mesh(screen, plank(displayOutline(d, .004), -.004, -GLASS_BACK, .001, 1), gasket);
  mesh(screen, joined(CORNERS.flatMap((_, i) => { const { o, screws } = shoeAt(i, d); return [plank(o, SHOE.front, -GLASS_BACK, .005, 2, screws.map(([x, y]) => hole(x, y, .012, 16))), ...screws.map(([x, y]) => plank(circle(x, y, .0115, 16), SHOE.front - .004, -GLASS_BACK, .002, 1))].flatMap(flat); })), polished);
  const pane = new Mesh(new ShapeGeometry(shapeOf(displayOutline(d))), display.material); pane.renderOrder = 2; screen.add(pane); plate.add(screen);
  /** The piece of rim the letter does not have. */
  const fourth = mesh(plate, plank(rect([1.112, .203, 1.2, .617]), 0, -.09, .01, 2), enamel);

  const slides = CORNERS.map((name, i) => {
    const [hx, hy] = HEELS[i] ?? [0, 0], [px, py] = PINS[i] ?? [0, 0], { front: z, thick, long, s: [far, mid, near] } = ARM;
    const pair = ([a, b]: readonly [number, number], x0: number) => [a, -b].flatMap((y) => flat(plank(rect([x0, y, long, y + b - a]), z, z - thick, .003, 1))), across = (x: number, h: number) => flat(plank(rect([x, -h, x + .03, h]), z, z - thick, .003, 1));
    const post = (r: number, top: number, back: number) => { const g = new CylinderGeometry(r, r, top - back, 20).rotateX(Math.PI / 2).translate(0, 0, (top + back) / 2).toNonIndexed(); g.setAttribute('trim', new Float32BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(.5), 1)); return g; };
    mesh(inner[name], post(.02, -.1, z - thick).translate(hx, hy, 0), polished);
    const parts = [mesh(plate, joined([...pair(far, 0), ...across(0, far[1])]), enamel), mesh(plate, joined([...pair(mid, 0), ...across(0, mid[1])]), polished), mesh(plate, joined(flat(plank(rect([0, -near[1], long, near[1]]), z, z - thick, .003, 1, [hole(long - .03, 0, .0135, 14)]))), enamel)] as const;
    quiet(mesh(screen, post(.012, -.004, -.35).translate(px, py, 0), polished));
    return { name, parts };
  });

  // Captive screws in collars, seated flush in the face.
  const head = plank(circle(0, 0, SCREW.head, 32), -.012, -.1, .014, 3, [hole(0, 0, .045, 6)]), shank = new CylinderGeometry(SCREW.shank, SCREW.shank, -SCREW.end - .06, 20).rotateX(Math.PI / 2).translate(0, 0, (SCREW.end - .06) / 2);
  const screws = CORNERS.map((name, i) => {
    const one = new Group(), [x, y] = BOLTS[i] ?? [0, 0]; one.position.set(x, y, 0); mesh(one, joined(flat(head.clone())), polished); mesh(one, shank, polished);
    mesh(inner[name], plank(circle(x, y, .128, 36), .004, -.03, .004, 2, [hole(x, y, .095, 36)]), graphite); inner[name].add(one); return one;
  });

  return {
    plate, bodies,
    set(f, screwsOut) {
      charge.value = Math.max(0, f.charge); run.value = f.run;
      for (const name of NAMES) { const { x, y, z, sink } = f.bodies[name]; bodies[name].position.set(x, y, z); inner[name].position.z = -sink; }
      for (const { on, between, rises, floor, sleeve } of joints) {
        const p = f.bodies[on], q = between ? f.bodies[between] : p, y = (p.y + q.y) / 2 + (rises ? f.rise : 0);
        floor.position.set(p.x, y, p.z - p.sink); sleeve.position.set(p.x, y, p.z);
      }
      for (const [name, lip] of lips) lip.position.set(...f.lips[name], 0);
      screen.position.z = f.display; fourth.position.set(f.fourth[0], 0, f.fourth[1]);
      slides.forEach(({ name, parts }, i) => { const { at, angle, from } = armAt(i, f), b = f.bodies[name], c = Math.cos(angle), s = Math.sin(angle); parts.forEach((o, k) => { const t = from[k] ?? 0; o.position.set(at[0] + c * t, at[1] + s * t, b.z - b.sink); o.rotation.z = angle; }); });
      screws.forEach((one, i) => { const out = screwsOut(i); one.position.z = Math.max(0, out) * SCREW.travel; one.rotation.z = turned(out); });
    },
  };
}
