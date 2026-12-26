// GateGard's yard as a model on a bench, in the letter's own metals and light: one machined base with three marked places, a wall of three
// plates with two roller gates, the camera that watches, and five pieces that can stand before it. src/motion/yard.ts says where things are;
// this file only draws them. It is a drawing of the idea: the program has rules and a camera, and no gate.
import {
  type BufferGeometry, Color, CylinderGeometry, DirectionalLight, Group, InstancedMesh, type Material, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PCFShadowMap, PerspectiveCamera, PlaneGeometry, Raycaster, Scene, SphereGeometry, SpotLight, TorusGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { PIECES, type Piece, PLACE, WALL, type World, type Zone, ZONES } from '~/motion/yard';
import type { Point } from './engrave';
import { circle, hole, pathOf, shapeOf, slab } from './geometry';
import { breathe, LOOKS, materials, painted, soften, studio, warm } from './materials';

export type Verdict = 'none' | 'open' | 'shut' | 'watch' | 'dim';
export interface YardState { az: number; el: number; span: number; /** Where the model's middle stands in the canvas, 0 to 1. */ x: number; y: number; /** The point of the base that is in the middle. */ at: readonly [number, number]; gain: number; /** Which place is lit, by how much, and what was decided there. */ zone: Zone; glow: number; verdict: Verdict; /** Where the camera on the wall looks. */ look: readonly [number, number]; /** A piece under the pointer comes up a little. */ held: Piece | null; lift: number }
export interface Yard {
  readonly state: YardState;
  resize(width: number, height: number, pixelRatio: number): void;
  render(world: World): void;
  /** The frame round a piece, in canvas pixels: left, top, width, height. */
  frame(piece: Piece): readonly [number, number, number, number];
  /** The piece under a point of the canvas. */
  pick(x: number, y: number): Piece | null;
  /** The point of the floor, or of a plane above it, under a point of the canvas. */
  ground(x: number, y: number, above?: number): readonly [x: number, z: number];
  ready(): Promise<unknown>;
  dispose(): void;
}

const GATE = { walkway: { x: -1.78, w: .92 }, lane: { x: -.02, w: 1.62 }, service: { x: 1.86, w: .92 } } as const, HIGH = 1.1, SLATS = 9, DISTANCE = 17;
const box = (x0: number, y0: number, x1: number, y1: number, c = 0): Point[] => (c ? [[x0 + c, y0], [x1 - c, y0], [x1, y0 + c], [x1, y1 - c], [x1 - c, y1], [x0 + c, y1], [x0, y1 - c], [x0, y0 + c]] : [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
const SIGNS: Record<Zone, string> = { walkway: 'Walkway', lane: 'Vehicle lane', service: 'Service door' }, /** Lamp and name together. */ SIGN: Record<Zone, number> = { walkway: .93, lane: 1.12, service: 1.18 };
/** What was decided, as light. The words beside the model say it too. */
const LAMP: Record<Verdict, readonly [number, number, number]> = { none: [.05, .055, .065], open: [2.6, 2.35, 1.9], shut: [1.7, .16, .03], watch: [1.7, .62, .1], dim: [.22, .26, .34] };

export async function mountYard(canvas: HTMLCanvasElement, { phone = false }: { phone?: boolean } = {}): Promise<Yard> {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }), look = LOOKS.lamp;
  renderer.debug.checkShaderErrors = import.meta.env.DEV; renderer.toneMapping = look.tone; renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), camera = new PerspectiveCamera(20, 1, 1, 60), used: { dispose(): void }[] = [];
  await breathe(); scene.environment = await studio(renderer, look); await breathe();
  const m = await materials(phone), seg = phone ? 2 : 3, root = new Group(); scene.add(root);
  await breathe();
  const put = <T extends BufferGeometry>(parent: Group, geometry: T, material: Material, x = 0, y = 0, z = 0) => { const it = new Mesh(geometry, material); it.position.set(x, y, z); it.castShadow = it.receiveShadow = true; parent.add(it); used.push(geometry); return it; };
  /** A plate lying down: drawn from above, its top at `y`. */
  const lay = (pts: Point[], thick: number, y: number, material: Material, bevel = .012, holes: Point[][] = []) => { const it = put(root, slab(shapeOf(pts.map(([x, z]): Point => [x, -z]), holes.map((h) => pathOf(h.map(([x, z]): Point => [x, -z])))), thick, bevel, seg), material, 0, y - thick, 0); it.rotation.x = -Math.PI / 2; return it; };

  // The base: dark, blasted, with a lip, standing on a thin copper plate as the letter's layers do.
  const deck = m.graphite.clone(); deck.onBeforeCompile = m.graphite.onBeforeCompile; deck.customProgramCacheKey = m.graphite.customProgramCacheKey; deck.color.setHex(0x55575b); deck.metalness = .3; deck.roughness = .86; // paint, not bare metal: only a surface that scatters light shows a shadow
  const pale = deck.clone(), road = deck.clone(); for (const [p, c] of [[pale, 0xb9b3a6], [road, 0x26292e]] as const) { p.color.setHex(c); p.onBeforeCompile = m.graphite.onBeforeCompile; p.customProgramCacheKey = m.graphite.customProgramCacheKey; } used.push(deck, pale, road);
  const edge = box(-3.05, -1.95, 3.05, 2.3, .3);
  lay(edge, .2, 0, deck, .03);
  lay(box(-2.98, -1.88, 2.98, 2.23, .3), .05, -.2, m.copper, .008);
  lay(box(-3.05, -1.95, 3.05, 2.3, .3), .14, -.25, m.steel, .02);
  // The road and the walkway are let into it; both go on behind the wall.
  lay(box(GATE.lane.x - .84, -1.8, GATE.lane.x + .84, 1.3, .06), .03, .012, road, .008);
  for (let i = 0; i < 5; i++) lay(box(GATE.lane.x - .025, 1.02 - i * .62, GATE.lane.x + .025, 1.22 - i * .62), .02, .02, m.enamel, .004);
  for (let i = 0; i < 9; i++) { const z = 1.3 - i * .345; if (z - .315 > WALL[1] || z < WALL[0]) lay(box(GATE.walkway.x - .5, z - .315, GATE.walkway.x + .5, z, .02), .03, .012, pale, .008); }
  lay(box(1.36, -1.8, 2.36, 1.1, .06), .03, .012, m.steel, .008);
  // The tray the pieces wait in.
  lay(box(-2.8, 1.5, 2.72, 2.16, .1), .026, .01, m.steel, .008, [box(-2.76, 1.54, 2.68, 2.12, .09)]);

  // What the camera watches in each place: a frame of light let into the floor.
  const frames = Object.fromEntries(ZONES.map((z) => {
    const [x, at] = PLACE[z], w = z === 'lane' ? .8 : z === 'walkway' ? .47 : .47, d = z === 'lane' ? .72 : .55, light = new MeshStandardMaterial({ color: 0x0c0d0f, roughness: .6, metalness: .2 });
    lay(box(x - w, at - d, x + w, at + d, .07), .02, .03, light, .003, [box(x - w + .035, at - d + .035, x + w - .035, at + d - .035, .06)]); used.push(light);
    return [z, light];
  })) as Record<Zone, MeshStandardMaterial>;
  await breathe();

  // The wall: enamel in front, a line of copper, blued steel behind. The gates run between the plates.
  const wall = (z: number, thick: number, material: Material, grow: number, top: number, bevel: number) => {
    const y = HIGH + grow, e = 2.72, c = .2, k = .09, doors = ZONES.flatMap((n): Point[] => { const { x, w } = GATE[n], a = x - w / 2 - grow, b = x + w / 2 + grow; return [[a, 0], [a, y - k], [a + k, y], [b - k, y], [b, y - k], [b, 0]]; });
    put(root, slab(shapeOf([[-e, 0], ...doors, [e, 0], [e, top - c], [e - c, top], [-e + c, top], [-e, top - c]]), thick, bevel, seg), material, 0, 0, z);
  };
  wall(-.4, .08, m.enamel, 0, 1.66, .016); wall(-.54, .14, m.copper, .05, 1.63, .006); wall(-.62, .08, m.steel, 0, 1.66, .016);
  // A milled band over the openings carries the lamps; bolts hold the plates together.
  put(root, slab(shapeOf(box(-2.52, 1.21, 2.56, 1.53, .08)), .03, .01, seg), m.steel, 0, 0, -.325);
  const head = slab(shapeOf(circle(0, 0, .05, 24), [hole(0, 0, .024, 6)]), .035, .008, 2), at: Point[] = [[-2.6, 1.5], [2.6, 1.5], [-2.6, .12], [2.6, .12], [-1.07, .12], [1.09, .12], [-1.07, .98], [1.09, .98]];
  const heads = new InstancedMesh(head, m.polished, at.length); at.forEach(([x, y], i) => { heads.setMatrixAt(i, new Matrix4().makeTranslation(x, y, -.325)); }); heads.castShadow = true; root.add(heads); used.push(head, heads);
  const pins = new InstancedMesh(head, m.polished, 4); [[-2.72, -1.6], [2.72, -1.6], [-2.72, 1.2], [2.72, 1.2]].forEach(([x = 0, z = 0], i) => { pins.setMatrixAt(i, new Matrix4().makeRotationX(-Math.PI / 2).setPosition(x, -.012, z)); }); root.add(pins); used.push(pins);
  // Over each place its lamp and its name.
  const lamps = Object.fromEntries(ZONES.map((z) => {
    const text = SIGNS[z], x = GATE[z].x - SIGN[z] / 2, light = new MeshStandardMaterial({ color: 0x141414, roughness: .35, metalness: 0 });
    put(root, slab(shapeOf(circle(x + .07, 1.37, .07, 32), [hole(x + .07, 1.37, .052)]), .035, .008, 2), m.polished, 0, 0, -.3);
    put(root, slab(shapeOf(circle(x + .07, 1.37, .052, 32)), .02, .004, 1), light, 0, 0, -.298); used.push(light);
    const name = painted(600, 128, (c) => { c.fillStyle = '#fff'; c.font = '500 96px "General Sans", system-ui, sans-serif'; c.textBaseline = 'middle'; c.fillText(text, 4, 68); }), ink = new MeshStandardMaterial({ alphaMap: name, transparent: true, color: 0xe9e4d8, roughness: .7, metalness: 0, depthWrite: false });
    name.anisotropy = 8; const sign = put(root, new PlaneGeometry(1.05, .224), ink, x + .18 + .525, 1.37, -.291); sign.castShadow = false; used.push(name, ink);
    return [z, light];
  })) as Record<Zone, MeshStandardMaterial>;
  await breathe();

  // Roller gates: each slat goes up behind the wall and is gone.
  const pitch = HIGH / SLATS + .004, gates = ZONES.map((name) => {
    const { x, w } = GATE[name], slat = slab(shapeOf(box(-w / 2 - .03, .004, w / 2 + .03, pitch - .004)), .045, .012, 2), it = new InstancedMesh(slat, m.steel, SLATS);
    it.position.set(x, 0, -.5); it.castShadow = it.receiveShadow = true; it.frustumCulled = false; root.add(it); used.push(slat, it); return { name, it };
  });

  // The camera, on a mast that rises out of the wall. It turns to what it is shown.
  const mast = new Group(), eye = new Group(); mast.position.set(-.96, 1.66, -.47); root.add(mast);
  put(mast, new CylinderGeometry(.03, .03, .26, 16), m.polished, 0, .1, 0); put(mast, new CylinderGeometry(.075, .09, .05, 24), m.graphite, 0, .02, 0);
  eye.position.y = .27; mast.add(eye);
  const shell = put(eye, slab(shapeOf(box(-.1, -.085, .1, .085, .03)), .36, .016, seg), m.enamel, 0, 0, -.2); shell.castShadow = true;
  put(eye, slab(shapeOf(box(-.115, .07, .115, .1, .012)), .42, .008, 1), m.graphite, 0, 0, -.2);
  put(eye, new CylinderGeometry(.068, .068, .07, 28).rotateX(Math.PI / 2), m.graphite, 0, -.005, .185);
  put(eye, new TorusGeometry(.058, .009, 10, 32), m.copper, 0, -.005, .222);
  const pupil = new MeshStandardMaterial({ color: 0x05070a, roughness: .08, metalness: 0 }); put(eye, new SphereGeometry(.052, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, .4), pupil, 0, -.005, .218); used.push(pupil);

  // The pieces, turned and cut from copper: whatever is being judged is copper, everything that judges is steel.
  const pieces = Object.fromEntries(PIECES.map((p) => { const g = new Group(); root.add(g); g.userData['piece'] = p; return [p, g]; })) as Record<Piece, Group>;
  const foot = (g: Group, rx: number, rz = rx) => { put(g, slab(shapeOf(circle(0, 0, 1, 40).map(([x, y]): Point => [x * rx, y * rz])), .045, .012, 2).rotateX(-Math.PI / 2), m.graphite, 0, .03, 0); };
  const { person, dog, bicycle, backpack, truck } = pieces, dark = new MeshStandardMaterial({ color: 0x0d1116, roughness: .16, metalness: .1 }), rubber = new MeshStandardMaterial({ color: 0x17181a, roughness: .8 }); used.push(dark, rubber);
  const turned = new MeshStandardMaterial({ color: 0xd98259, metalness: 1, roughness: .3 }); used.push(turned);
  foot(person, .2);
  // Cut from the same plate as the dog: legs, coat, arms and a head.
  const side = [[.014, .07], [.098, .07], [.104, .34], [.112, .47], [.142, .335], [.188, .345], [.18, .55], [.138, .622], [.048, .642]] as const;
  put(person, slab(shapeOf([...side, ...[...side].reverse().map(([x, y]) => [-x, y] as const)]), .13, .024, seg + 1), m.copper, 0, 0, -.065);
  put(person, new SphereGeometry(.086, 36, 24), turned, 0, .735, 0);
  foot(dog, .34, .15);
  put(dog, slab(shapeOf([[-.33, .37], [-.28, .33], [-.2, .335], [.1, .345], [.14, .39], [.15, .47], [.19, .435], [.27, .42], [.315, .375], [.3, .335], [.23, .325], [.2, .27], [.19, .07], [.13, .07], [.12, .2], [-.13, .2], [-.15, .07], [-.21, .07], [-.215, .2], [-.24, .27], [-.3, .31]]), .12, .022, seg + 1), m.copper, 0, 0, -.06);
  foot(bicycle, .42, .13);
  const bar = (g: Group, a: readonly [number, number], b: readonly [number, number], r = .014, z = 0, material: Material = turned) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), it = put(g, new CylinderGeometry(r, r, l, 12), material, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z); it.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2; };
  for (const x of [-.235, .235]) { put(bicycle, new TorusGeometry(.155, .016, 10, 44), rubber, x, .235, 0); put(bicycle, new TorusGeometry(.139, .006, 8, 40), m.polished, x, .235, 0); put(bicycle, new CylinderGeometry(.018, .018, .07, 14).rotateX(Math.PI / 2), m.polished, x, .235, 0); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4 + .2; bar(bicycle, [x - Math.cos(a) * .135, .235 - Math.sin(a) * .135], [x + Math.cos(a) * .135, .235 + Math.sin(a) * .135], .0028, 0, m.polished); } }
  bar(bicycle, [-.235, .235], [-.02, .235]); bar(bicycle, [-.235, .235], [-.1, .45]); bar(bicycle, [-.1, .45], [.15, .46]); bar(bicycle, [-.02, .235], [.15, .46]); bar(bicycle, [-.02, .235], [-.12, .52]); bar(bicycle, [.235, .235], [.135, .55]);
  put(bicycle, slab(shapeOf(box(-.18, .515, -.05, .545, .012)), .06, .012, 2), rubber, 0, 0, -.03); put(bicycle, new CylinderGeometry(.013, .013, .24, 12).rotateX(Math.PI / 2), m.polished, .14, .555, 0);
  put(bicycle, new CylinderGeometry(.04, .04, .014, 20).rotateX(Math.PI / 2), m.polished, -.02, .235, .02);
  foot(backpack, .22, .18);
  put(backpack, slab(shapeOf(box(-.15, .07, .15, .43, .07)), .17, .035, seg + 1), m.copper, 0, 0, -.085); put(backpack, slab(shapeOf(box(-.105, .11, .105, .25, .035)), .06, .018, seg), m.copper, 0, 0, .06);
  const strap = put(backpack, new TorusGeometry(.055, .012, 10, 24, Math.PI), m.graphite, 0, .425, 0); strap.castShadow = true;
  put(truck, slab(shapeOf([[-.6, .13], [.56, .13], [.61, .18], [.61, .33], [.56, .4], [.42, .44], [.27, .7], [-.55, .7], [-.6, .65]]), .6, .035, seg + 1), m.copper, 0, 0, -.3);
  for (const z of [-.306, .286]) { put(truck, slab(shapeOf([[.12, .43], [.39, .43], [.262, .635], [.12, .635]]), .02, .004, 1), dark, 0, 0, z); put(truck, slab(shapeOf(box(-.52, .2, .04, .6, .03), [pathOf(box(-.505, .215, .025, .585, .025))]), .014, .003, 1), m.copper, 0, 0, z + .003); }
  for (const x of [-.36, .36]) for (const z of [-.27, .27]) { put(truck, new CylinderGeometry(.125, .125, .11, 32).rotateX(Math.PI / 2), rubber, x, .125, z); put(truck, new CylinderGeometry(.066, .066, .118, 28).rotateX(Math.PI / 2), m.polished, x, .125, z); }
  const back = new Group(); back.position.x = -.603; back.rotation.y = -Math.PI / 2; truck.add(back);
  for (const x of [-.135, .135]) { put(back, slab(shapeOf(box(x - .118, .47, x + .118, .63, .02)), .012, .003, 1), dark); put(back, slab(shapeOf(box(x - .125, .19, x + .125, .65, .025), [pathOf(box(x - .112, .203, x + .112, .637, .02))]), .01, .003, 1), m.copper); put(back, slab(shapeOf(box(x * 1.86 - .018, .3, x * 1.86 + .018, .42, .008)), .012, .003, 1), m.polished); }
  put(back, slab(shapeOf(box(-.27, .11, .27, .165, .015)), .04, .01, 2), m.polished);
  await breathe();

  // What it stands on: only its own shadow, on the page's ground.
  const contact = painted(512, 384, (x) => { x.fillStyle = '#000'; soften(x, 26)(84, 84, 344, 216); }), under = new Mesh(new PlaneGeometry(9.6, 7.2), new MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false, opacity: .8 }));
  under.rotation.x = -Math.PI / 2; under.position.set(.15, -.4, .3); under.renderOrder = -1; root.add(under); used.push(contact, under.geometry, under.material);

  const key = new SpotLight(look.keyColor, 0, 0, .42, .9, 1.5); key.position.set(-6.4, 7.4, 6.2); key.target.position.set(.1, .3, .2);
  key.castShadow = true; key.shadow.mapSize.setScalar(phone ? 1024 : 2048); key.shadow.bias = -.0005; key.shadow.normalBias = .018; key.shadow.radius = phone ? 3 : 5; key.shadow.camera.near = 4; key.shadow.camera.far = 20;
  const rim = new DirectionalLight(look.rimColor, .8), fill = new DirectionalLight(0xcfe0ff, .16); rim.position.set(6, 3, -5); fill.position.set(5, 3, 6);
  scene.add(key, key.target, rim, fill);

  const state: YardState = { az: -.5, el: .46, span: 6.2, x: .5, y: .5, at: [0, .2], gain: 1, zone: 'walkway', glow: 0, verdict: 'none', look: [0, .6], held: null, lift: 0 };
  const v = new Vector3(), M = new Matrix4(), lamp = new Color(), ray = new Raycaster(); let width = 1, height = 1;
  const light = (material: MeshStandardMaterial, [r, g, b]: readonly [number, number, number], k: number) => { material.emissive.copy(lamp.setRGB(r * k, g * k, b * k)); };

  function apply(w: World) {
    for (const p of PIECES) { const b = w.pieces[p]; pieces[p].position.set(b.x, b.y + .012 + (p === state.held ? state.lift * .07 : 0), b.z); pieces[p].rotation.y = b.turn; }
    for (const { name, it } of gates) { for (let i = 0; i < SLATS; i++) { const up = Math.min(i * pitch + w.gates[name] * HIGH, HIGH + .06 + i * .002); it.setMatrixAt(i, M.makeTranslation(0, up, 0)); } it.instanceMatrix.needsUpdate = true; }
    for (const z of ZONES) { const on = z === state.zone; light(lamps[z], LAMP[on ? state.verdict : 'none'], 1); light(frames[z], on ? LAMP[state.verdict === 'none' ? 'dim' : state.verdict] : LAMP.none, on ? state.glow * .75 : 1); }
    const [lx, lz] = state.look; eye.lookAt(v.set(lx, 1.05, lz + 1.1));
    camera.fov = 2 * Math.atan(state.span / 2 / DISTANCE) * 180 / Math.PI; camera.updateProjectionMatrix();
    const { az, el, at: [ax, az0] } = state; camera.position.set(ax + Math.sin(az) * Math.cos(el) * DISTANCE, .45 + Math.sin(el) * DISTANCE, az0 + Math.cos(az) * Math.cos(el) * DISTANCE); camera.lookAt(ax, .45, az0);
    camera.setViewOffset(width, height, (.5 - state.x) * width, (.5 - state.y) * height, width, height);
    scene.environmentIntensity = state.gain; key.intensity = 330 * state.gain; /* one lamp, so that everything on the deck throws a shadow */ rim.intensity = .5 * state.gain;
    camera.updateMatrixWorld(); root.updateMatrixWorld();
  }
  /** Corners of what a piece takes up, in its own measures. */
  const SIZE: Record<Piece, readonly [number, number, number]> = { person: [.2, .82, .2], dog: [.36, .5, .14], bicycle: [.42, .58, .13], backpack: [.22, .5, .18], truck: [.34, .74, .64] };
  const yard: Yard = {
    state,
    resize(w, h, dpr) { width = w; height = h; camera.aspect = w / h; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); },
    render(w) { apply(w); renderer.render(scene, camera); },
    frame(p) {
      const [sx, sy, sz] = SIZE[p]; let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
      for (const x of [-sx, sx]) for (const y of [0, sy]) for (const z of [-sz, sz]) { v.set(x, y, z).applyMatrix4(pieces[p].matrixWorld).project(camera); const px = (v.x + 1) / 2 * width, py = (1 - v.y) / 2 * height; l = Math.min(l, px); r = Math.max(r, px); t = Math.min(t, py); b = Math.max(b, py); }
      // Seen through the gate, the frame ends at the lintel: above it is the sign.
      const { x, z } = pieces[p].position; if (z < WALL[0]) { v.set(x, HIGH, WALL[1]).applyMatrix4(root.matrixWorld).project(camera); t = Math.max(t, (1 - v.y) / 2 * height + 10); }
      return [l, t, r - l, b - t];
    },
    pick(x, y) {
      ray.setFromCamera(new Vector2(x / width * 2 - 1, 1 - y / height * 2), camera);
      // A little generous: a finger is wider than a bicycle's tube.
      let best: Piece | null = null, near = Infinity;
      for (const p of PIECES) { const [hit] = ray.intersectObject(pieces[p], true), [l, t, w, h] = yard.frame(p), inBox = x > l - 6 && x < l + w + 6 && y > t - 6 && y < t + h + 6, d = hit ? hit.distance - 100 : inBox ? camera.position.distanceTo(pieces[p].position) : Infinity; if (d < near) { near = d; best = p; } }
      return best;
    },
    ground(x, y, above = 0) { ray.setFromCamera(new Vector2(x / width * 2 - 1, 1 - y / height * 2), camera); const { origin: o, direction: d } = ray.ray, k = (above - o.y) / d.y; return [o.x + d.x * k, o.z + d.z * k]; },
    async ready() { await warm(renderer, scene, camera); await breathe(); },
    dispose() { for (const u of used) u.dispose(); scene.environment?.dispose(); renderer.dispose(); },
  };
  return yard;
}
