// The monogram: a square-shouldered G (its tongue is cut on the diagonal, the leg of an R), machined from four plates and four bolts, with
// one piece of dark glass where the letter was cut out. Behind that glass is a real page: see glass() in materials.ts.
import {
  ACESFilmicToneMapping, AdditiveBlending, type BufferGeometry, Color, CylinderGeometry, DirectionalLight, Group, type Material, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PointLight, Scene, ShapeGeometry, SphereGeometry, SpotLight, Sprite, SpriteMaterial, Vector3, WebGLRenderer,
} from 'three';
import { at, PLATES, PORT, type Point } from './engrave';
import { BLOCK, BOLTS, circle, CORE, G, hole, inset, pathOf, shapeOf, slab } from './geometry';
import { cut, glass, materials, painted, studio } from './materials';

/** Where a part is and how it is turned. x to the right, y up, z towards the viewer, in units of the letter (2.4 wide, 2.6 high). */
export type Place = readonly [x: number, y: number, z: number, rx: number, ry: number, rz: number];
/** The front of each part when the monogram is bolted together, front to back. The glass sits deep in the letter. */
export const PARTS = ['face', 'logic', 'data', 'base', 'glass', 'bolts'] as const;
export type Part = (typeof PARTS)[number];
export const CLOSED: Record<Part, Place> = { face: [0, 0, 0, 0, 0, 0], logic: [0, 0, -.2, 0, 0, 0], data: [0, 0, -.53, 0, 0, 0], base: [0, 0, -.72, 0, 0, 0], glass: [0, 0, -.3, 0, 0, 0], bolts: [0, 0, 0, 0, 0, 0] };
/** The turning point of the whole object, behind its front. */
const MIDDLE = .5;
/** The finished screen on the front plate, in the same units. The page's own element is laid over exactly this. */
export const SCREEN = { width: 2.24, height: 2.44 } as const;
const FLOOR = -1.385;

/** Everything about one frame. Whoever poses the object writes here and calls render(). */
export interface ObjectState {
  /** Camera: angle round, angle up, height of the view in object units, and where the middle of the object sits in the frame, 0 to 1. */
  az: number; el: number; span: number; x: number; y: number;
  parts: Record<Part, Place>;
  /** 0 standing, 1 lying on its back. */
  lay: number;
  /** -1 the strip is behind camera left, 0 resting, 1 it has crossed to the right. */
  light: number; gain: number; key: number; paint: number;
  bench: number;
  /** The glass in the letter: 1 dark, 0 clear. */
  sleep: number;
  /** How much of the front plate the light has turned into screen. */
  wake: number;
  /** One light through the plates: leg number and fraction, or -1 for none. */
  trip: number; rest: number;
}

export interface MachinedObject {
  readonly state: ObjectState;
  resize(width: number, height: number, pixelRatio: number): void;
  render(): void;
  /** Screen position of a point on a part, in canvas pixels. */
  project(part: Part, x: number, y: number, z?: number): Point;
  /** Shaders and pictures reach the graphics card in small steps, so the page keeps scrolling meanwhile. */
  ready(): Promise<unknown>;
  /** For tests and the performance notes. */
  readonly cost: () => { calls: number; triangles: number; textures: number; geometries: number; programs: number };
}

type PlateIndex = 0 | 1 | 2 | 3;
const PLATE_PART = ['face', 'logic', 'data', 'base'] as const;
type Leg = { on: PlateIndex; way: 0 | 1 } | { through: Point; from: PlateIndex; to: PlateIndex };
/** One trip: along a plate, across the gap, and so on; home from the last plate through the hole they all share. */
const TRIP: readonly Leg[] = [
  { on: 0, way: 0 }, { through: PORT.save, from: 0, to: 1 }, { on: 1, way: 0 }, { through: PORT.checked, from: 1, to: 2 }, { on: 2, way: 0 },
  { through: PORT.saved, from: 2, to: 3 }, { on: 3, way: 0 }, { through: PORT.back, from: 3, to: 0 }, { on: 0, way: 1 },
];

/** Gives the page a turn. Building everything in one go would hold it for half a second. */
const breathe = () => new Promise<void>((next) => { setTimeout(next); });

