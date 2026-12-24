// The monogram: a square-shouldered G (its tongue is cut on the diagonal, the leg of an R), machined from four plates and four bolts.
import {
  ACESFilmicToneMapping, AdditiveBlending, type BufferGeometry, Color, CylinderGeometry, DirectionalLight, Group, type Material, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PointLight, Scene, SphereGeometry, SpotLight, Sprite, SpriteMaterial, Vector3, WebGLRenderer,
} from 'three';
import { at, PLATES, PORT, type Point, ROWS } from './engrave';
import { BOLTS, circle, G, hole, inset, pathOf, shapeOf, slab } from './geometry';
import { cut, materials, painted, studio } from './materials';

/** Everything about one frame. Whoever poses the object writes here and calls render(). */
export interface ObjectState {
  /** Spread of the plates: 0 bolted together, 1 fully apart. */
  explode: number;
  /** Height added to each plate, front to back. */
  lift: [number, number, number, number];
  /** Camera: angle round, angle up, height of the view in object units, and where the object sits in the frame, 0 to 1. */
  az: number; el: number; span: number; x: number; y: number;
  /** -1 the strip is behind camera left, 0 resting, 1 it has crossed to the right. */
  light: number;
  gain: number; key: number; paint: number;
  /** 1 lies the stack on its back, for the phone composition. */
  lay: number;
  bench: number;
  /** One light through the plates: leg number and fraction, or -1 for none. */
  trip: number; rest: number; rank: number;
}

export interface MachinedObject {
  readonly state: ObjectState;
  resize(width: number, height: number, pixelRatio: number): void;
  render(): void;
  /** Screen position of a point on a plate, in canvas pixels. */
  project(plate: 0 | 1 | 2 | 3, x: number, y: number, z?: number): Point;
  /** Shaders and pictures reach the graphics card in small steps, so the page keeps scrolling meanwhile. */
  ready(): Promise<unknown>;
  setSpread(spread: number): void;
  destroy(): void;
}

