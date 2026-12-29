// The monogram: a square-shouldered G (its tongue is cut on the diagonal, the leg of an R), machined from four plates and four bolts, with
// one piece of dark glass where the letter was cut out. Behind that glass is a real page: see glass() in materials.ts.
import {
  AdditiveBlending, type BufferGeometry, Color, CylinderGeometry, DirectionalLight, Group, type Material, Mesh, MeshBasicMaterial,
  PCFShadowMap, PerspectiveCamera, PlaneGeometry, PointLight, Scene, ShadowMaterial, ShapeGeometry, SphereGeometry, SpotLight, Sprite, SpriteMaterial, Vector3, WebGLRenderer,
} from 'three';
import { at, PLATES, PORT, type Point } from './engrave';
import { front, LINE } from './front';
import { BOLTS, circle, CORE, G, hole, inset, pathOf, shapeOf, slab } from './geometry';
import { breathe, cut, glass, type Look, LOOKS, materials, painted, soften, studio, warm } from './materials';
import { type Body, type Concept, DISPLAY, frameAt } from './mechanism';
import { CLOSED, HIDDEN, type ObjectState, type Part, PARTS } from './state';
export { CLOSED };

/** The body each bolt goes into, in the order of BOLTS. */
const CORNER: readonly Body[] = ['topLeft', 'bottomLeft', 'bottomRight', 'topRight'];
const THREAD = .55, FLOOR = -1.385, DISTANCE = 11.5;