export async function mount(canvas: HTMLCanvasElement, { phone = false } = {}): Promise<MachinedObject> {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  await breathe();
  scene.environment = studio(renderer);
  await breathe();
  const camera = new PerspectiveCamera(22, 1, .1, 90), root = new Group();
  scene.add(root);

  const seg = phone ? 2 : 4, { grains, enamel, copper, steel, graphite, polished, gasket } = materials(phone);
  /** Depths are given from the front of the part backwards, so a part's own zero is the face you see. */
  const add = (parent: Group, geometry: BufferGeometry, material: Material | Material[], front: number, thick: number, x = 0, y = 0) => {
    const m = new Mesh(geometry, material); m.position.set(x, y, front - thick); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
  };
  const drill = (r: number) => BOLTS.map(([x, y]) => hole(x, y, r));
  const lining = (parent: Group, front: number) => { add(parent, slab(shapeOf(inset(G, .05), drill(.06)), .028, .002, 1), gasket, front, .028); };
  const [facePlate, logicPlate, dataPlate, deliveryPlate] = PLATES;
  await breathe();
  const faceCut = cut(enamel, facePlate, phone, { depth: 5, ink: 0x2b2118, dark: .82 });
  await breathe();
  const logicCut = cut(copper, logicPlate, phone, { grain: grains.brushed, depth: 9, ink: 0x1c0803, dark: .9, look: { color: 0xe98e63, metalness: .9, roughness: .5 } });
  await breathe();
  const dataCut = cut(steel, dataPlate, phone, { grain: grains.brushed, depth: 8, ink: 0xc4d6e6, dark: .62, look: { metalness: .8, roughness: .5 } });
  await breathe();
  const baseCut = cut(graphite, deliveryPlate, phone, { grain: grains.blasted, depth: 9, ink: 0x080808, dark: .75 });
  const cuts = [faceCut, logicCut, dataCut, baseCut] as const;
  await breathe();

  // Interface: enamel, counterbored for the bolt heads, framed by one milled line. It can turn into a screen.
  const face = new Group();
  add(face, slab(shapeOf(G, [pathOf(inset(G, .088))]), .17, .02, seg + 1), enamel, 0, .17);
  add(face, slab(shapeOf(inset(G, .092), drill(.105)), .1, .008, seg), [cuts[0].material, enamel], -.004, .1);
  add(face, slab(shapeOf(inset(G, .045), drill(.06)), .06, .008, 1), enamel, -.11, .06);
  lining(face, -.17);
  const awake = glass(true), pane = new Mesh(new ShapeGeometry(shapeOf(inset(BLOCK, .084))), awake.material);
  pane.position.z = .005; pane.renderOrder = 3; face.add(pane);

  await breathe();

  // Logic: a thick copper block with one deep groove round its side.
  const logic = new Group();
  add(logic, slab(shapeOf(G, drill(.06)), .17, .016, seg), [cuts[1].material, copper], 0, .17);
  add(logic, slab(shapeOf(inset(G, .05), drill(.06)), .06, .004, 1), copper, -.15, .06);
  add(logic, slab(shapeOf(G, drill(.06)), .09, .014, seg), copper, -.2, .09);
  lining(logic, -.29);

  await breathe();

  // Data: blued steel.
  const data = new Group();
  add(data, slab(shapeOf(inset(G, .012), drill(.06)), .16, .014, seg), [cuts[2].material, steel], 0, .16);
  lining(data, -.16);

  await breathe();

  // Delivery: the base, with a raised rim and threaded bosses.
  const base = new Group();
  add(base, slab(shapeOf(inset(G, -.045)), .2, .022, seg), [cuts[3].material, graphite], -.09, .2);
  add(base, slab(shapeOf(inset(G, -.03), [pathOf(inset(G, .07))]), .27, .016, seg), graphite, 0, .27);
  for (const [x, y] of BOLTS) add(base, slab(shapeOf(circle(x, y, .15, 24), [hole(x, y, .05)]), .26, .012, 1), graphite, 0, .26);

  // The glass in the letter: a pane in a thin polished frame. At its open side it carries the piece of rim the letter does not have.
  const heart = new Group(), asleep = glass(false), piece = inset(CORE, .012);
  add(heart, slab(shapeOf(piece, [pathOf(inset(CORE, .034))]), .1, .008, 2), polished, 0, .1);
  add(heart, slab(shapeOf(inset(CORE, .03)), .06, .002, 1), gasket, -.02, .06);
  const eye = new Mesh(new ShapeGeometry(shapeOf(inset(CORE, .03))), asleep.material);
  eye.position.z = -.006; eye.renderOrder = 2; heart.add(eye);
  add(heart, slab(shapeOf([[1.112, .203], [1.2, .203], [1.2, .617], [1.112, .617]]), .12, .01, 2), enamel, .001, .12);

  // Socket-head bolts, seated flush in the face.
  const bolts = new Group(), head = slab(shapeOf(circle(0, 0, .09, 32), [hole(0, 0, .045, 6)]), .09, .014, 3), shank = new CylinderGeometry(.038, .038, .86, 16).rotateX(Math.PI / 2);
  for (const [x, y] of BOLTS) { add(bolts, head, polished, -.012, .09, x, y); const s = new Mesh(shank, polished); s.position.set(x, y, -.5); s.castShadow = true; bolts.add(s); }

  const groups: Record<Part, Group> = { face, logic, data, base, glass: heart, bolts };
  root.add(...Object.values(groups));

  // Bench: a dark worktop that catches the key light and fades out before the frame does.
  const radial = painted(256, 256, (x) => {
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    for (const [stop, v] of [[0, 255], [.35, 165], [.7, 43], [1, 0]] as const) g.addColorStop(stop, `rgb(${v},${v},${v})`);
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  });
  const benchTop = new MeshStandardMaterial({ color: 0x3a3936, roughness: .5, metalness: .1, alphaMap: radial, transparent: true, depthWrite: false, envMapIntensity: .15 });
  const bench = new Mesh(new PlaneGeometry(14, 10), benchTop);
  bench.rotation.x = -Math.PI / 2; bench.position.y = FLOOR; bench.receiveShadow = true; bench.renderOrder = -2; root.add(bench);
  const contact = painted(256, 128, (x) => { x.filter = 'blur(13px)'; x.fillStyle = '#000'; x.fillRect(36, 44, 184, 40); });
  const touch = PLATE_PART.map((part, i) => {
    const material = new MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false, opacity: .85 }), m = new Mesh(new PlaneGeometry(3.3, [.62, 1.1, .75, 1.1][i] ?? 1), material);
    m.rotation.x = -Math.PI / 2; m.renderOrder = -1; root.add(m);
    return { m, material, part };
  });

  const key = new SpotLight(0xfff1dc, 0, 0, .34, 1, 1.6);
  key.castShadow = true; key.shadow.mapSize.setScalar(phone ? 1024 : 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .02; key.shadow.radius = 5;
  key.shadow.camera.near = 3; key.shadow.camera.far = 18;
  const rim = new DirectionalLight(0xff8a50, .9), fill = new DirectionalLight(0xcfe0ff, .1);
  rim.position.set(5, 1.6, -4.5); fill.position.set(4, 1, 6);
  scene.add(key, key.target, rim, fill);

  // The light itself: a hot bead with a glow round it, and a lamp that warms the metal it passes.
  const glow = painted(128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#ffd9b0'); g.addColorStop(.16, '#ff8a4699'); g.addColorStop(.5, '#e6501c22'); g.addColorStop(1, '#e6501c00');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  });
  const bead = new Group(), lamp = new PointLight(0xff9a5c, 0, 1.5, 2), halo = new Sprite(new SpriteMaterial({ map: glow, blending: AdditiveBlending, depthWrite: false, transparent: true }));
  bead.add(new Mesh(new SphereGeometry(.026, 12, 8), new MeshBasicMaterial({ color: new Color(6, 3.4, 1.8) })), halo, lamp);
  root.add(bead);

  const state: ObjectState = { az: -.42, el: .1, span: 4.2, x: .5, y: .5, parts: { ...CLOSED }, lay: 0, light: 0, gain: 1, key: 1, paint: 1, bench: 1, sleep: .92, wake: 0, trip: -1, rest: 0 };
  const v = new Vector3(), a = new Vector3(), b = new Vector3();
  let width = 1, height = 1;

  function light() {
    const s = state, i = Math.min(TRIP.length - 1, Math.floor(s.trip)), t = s.trip - i, leg = TRIP[i];
    for (const { light: l } of cuts) { l.head.value = -1; l.hot.value = 0; l.rest.value = s.rest; }
    bead.visible = false; lamp.intensity = 0;
    if (!leg) return;
    TRIP.slice(0, i + 1).forEach((was, n) => { // plates already crossed keep a faint ember
      if (!('on' in was)) return;
      const l = cuts[was.on].light;
      l.head.value = .047 + .933 * (was.way + .94 * (n < i ? 1 : t)) / PLATES[was.on].light.length;
      l.hot.value = n < i ? Math.max(0, 1 - (s.trip - n - 1) * 2.5) : 1;
    });
    const on = (p: PlateIndex, [x, y]: Point, out: Vector3) => groups[PLATE_PART[p]].localToWorld(out.set(x, y, .014));
    if ('on' in leg) on(leg.on, at(PLATES[leg.on].light[leg.way] ?? [], t), bead.position);
    else bead.position.lerpVectors(on(leg.from, leg.through, a), on(leg.to, leg.through, b), t * t * (3 - 2 * t));
    root.worldToLocal(bead.position);
    halo.scale.setScalar(.42); bead.visible = true; lamp.position.z = .16; lamp.intensity = phone ? 1.1 : 1.5;
  }

  function apply() {
    const s = state;
    for (const part of PARTS) { const [x, y, z, rx, ry, rz] = s.parts[part], g = groups[part]; g.position.set(x, y, z + MIDDLE); g.rotation.set(rx, ry, rz); }
    root.rotation.x = -Math.PI / 2 * s.lay;
    root.updateMatrixWorld();
    light();
    asleep.sleep.value = s.sleep; awake.wake.value = s.wake; pane.visible = s.wake > 0;
    for (const { m, material, part } of touch) { const [x, y, z] = s.parts[part]; m.position.set(x, FLOOR + .004, z + MIDDLE - .1); material.opacity = .85 * s.bench * (1 - Math.min(1, Math.abs(y) * 2.5)); m.visible = material.opacity > .01; }
    benchTop.opacity = s.bench; bench.visible = s.bench > .01;
    const dist = s.span / (2 * Math.tan(camera.fov * Math.PI / 360));
    // The turning point is the middle of the front plate when seen from the front, so that a face-on screen has no parallax to correct.
    camera.position.set(Math.sin(s.az) * Math.cos(s.el) * dist, Math.sin(s.el) * dist, Math.cos(s.az) * Math.cos(s.el) * dist);
    camera.lookAt(0, 0, 0);
    camera.setViewOffset(width, height, (.5 - s.x) * width, (.5 - s.y) * height, width, height);
    scene.environmentRotation.set(0, -s.light * 1.15, 0);
    scene.environmentIntensity = s.gain;
    enamel.color.setHex(0xc9c1af).multiplyScalar(s.paint);
    const round = -1.02 + s.light * .8;
    key.position.set(Math.sin(round) * 8.4, 5.6, Math.cos(round) * 7);
    key.target.position.set(-.45 + s.light * .5, .55, .2);
    key.angle = .27; key.intensity = 150 * s.gain * s.key;
    rim.intensity = .1 * s.gain;
    camera.updateMatrixWorld(); root.updateMatrixWorld();
  }

  return {
    state,
    resize(w, h, dpr) { width = w; height = h; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); },
    render() { apply(); renderer.render(scene, camera); },
    project(part, x, y, z = 0) { v.set(x, y, z).applyMatrix4(groups[part].matrixWorld).project(camera); return [(v.x + 1) / 2 * width, (1 - v.y) / 2 * height]; },
    async ready() {
      pane.visible = true;
      await renderer.compileAsync(scene, camera);
      apply();
      const pictures = new Set(cuts.flatMap(({ material: m, light: l }) => [m.map, m.normalMap, m.roughnessMap, m.bumpMap, m.aoMap, l.route.value]));
      for (const t of pictures) if (t) { await breathe(); renderer.initTexture(t); }
      await breathe();
    },
    cost: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries, programs: renderer.info.programs?.length ?? 0 }),
  };
}