const FLOOR = -1.378;
/** Height of each plate's drawn face above the plate's own zero. */
const FACE = [.1, .45, .165, .2] as const;
/** How far each part travels when the plates separate; the bolts travel furthest. */
const STEP = [1.5, .5, -.5, -1.5, 2.55] as const;
type PlateIndex = 0 | 1 | 2 | 3;
type Leg = { on: PlateIndex; way: 0 | 1 } | { through: Point; from: PlateIndex; to: PlateIndex };
/** One trip: along a plate, across the gap, and so on; home from the last plate through the hole they all share. */
const TRIP: readonly Leg[] = [
  { on: 0, way: 0 }, { through: PORT.save, from: 0, to: 1 }, { on: 1, way: 0 }, { through: PORT.checked, from: 1, to: 2 }, { on: 2, way: 0 },
  { through: PORT.saved, from: 2, to: 3 }, { on: 3, way: 0 }, { through: PORT.back, from: 3, to: 0 }, { on: 0, way: 1 },
];
/** Table bars: row before, row after, length. The third is the team whose result is saved. */
const BARS = [[0, 1, .3], [1, 2, .25], [2, 0, .17], [3, 3, .13]] as const;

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
  const camera = new PerspectiveCamera(20, 1, .1, 60), root = new Group();
  scene.add(root);

  const seg = phone ? 2 : 4, { grains, enamel, copper, steel, graphite, zinc } = materials(phone);
  const add = (parent: Group, geometry: BufferGeometry, material: Material | Material[], x: number, y: number, z: number) => {
    const m = new Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
  };
  const drill = (r: number) => BOLTS.map(([x, y]) => hole(x, y, r));
  const [interfacePlate, logicPlate, dataPlate, deliveryPlate] = PLATES;
  await breathe();
  const faceCut = cut(enamel, interfacePlate, phone, { depth: 5, ink: 0x241a12, dark: .9 });
  await breathe();
  const logicCut = cut(copper, logicPlate, phone, { grain: grains.brushed, depth: 9, ink: 0x1c0803, dark: .92, look: { color: 0xe08a62, metalness: .74, roughness: .66, envMapIntensity: 1.25 } });
  await breathe();
  const dataCut = cut(steel, dataPlate, phone, { grain: grains.brushed, depth: 8, ink: 0xb9cbdb, dark: .72 });
  await breathe();
  const baseCut = cut(graphite, deliveryPlate, phone, { grain: grains.cast, depth: 9, ink: 0x080808, dark: .75 });
  const cuts = [faceCut, logicCut, dataCut, baseCut] as const;
  await breathe();

  // Interface: thin enamelled face, counterbored for the bolt heads, framed by one line. The table's four bars are inlaid.
  const face = new Group();
  add(face, slab(shapeOf(inset(G, .03), [pathOf(inset(G, .062))]), .1, .012, seg), enamel, 0, 0, 0);
  add(face, slab(shapeOf(inset(G, .07), drill(.098)), .1, .009, seg), [cuts[0].material, enamel], 0, 0, 0);
  add(face, slab(shapeOf(inset(G, .06), drill(.055)), .05, .008, 1), enamel, 0, 0, 0);
  const bar = slab(shapeOf([[0, -.04], [.3, -.04], [.3, .04], [0, .04]]), .03, .008, 2);
  const bars = BARS.map((_, i) => add(face, bar, i === 2 ? copper : zinc, 0, 0, .085));

  await breathe();

  // Logic: thick, finned at the side.
  const logic = new Group();
  add(logic, slab(shapeOf(G, drill(.055)), .115, .016, seg), copper, 0, 0, 0);
  add(logic, slab(shapeOf(inset(G, .06), drill(.055)), .36, .01, 1), copper, 0, 0, 0);
  add(logic, slab(shapeOf(G, drill(.055)), .115, .016, seg), copper, 0, 0, .15);
  add(logic, slab(shapeOf(G, drill(.055)), .15, .016, seg), [cuts[1].material, copper], 0, 0, .3);

  await breathe();

  // Data: blued steel.
  const data = new Group();
  add(data, slab(shapeOf(inset(G, .015), drill(.055)), .165, .014, phone ? 1 : 2), [cuts[2].material, steel], 0, 0, 0);

  await breathe();

  // Delivery: cast base with a raised rim and threaded bosses.
  const base = new Group();
  add(base, slab(shapeOf(inset(G, -.075)), .2, .03, seg), [cuts[3].material, graphite], 0, 0, 0);
  add(base, slab(shapeOf(inset(G, -.05), [pathOf(inset(G, .07))]), .31, .02, seg), graphite, 0, 0, 0);
  for (const [x, y] of BOLTS) add(base, slab(shapeOf(circle(x, y, .15, 24), [hole(x, y, .05)]), .31, .012, 1), graphite, 0, 0, 0);

  // Socket-head bolts, seated flush in the face.
  const bolts = new Group(), head = slab(shapeOf(circle(0, 0, .082, 32), [hole(0, 0, .042, 6)]), .09, .012, 2), shank = new CylinderGeometry(.036, .036, .95, 16).rotateX(Math.PI / 2);
  for (const [x, y] of BOLTS) { add(bolts, head, zinc, x, y, -.075); add(bolts, shank, zinc, x, y, -.52); }

  /** Front to back, each with its resting depth. */
  const parts = [face, logic, data, base, bolts] as const, DEPTH = [.965, .5, .32, 0, 1.05] as const;
  root.add(...parts);

  // Bench: a dark worktop that catches the key light and fades out before the frame does.
  const radial = painted(256, 256, (x) => {
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    for (const [stop, v] of [[0, 255], [.35, 165], [.7, 43], [1, 0]] as const) g.addColorStop(stop, `rgb(${v},${v},${v})`);
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  });
  const benchTop = new MeshStandardMaterial({ color: 0x34332f, roughness: .58, metalness: .1, alphaMap: radial, transparent: true, depthWrite: false, envMapIntensity: .12 });
  const bench = new Mesh(new PlaneGeometry(13, 9), benchTop);
  bench.rotation.x = -Math.PI / 2; bench.position.y = FLOOR; bench.receiveShadow = true; bench.renderOrder = -2; root.add(bench);
  const contact = painted(256, 128, (x) => { x.filter = 'blur(13px)'; x.fillStyle = '#000'; x.fillRect(36, 44, 184, 40); });
  const touch = ([[.62, .05], [1.2, .22], [.75, .08], [1.05, .15]] as const).map(([depth, z], i) => {
    const material = new MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false, opacity: .85 }), m = new Mesh(new PlaneGeometry(3.3, depth), material);
    m.rotation.x = -Math.PI / 2; m.position.set(0, FLOOR + .004, z); m.renderOrder = -1; parts[i]?.add(m);
    return { m, material };
  });

  const key = new SpotLight(0xfff1dc, 0, 0, .34, 1, 1.6);
  key.castShadow = true; key.shadow.mapSize.setScalar(phone ? 1024 : 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .022; key.shadow.radius = 5;
  key.shadow.camera.near = 3; key.shadow.camera.far = 16;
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
  const tail = new Mesh(new CylinderGeometry(.009, .009, 1, 8, 1).rotateX(Math.PI / 2), new MeshBasicMaterial({ color: new Color(3, 1.1, .4), blending: AdditiveBlending, transparent: true, depthWrite: false }));
  root.add(bead, tail);

  const state: ObjectState = { trip: -1, rest: 0, rank: 0, explode: 0, az: -.42, el: .1, span: 4.2, x: .5, y: .5, light: 0, gain: 1, lay: 0, lift: [0, 0, 0, 0], bench: 1, key: 1, paint: 1 };
  const v = new Vector3();
  let width = 1, height = 1;

  function light() {
    const s = state, i = Math.min(TRIP.length - 1, Math.floor(s.trip)), t = s.trip - i, leg = TRIP[i];
    for (const { light: l } of cuts) { l.head.value = -1; l.hot.value = 0; l.rest.value = s.rest; }
    bead.visible = tail.visible = false; lamp.intensity = 0;
    if (!leg) return;
    TRIP.slice(0, i + 1).forEach((was, n) => { // plates already crossed keep a faint ember
      if (!('on' in was)) return;
      const l = cuts[was.on].light;
      l.head.value = .047 + .933 * (was.way + .94 * (n < i ? 1 : t)) / PLATES[was.on].light.length;
      l.hot.value = n < i ? Math.max(0, 1 - (s.trip - n - 1) * 2.5) : 1;
    });
    const level = (p: PlateIndex) => parts[p].position.z + FACE[p];
    if ('on' in leg) {
      const [x, y] = at(PLATES[leg.on].light[leg.way] ?? [], t);
      bead.position.set(x, y + parts[leg.on].position.y, level(leg.on) + .012);
    } else {
      const e = t * t * (3 - 2 * t), za = level(leg.from), zb = level(leg.to), z = za + (zb - za) * e, from = za + (zb - za) * Math.max(0, e - .45);
      const y = leg.through[1] + parts[leg.from].position.y * (1 - e) + parts[leg.to].position.y * e;
      bead.position.set(leg.through[0], y, z);
      tail.visible = Math.abs(z - from) > .01; tail.position.set(leg.through[0], y, (z + from) / 2); tail.scale.z = Math.max(.01, Math.abs(z - from));
    }
    // Waiting at a hole, it breathes; on the move it is steady.
    halo.scale.setScalar(.42 * (1 + (t > .99 ? .3 * Math.sin(performance.now() / 260) : 0)));
    bead.visible = true; lamp.position.z = .16; lamp.intensity = phone ? 1.1 : 1.5;
  }

  function apply() {
    const s = state;
    parts.forEach((p, i) => { p.position.z = (DEPTH[i] ?? 0) - .53 + s.explode * (STEP[i] ?? 0) * 1.12; p.position.y = s.lift[i] ?? 0; });
    light();
    // The table: the copper bar gains points and goes from third to first; the two above it move down one.
    const k = Math.min(1, Math.max(0, s.rank));
    BARS.forEach(([was, now, size], n) => {
      const saved = n === 2, b = bars[n];
      b?.position.set(-1.04, ROWS[was] + (ROWS[now] - ROWS[was]) * k, .085 + Math.sin(k * Math.PI) * (saved ? .11 : 0));
      if (b) b.scale.x = (size + (saved ? .15 * k : 0)) / .3;
    });
    touch.forEach(({ m, material }, i) => { const up = s.lift[i] ?? 0; m.position.y = FLOOR + .004 - up; material.opacity = .85 * s.bench * (1 - Math.min(1, up * 2.5)); });
    benchTop.opacity = s.bench; bench.visible = s.bench > .01;
    root.rotation.x = -Math.PI / 2 * s.lay;
    const dist = s.span / (2 * Math.tan(camera.fov * Math.PI / 360));
    camera.position.set(Math.sin(s.az) * Math.cos(s.el) * dist, Math.sin(s.el) * dist, Math.cos(s.az) * Math.cos(s.el) * dist);
    camera.lookAt(0, 0, 0);
    camera.setViewOffset(width, height, (.5 - s.x) * width, (.5 - s.y) * height, width, height);
    scene.environmentRotation.set(0, -s.light * 1.15, 0);
    scene.environmentIntensity = .95 * s.gain;
    enamel.color.setHex(0xcdc6b4).multiplyScalar(s.paint);
    const a = -.62 + s.light * .8;
    key.position.set(Math.sin(a) * 8, 5.4, Math.cos(a) * 7);
    key.target.position.set(-.6 + s.light * .5, .95, .2);
    key.angle = .185 + s.explode * .22;
    key.intensity = 215 * s.gain * s.key;
    rim.intensity = .22 * s.gain;
    camera.updateMatrixWorld(); root.updateMatrixWorld();
  }

  return {
    state,
    resize(w, h, dpr) { width = w; height = h; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); },
    render() { apply(); renderer.render(scene, camera); },
    project(plate, x, y, z = .05) { v.set(x, y, z).applyMatrix4(parts[plate].matrixWorld).project(camera); return [(v.x + 1) / 2 * width, (1 - v.y) / 2 * height]; },
    async ready() {
      apply();
      await renderer.compileAsync(scene, camera);
      const pictures = new Set(cuts.flatMap(({ material: m, light: l }) => [m.map, m.normalMap, m.roughnessMap, m.bumpMap, m.aoMap, l.route.value]));
      for (const t of pictures) if (t) { await breathe(); renderer.initTexture(t); }
      await breathe();
    },
    setSpread(spread) { state.explode = spread; },
    destroy() {
      scene.environment?.dispose();
      scene.traverse((o) => {
        if (!(o instanceof Mesh || o instanceof Sprite)) return;
        if (o instanceof Mesh) (o.geometry as BufferGeometry).dispose();
        for (const m of [o.material].flat() as Material[]) { for (const t of Object.values(m)) if (t && typeof t === 'object' && 'isTexture' in t) (t as { dispose(): void }).dispose(); m.dispose(); }
      });
      for (const { light: l } of cuts) l.route.value.dispose();
      renderer.dispose();
    },
  };
}