export interface MachinedObject {
  readonly state: ObjectState;
  resize(width: number, height: number, pixelRatio: number): void;
  render(): void;
  /** Screen position of a point on a part, in canvas pixels. */
  project(part: Part, x: number, y: number, z?: number): Point;
  /** Depth of the glass's front in its own part: the page lies there. */ plane(): number;
  /** For the viewer. */ readonly inspect: { scene: Scene; renderer: WebGLRenderer; bodies: Record<Body, Group>; };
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


export async function mount(canvas: HTMLCanvasElement, { phone = false, look = LOOKS.lamp, concept = 'chassis' }: { phone?: boolean; look?: Look; concept?: Concept } = {}): Promise<MachinedObject> {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.debug.checkShaderErrors = import.meta.env.DEV; // each check makes the page wait for the graphics card
  renderer.toneMapping = look.tone;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  await breathe();
  scene.environment = await studio(renderer, look);
  await breathe();
  const camera = new PerspectiveCamera(22, 1, .1, 90), root = new Group();
  scene.add(root);

  const seg = phone ? 2 : 4, { grains, enamel, copper, steel, graphite, polished, gasket } = await materials(phone);
  /** Depths are given from the front of the part backwards, so a part's own zero is the face you see. */
  const add = (parent: Group, geometry: BufferGeometry, material: Material | Material[], front: number, thick: number, x = 0, y = 0) => {
    const m = new Mesh(geometry, material); m.position.set(x, y, front - thick); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
  };
  const drill = (r: number) => BOLTS.map(([x, y]) => hole(x, y, r));
  const round = (r: number) => BOLTS.map(([x, y]) => [x, y, r] as const);
  const lining = (parent: Group, front: number) => { add(parent, slab(shapeOf(inset(G, .05), drill(.06)), .028, .002, 1), gasket, front, .028); };
  const [facePlate, logicPlate, dataPlate, deliveryPlate] = PLATES;
  await breathe();
  const faceCut = await cut(enamel, facePlate, phone, { grain: grains.brushed, depth: 7, ink: 0x6d5c47, dark: .72, corners: { lines: [inset(G, .092)], discs: round(.1) } });
  await breathe();
  const logicCut = await cut(copper, logicPlate, phone, { grain: grains.brushed, depth: 9, ink: 0x5c2a16, dark: .7, corners: { lines: [], discs: round(.05) } });
  await breathe();
  const dataCut = await cut(steel, dataPlate, phone, { grain: grains.brushed, depth: 8, ink: 0xb8c4d0, dark: .74, corners: { lines: [], discs: round(.05) } });
  await breathe();
  const baseCut = await cut(graphite, deliveryPlate, phone, { grain: grains.blasted, depth: 9, ink: 0x1c1b1a, dark: .7, corners: { lines: [inset(G, .07)], discs: round(.15) } });
  const cuts = [faceCut, logicCut, dataCut, baseCut] as const;
  await breathe();

  // Interface: nine bodies that make the letter and then the frame of the product. See front.ts.
  const face = new Group(), asleep = glass(), machine = front({ steel: polished, enamel, copper, gasket, face: cuts[0], display: asleep, seg, concept });
  face.add(machine.plate, machine.glass);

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
  // It is one half of the display. The pane reaches under its frame, so that the halves meet once the frame has sunk behind it.
  const heart = new Group(), core = new Group(), setting = new Group(), piece = inset(CORE, .012), { w } = DISPLAY[concept];
  add(setting, slab(shapeOf(piece, [pathOf(inset(CORE, .034))]), .1, .008, 2), polished, 0, .1);
  add(setting, slab(shapeOf(inset(CORE, .03)), .06, .002, 1), gasket, -.02, .06);
  const eye = new Mesh(new ShapeGeometry(shapeOf(CORE.map(([x, y]): Point => [Math.min(x, w - LINE), y]))), asleep.material);
  add(core, slab(shapeOf([[w - .02, .203], [w, .203], [w, .617], [w - .02, .617]]), .02, .003, 2), polished, -.005, .02);
  eye.position.z = -.0045; eye.renderOrder = 2; core.add(setting, eye);
  const connector = add(core, slab(shapeOf([[1.112, .203], [1.2, .203], [1.2, .617], [1.112, .617]]), .12, .01, 2), enamel, .001, .12), home = connector.position.clone();
  heart.add(core);

  // Socket-head bolts, seated flush in the face.
  const bolts = new Group(), head = slab(shapeOf(circle(0, 0, .09, 32), [hole(0, 0, .045, 6)]), .09, .014, 3), shank = new CylinderGeometry(.038, .038, .86, 16).rotateX(Math.PI / 2);
  const screws = BOLTS.map(([x, y]) => {
    const one = new Group(), s = new Mesh(shank, polished); one.position.set(x, y, 0); s.position.z = -.5; s.castShadow = true; one.add(s); bolts.add(one);
    add(one, head, polished, -.012, .09); return one;
  });

  const groups: Record<Part, Group> = { face, logic, data, base, glass: heart, bolts };
  root.add(...Object.values(groups));

  // The studio's floor is the page's own ground; the object only brings its shadow.
  const plates = { value: [0, 0, 0, 0] }, floor = new ShadowMaterial({ color: 0x14120e, transparent: true, depthWrite: false }), bench = new Mesh(new PlaneGeometry(16, 12), floor);
  bench.rotation.x = -Math.PI / 2; bench.position.y = FLOOR; bench.receiveShadow = true; bench.renderOrder = -2; root.add(bench);
  // A lamp has a size: its shadow is sharp and dark at the foot of a plate and wide and pale further away.
  floor.onBeforeCompile = (s) => {
    s.uniforms['plates'] = plates;
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 onFloor;\nvoid main() { onFloor = vec2(position.x, -position.y);');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec2 onFloor; uniform float plates[4];
      float lampShadow(out float away) {
        away = 9.; for (int i = 0; i < 4; i++) away = min(away, length(vec2(max(abs(onFloor.x) - 1.1, 0.), max(abs(onFloor.y - plates[i]) - .12, 0.))));
        #if NUM_SPOT_LIGHT_SHADOWS > 0
          vec3 at = vSpotLightCoord[0].xyz / vSpotLightCoord[0].w; at.z += spotLightShadows[0].shadowBias;
          if (at.x < 0. || at.x > 1. || at.y < 0. || at.y > 1.) return 1.;
          float phi = interleavedGradientNoise(gl_FragCoord.xy) * PI2, lit = 0.; vec2 wide = (4. + 46. * smoothstep(0., 3.4, away)) / spotLightShadows[0].shadowMapSize * WIDTH;
          for (int i = 0; i < TAPS; i++) lit += texture(spotShadowMap[0], vec3(at.xy + vogelDiskSample(i, TAPS, phi) * wide, at.z));
          vec2 rim = min(at.xy, 1. - at.xy); // towards the edge of what the lamp's map holds the shadow thins out, instead of ending in a straight line
          return mix(1., lit / float(TAPS), smoothstep(0., .12, min(rim.x, rim.y)));
        #else
          return 1.;
        #endif
      }
      void main() {`.replaceAll('TAPS', phone ? '10' : '20').replace('WIDTH', phone ? '.5' : '1.'))
      .replace('opacity * ( 1.0 - getShadowMask() )', 'opacity * ( 1.0 - lampShadow(away) ) * mix(1.35, .42, smoothstep(0., 3.6, away))').replace('#include <logdepthbuf_fragment>', 'float away;\n#include <logdepthbuf_fragment>');
  };
  const contact = painted(256, 128, (x) => { x.fillStyle = '#000'; soften(x, 13)(36, 44, 184, 40); });
  const touch = PLATE_PART.map((part, i) => {
    const material = new MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false, opacity: .85 }), m = new Mesh(new PlaneGeometry(3.3, [.62, 1.1, .75, 1.1][i] ?? 1), material);
    m.rotation.x = -Math.PI / 2; m.renderOrder = -1; root.add(m);
    return { m, material, part };
  });

  const key = new SpotLight(look.keyColor, 0, 0, .34, 1, 1.6);
  key.castShadow = true; key.shadow.mapSize.setScalar(phone ? 1024 : 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .02; key.shadow.radius = phone ? 5 : 11;
  key.shadow.camera.near = 3; key.shadow.camera.far = 18; key.shadow.focus = 1.22;
  const rim = new DirectionalLight(look.rimColor, .9), fill = new DirectionalLight(0xcfe0ff, look.fill);
  rim.position.set(5, 1.6, -4.5); fill.position.set(4, 1, 6);
  scene.add(key, key.target, rim, fill);

  // The light itself: a hot bead with a glow round it, and a lamp that warms the metal it passes.
  const glow = painted(128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#ffd9b0'); g.addColorStop(.16, '#ff8a4699'); g.addColorStop(.5, '#e6501c22'); g.addColorStop(1, '#e6501c00');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  });
  const bead = new Group(), lamp = new PointLight(0xff9a5c, 0, 1.5, 2), halo = new Sprite(new SpriteMaterial({ map: glow, blending: AdditiveBlending, depthWrite: false, transparent: true }));
  bead.add(new Mesh(new SphereGeometry(.026, 12, 8), new MeshBasicMaterial({ color: new Color(6, 3.4, 1.8) })), halo);
  root.add(bead, lamp); // the lamp is always there, dark or lit: a light more or less means every program of every metal again

  const state: ObjectState = { az: -.42, el: .1, span: 4.2, x: .5, y: .5, focus: [0, 0], last: 0, parts: { ...CLOSED }, pivot: .5, lay: 0, light: 0, gain: 1, key: 1, paint: 1, bench: 1, sleep: .92, wake: 0, trip: -1, rest: 0, pulse: 0 };
  const v = new Vector3(), a = new Vector3(), b = new Vector3();
  let width = 1, height = 1, sight = 0;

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
    halo.scale.setScalar(.42); bead.visible = true; lamp.position.copy(bead.position).z += .16; lamp.intensity = phone ? 1.1 : 1.5;
  }

  function apply() {
    const s = state;
    for (const part of PARTS) { const [x, y, z, rx, ry, rz] = s.parts[part], g = groups[part]; g.position.set(x, y, z + s.pivot); g.rotation.set(rx, ry, rz); }
    // They are screws: they turn while the thread holds them, and slide once it is clear.
    const out = Math.min(THREAD, Math.max(0, s.parts.bolts[2])); screws.forEach((one, i) => { one.rotation.z = out * 15 + (i === 2 ? s.last * 7 : 0); one.position.z = i === 2 ? Math.max(0, s.last) * .2 : 0; });
    groups.bolts.visible = s.parts.bolts[1] < HIDDEN;
    root.rotation.x = -Math.PI / 2 * s.lay;
    root.updateMatrixWorld();
    light();
    const m = s.wake, f = frameAt(m, concept); machine.set({ ...f, charge: f.charge + s.pulse });
    sight = f.join * f.display; core.position.z = f.join * (f.display + .006); setting.position.set(-.085 * f.tuck, 0, -.036 * f.join);
    connector.position.copy(home).setZ(home.z + f.proud);
    asleep.sleep.value = s.sleep + (1 - s.sleep) * f.dark; if (m > .5) asleep.sleep.value = f.dark;
    asleep.shine.value = (1 - .8 * f.power) * (1 - .6 * f.dark);
    if (m > 0) { // the four bolts that held the letter now hold the frame
      groups.bolts.visible = m > .5 && f.bolts.away < 2; groups.bolts.position.set(0, 0, s.pivot); groups.bolts.rotation.set(0, 0, 0);
      screws.forEach((one, i) => { const by = f.bodies[CORNER[i] ?? 'topLeft'], [x, y] = BOLTS[i] ?? [0, 0]; one.position.set(x + by.x, y + by.y + Math.sign(y) * f.bolts.away, by.z - by.sink + f.bolts.out); one.rotation.z = Math.min(THREAD, f.bolts.out) * 15; });
    } else screws.forEach((one, i) => { const [x, y] = BOLTS[i] ?? [0, 0]; one.position.x = x; one.position.y = y; });
    if (f.seam > 0 && s.trip < 0) { lamp.position.set(.2, 0, s.pivot + f.display - .3); lamp.intensity = f.seam * (phone ? 2.2 : 3.2); }
    for (const { m, material, part } of touch) { const [x, y, z] = s.parts[part]; m.position.set(x, FLOOR + .004, z + s.pivot - .1); material.opacity = .85 * s.bench * (1 - Math.min(1, Math.abs(y) * 2.5)); m.visible = material.opacity > .01; }
    PLATE_PART.forEach((part, i) => { plates.value[i] = s.parts[part][2] + s.pivot - .1; });
    floor.opacity = .36 * s.bench; bench.visible = s.bench > .01;
    // The camera keeps its distance and zooms. So the letter has the same perspective at every size, and one still fits them all.
    camera.fov = 2 * Math.atan(s.span / 2 / DISTANCE) * 180 / Math.PI; camera.updateProjectionMatrix();
    // The turning point is the middle of the front plate when seen from the front, so that a face-on screen has no parallax to correct.
    const [fx, fy] = s.focus;
    camera.position.set(fx + Math.sin(s.az) * Math.cos(s.el) * DISTANCE, fy + Math.sin(s.el) * DISTANCE, Math.cos(s.az) * Math.cos(s.el) * DISTANCE);
    camera.lookAt(fx, fy, 0);
    camera.setViewOffset(width, height, (.5 - s.x) * width, (.5 - s.y) * height, width, height);
    scene.environmentRotation.set(0, -s.light * 1.15, 0);
    scene.environmentIntensity = s.gain;
    enamel.color.setHex(0xdfd7ca).multiplyScalar(s.paint);
    const round = -1.02 + s.light * .8;
    key.position.set(Math.sin(round) * 8.4, 5.6, Math.cos(round) * 7);
    key.target.position.set(-.45 + s.light * .5, .55, .2);
    key.angle = .27; key.intensity = look.key * s.gain * s.key;
    rim.intensity = look.rim * s.gain;
    camera.updateMatrixWorld(); root.updateMatrixWorld();
  }

  return {
    state,
    resize(w, h, dpr) { width = w; height = h; camera.aspect = w / h; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); },
    render() { apply(); renderer.render(scene, camera); },
    plane: () => sight, inspect: { scene, renderer, bodies: machine.bodies },
    project(part, x, y, z = 0) { v.set(x, y, z).applyMatrix4(groups[part].matrixWorld).project(camera); return [(v.x + 1) / 2 * width, (1 - v.y) / 2 * height]; },
    async ready() {
      apply();
      const pictures = new Set(cuts.flatMap(({ material: m, light: l }) => [m.map, m.normalMap, m.roughnessMap, m.bumpMap, m.aoMap, l.route.value]));
      for (const t of pictures) if (t) { await breathe(); renderer.initTexture(t); }
      // Also what is hidden now, or its program is built in the middle of the first save.
      apply(); bead.visible = bench.visible = groups.bolts.visible = true; await warm(renderer, scene, camera); apply(); await breathe();
    },
    cost: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries, programs: renderer.info.programs?.length ?? 0 }),
  };
}
