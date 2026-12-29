// The front plate as a machine: nine bodies of real thickness, the copper slides between them, and the two halves of the display.
// At rest it is the letter, to the engraving. src/object/mechanism.ts says where everything is; this file only builds it and puts it there.
import { BufferAttribute, BufferGeometry, CylinderGeometry, Float32BufferAttribute, Group, type Material, Mesh, MeshPhysicalMaterial, Path, ShapeGeometry, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Point } from './engrave';
import { BOLTS, hole, shapeOf, slab } from './geometry';
import type { Cut, Glass } from './materials';
import { type Body, BODIES, CAP, type Concept, DISPLAY, displayOutline, FORK, FORKS, type Frame, groove, NAMES, outlineOf, REACH, BRACKET, ridges, runIn, SLIDES, SPINE, WAY } from './mechanism';

/** The triangles of one group (0 the flat faces, 1 the edges), as a geometry of their own. */
function only(g: BufferGeometry, group: 0 | 1): BufferGeometry {
  const { start = 0, count = 0 } = g.groups[group] ?? {}, out = new BufferGeometry();
  for (const name of ['position', 'normal', 'uv', 'trim']) { const a = g.getAttribute(name); if (a instanceof BufferAttribute) out.setAttribute(name, new Float32BufferAttribute(a.array.slice(start * a.itemSize, (start + count) * a.itemSize), a.itemSize)); }
  return out;
}
const joined = (parts: BufferGeometry[]) => { const g = mergeGeometries(parts); parts.forEach((p) => { p.dispose(); }); return g; };
const lowered = (g: BufferGeometry, front: number, thick: number) => g.translate(0, 0, front - thick);
const bar = (x0: number, y0: number, x1: number, y1: number): Point[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const boltsIn = (name: Body, r: number) => BOLTS.filter(([x, y]) => (WAY[name][0] * x > 0 && WAY[name][1] * y > 0)).map(([x, y]) => hole(x, y, r));

const AXIS = new Vector3();
/** Width of the edge that stays visible round the display. */
export const LINE = .007;
export interface Front {
  /** Everything that belongs to the plate. */ plate: Group;
  /** The half of the display that waits under the plate. */ glass: Group;
  set(frame: Frame): void;
  /** For the viewer: names on screen, edges, one body alone. */ readonly bodies: Record<Body, Group>;
}

export function front({ steel, enamel, copper, gasket, face, display, seg, concept }: { steel: Material; enamel: Material; copper: MeshPhysicalMaterial; gasket: Material; face: Cut; display: Glass; seg: number; concept: Concept }): Front {
  const plate = new Group(), bodies = {} as Record<Body, Group>;
  const mesh = (parent: Group, g: BufferGeometry, m: Material) => { const o = new Mesh(g, m); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  /** Hinges of the folding leaves lie along the outer edge. */
  const hinges = new Map<Body, { at: Point; along: Point }>(), inner = new Map<Body, Group>(), slats = new Map<Body, [Group, Group]>(), lips = new Map<'left' | 'top' | 'bottom', Mesh>();

  for (const name of NAMES) {
    const body = new Group(), core = new Group(), { outer } = BODIES[name];
    // The rim: a polished ridge along the outside, and another along the opening. Never along a seam.
    if (outer.length) mesh(body, lowered(slab(shapeOf([...outer, ...runIn(outer, .088).reverse()]), .17, .012, seg + 1), 0, .17), enamel);
    const rest: BufferGeometry[] = [];
    const holds = concept === 'chassis' && (name === 'left' || name === 'top' || name === 'bottom');
    for (const [i, o] of ridges(name).entries()) {
      const ridge = shapeOf(concept === 'nested' ? o.map(([x, y]): Point => [Math.min(x, .799), y]) : o);
      if (holds && i === 0) { const lip = mesh(body, lowered(slab(ridge, CAP, .012, seg), 0, CAP), enamel); lips.set(name, lip); rest.push(lowered(slab(ridge, .17 - CAP, .001, 1), -CAP, .17 - CAP)); } else { const deep = concept === 'chassis' && FORKS.some((f) => f.on === name) ? -FORK.back : .17; rest.push(lowered(slab(ridge, deep, .012, seg), 0, deep)); }
    }
    if (concept === 'nested' && outer.length) {
      // Slats: the same face in three bands, each to slide under the one outside it.
      // At the letter's opening the slats end square, and nothing of an inner slat may start further out than its band.
      const square = outer.map(([x, y]): Point => [x, x === 1.2 && y === .62 ? .621 : x === 1.2 && y === .2 ? .199 : y]), band = (d: number): Point[] => runIn(square, d);
      const cuts = [band(.092), band(.205), band(.4)], last = outlineOf(name, .092).slice(outer.length).map(([x, y]): Point => [name === 'topRight' || name === 'right' ? Math.min(x, .8) : x, y]);
      const make = (a: Point[], b: Point[], parent: Group) => { const g = slab(shapeOf([...a, ...[...b].reverse()]), .1, .004, seg); g.translate(0, 0, -.104); mesh(parent, only(g, 0), face.material); mesh(parent, only(g, 1), enamel); };
      const a = cuts[0] ?? [], b = cuts[1] ?? [], c = cuts[2] ?? [], one = new Group(), two = new Group();
      make(a, b, core); make(b, c, one);
      const g = slab(shapeOf([...c, ...last]), .1, .004, seg); g.translate(0, 0, -.104); mesh(two, only(g, 0), face.material); mesh(two, joined([only(g, 1), ...rest.flatMap((r) => [only(r, 0), only(r, 1)])]), enamel);
      core.add(one, two); slats.set(name, [one, two]);
    } else {
      const panel = lowered(slab(shapeOf(outlineOf(name, .092), boltsIn(name, .105)), .1, .0015, seg), -.004, .1), back = name === 'right' || (concept === 'chassis' && name !== 'left' && name !== 'arm') ? null : lowered(slab(shapeOf(outlineOf(name, .045), boltsIn(name, .06)), .028, .003, 1), -.142, .028);
      mesh(core, only(panel, 0), face.material);
      mesh(core, joined([only(panel, 1), ...[...rest, ...(back ? [back] : [])].flatMap((g) => [only(g, 0), only(g, 1)])]), enamel);
    }
    body.add(core); plate.add(body); bodies[name] = body; inner.set(name, core);
    const [a, b] = name === 'arm' ? [[.523, 0], [.523, .1]] as const : name === 'right' ? [[1.108, 0], [1.108, .1]] as const : outer.length === 2 ? runIn(outer, .092) : runIn(outer, .092).slice(1, 3);
    if (a && b) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); hinges.set(name, { at: [a[0], a[1]], along: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }); }
  }

  // Copper: what holds the bodies together while they travel, and what the current runs through.
  const live = { value: 0 }, wire = copper.clone(); wire.onBeforeCompile = (s, r) => {
    copper.onBeforeCompile(s, r); s.uniforms['charge'] = live;
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float charge;\nvoid main() {').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(1.5, .46, .12) * charge * (.55 + .45 * bright);');
  };
  wire.customProgramCacheKey = () => 'worked-wire';
  let reach: Mesh | null = null;
  const spine = new Group(), floats: [Mesh, Body, Body][] = [], forks: [Mesh, Point][] = [];
  if (concept === 'chassis') {
    for (const { on, between, box } of SLIDES) { const o = mesh(between ? plate : inner.get(on) ?? plate, lowered(slab(shapeOf(bar(...box), [new Path(groove(box).map(([x, y]) => new Vector2(x, y)))]), .03, .006, 2), -.108, .03), wire); if (between) floats.push([o, on, between]); }
    mesh(spine, lowered(slab(shapeOf(bar(...SPINE), [new Path(groove(SPINE).map(([x, y]) => new Vector2(x, y)))]), .03, .006, 2), -.1425, .03), wire);
    mesh(inner.get('bottomRight') ?? plate, lowered(slab(shapeOf(BRACKET), .03, .004, 2), -.108, .03), wire);
    for (const { on, u, shape } of FORKS) forks.push([mesh(inner.get(on) ?? plate, lowered(slab(shapeOf(shape), FORK.thick, .005, 2), FORK.back, FORK.thick), wire), u]);
    reach = mesh(inner.get('topRight') ?? plate, lowered(slab(shapeOf(REACH), .03, .006, 2), -.108, .03), wire);
  } else mesh(spine, lowered(slab(shapeOf(bar(.93, -.4, 1.1, .16)), .032, .006, 2), -.107, .032), wire);
  inner.get('right')?.add(spine);

  // The display's other half: black glass in the shape of the letter, on its own thin carrier.
  const { w } = DISPLAY[concept], outside = displayOutline(DISPLAY[concept]), glass = new Group();
  const half = (x: number, round: Point[]): Point[] => [[x, .62], ...round, [x, .2], [-.02, .2], [-.02, -.16], [.54, -.72], [-.44, -.72], [-.6, -.56], [-.6, .56], [-.44, .72], [.5, .72], [.6, .62]];
  const carrier = lowered(slab(shapeOf(half(w, outside)), .028, .003, 2), .001, .028);
  mesh(glass, only(carrier, 0), gasket); mesh(glass, only(carrier, 1), steel); // its polished edge is the thin line round the display
  const pane = new Mesh(new ShapeGeometry(shapeOf(half(w - LINE, displayOutline({ w: w - LINE, h: DISPLAY[concept].h - LINE, cut: DISPLAY[concept].cut - LINE * .6 })))), display.material); pane.position.z = .0015; pane.renderOrder = 2; glass.add(pane);

  const rods = new Group(), rod = new CylinderGeometry(.048, .048, 1, 24).rotateX(Math.PI / 2).translate(0, 0, -.5); rods.position.z = -.03; glass.add(rods);
  for (const [x, y] of BOLTS) mesh(rods, rod, wire).position.set(x, y, 0);

  return {
    plate, glass, bodies,
    set(f) {
      live.value = Math.max(0, f.charge);
      for (const name of NAMES) {
        const { x, y, z, sink, fold } = f.bodies[name], body = bodies[name], core = inner.get(name); body.position.set(x, y, z); if (!core) continue;
        core.position.set(0, 0, -sink); core.rotation.set(0, 0, 0);
        const hinge = hinges.get(name);
        if (fold && hinge) {
          const { at: [hx, hy], along: [ux, uy] } = hinge; core.matrixAutoUpdate = true;
          core.quaternion.setFromAxisAngle(AXIS.set(ux, uy, 0), -fold); core.position.set(hx, hy, -.004); core.position.sub(AXIS.set(hx, hy, -.004).applyQuaternion(core.quaternion));
        }
        slats.get(name)?.forEach((s, i) => { const [out, down] = f.slats[i] ?? [0, 0], [wx, wy] = WAY[name]; s.position.set(wx * out, wy * out, down); });
      }
      for (const [o, a, b] of floats) { const p = bodies[a].position, q = bodies[b].position; o.position.set(p.x, (p.y + q.y) / 2, p.z - f.bodies[a].sink); }
      for (const [name, lip] of lips) lip.position.set(...f.lips[name], 0);
      for (const [o, u] of forks) o.position.set(u[0] * f.forks, u[1] * f.forks, 0);
      if (reach) reach.position.y = -f.reach;
      spine.position.y = f.spine; glass.position.z = f.display;
      rods.visible = f.rods > .01; rods.scale.z = Math.max(.01, f.rods); // each slides out of itself, like an aerial
    },
  };
}
