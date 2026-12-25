// The stations of the two project diagrams: what a picture goes through at GateGard, and what a photo goes through at MedRead.
// Machined from the monogram's own materials, under the same light. Only scripts/render-stills.ts uses this; it never ships.
import {
  ACESFilmicToneMapping, type BufferGeometry, Group, type Material, Mesh, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial,
  DirectionalLight, SpotLight, WebGLRenderer,
} from 'three';
import { type Board, box, disc, line, type Plate, type Point, rect } from '../src/object/engrave';
import { circle, G, inset, pathOf, shapeOf, slab } from '../src/object/geometry';
import { cut, LOOKS, materials, studio } from '../src/object/materials';

/** Square with its corners cut, like every plate on the site. */
const square = (w: number, h = w, c = .24): Point[] => { const x = w / 2, y = h / 2; return [[x, y - c], [x - c, y], [-x + c, y], [-x, y - c], [-x, -y + c], [-x + c, -y], [x - c, -y], [x, -y + c]]; };
const plate = (draw: (b: Board) => void): Plate => ({ draw, light: [] });
const FINE = .014, WIDE = .032;

const bicycle = (b: Board, x: number, y: number, s: number) => {
  const at = (px: number, py: number): Point => [x + px * s, y + py * s];
  for (const px of [-.32, .32]) { disc(b, at(px, 0), .22 * s, 1); disc(b, at(px, 0), .165 * s, 0); }
  line(b, [at(-.32, 0), at(-.12, .33), at(.2, .33), at(0, 0), at(-.32, 0)], WIDE); line(b, [at(0, 0), at(-.16, .42)], WIDE); line(b, [at(.32, 0), at(.17, .46), at(.3, .46)], WIDE); line(b, [at(-.26, .42), at(-.06, .42)], WIDE);
};
const lines = (b: Board, x: number, y: number, w: readonly number[], step = .16) => { w.forEach((l, i) => { line(b, [[x, y - i * step], [x + l, y - i * step]], WIDE, .9); }); };
/** Writing nobody can read yet. */
const scrawl = (b: Board, x: number, y: number, w: number, k: number) => {
  line(b, Array.from({ length: 60 }, (_, i): Point => { const t = i / 59; return [x + w * t + .03 * Math.sin(i * 1.7 + k), y + .055 * Math.sin(i * (1 + .23 * Math.sin(k + i * .21))) + .02 * Math.sin(i * .4 + k)]; }), .02);
};

export async function parts() {
  const { grains, enamel, copper, steel, graphite } = await materials(false);
  const make = () => {
    const g = new Group();
    const add = (geometry: BufferGeometry, material: Material | Material[], x = 0, y = 0, z = 0) => { const m = new Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    return { g, add };
  };
  const onEnamel = async (draw: (b: Board) => void) => (await cut(enamel, plate(draw), false, { depth: 5, ink: 0x241a12, dark: .9 })).material;
  const onCopper = async (draw: (b: Board) => void) => (await cut(copper, plate(draw), false, { grain: grains.brushed, depth: 9, ink: 0x1c0803, dark: .92, look: { color: 0xe08a62, metalness: .74, roughness: .66, envMapIntensity: 1.25 } })).material;
  const onSteel = async (draw: (b: Board) => void) => (await cut(steel, plate(draw), false, { grain: grains.brushed, depth: 8, ink: 0xb9cbdb, dark: .72 })).material;
  const onGraphite = async (draw: (b: Board) => void) => (await cut(graphite, plate(draw), false, { grain: grains.blasted, depth: 9, ink: 0x080808, dark: .75 })).material;
  const base = (s = 2.3, t = .2) => slab(shapeOf(square(s)), t, .025, 3);
  /** A wall or a bar: a thin outline, pulled up. */
  const wall = (w: number, d: number, h: number, bevel = .014) => slab(shapeOf(square(w, d, Math.min(w, d) * .22)), h, bevel, 2);

  /** What the camera sees: the scene, engraved, in a raised frame. */
  const picture = async () => {
    const { g, add } = make();
    add(base(), graphite);
    add(slab(shapeOf(square(2.1)), .1, .012, 3), [await onEnamel((b) => {
      line(b, [[-.82, -.3], [.82, -.3]], FINE); line(b, box(-.42, .2, .5, .98), FINE); line(b, box(.46, .22, .56, 1.02), FINE);
      bicycle(b, -.3, -.42, .82); line(b, box(-.3, -.27, 1, .78), WIDE); // boxed, as the detector does
      for (const [sx, sy] of [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const) line(b, [[sx * .86, sy * .7], [sx * .86, sy * .86], [sx * .7, sy * .86]], WIDE);
    }), enamel], 0, 0, .2);
    add(slab(shapeOf(square(2.2), [pathOf(square(1.94, 1.94, .2))]), .2, .016, 3), graphite, 0, 0, .2);
    return g;
  };
  /** The part of the picture the rule is about, standing out from the rest. */
  const zone = async () => {
    const { g, add } = make();
    add(base(2.3, .24), [await onSteel((b) => { line(b, box(.0, 0, 1.98, 1.9), FINE); line(b, box(.36, .28, 1.1, 1.2), WIDE); for (let i = 0; i < 9; i++) line(b, [[-.18 + i * .13, -.32], [-.1 + i * .13, -.32]], .02); }), steel]);
    add(slab(shapeOf(square(1.12, 1.02, .16)), .2, .014, 3), [await onCopper((b) => { line(b, box(0, 0, .92, .82), FINE); bicycle(b, 0, -.1, .74); }), copper], -.4, -.4, .24);
    return g;
  };
  /** Four rules, the highest priority first. The one that decides is enamel. */
  const rules = async () => {
    const { g, add } = make();
    add(base(2.3, .2), copper);
    for (const [i, h] of [.62, .44, .28, .28].entries()) { add(wall(.4, 1.86, h), i === 2 ? [await onEnamel((b) => { line(b, [[0, -.7], [0, .42]], WIDE); disc(b, [0, .66], .07); }), enamel] : [await onCopper((b) => { line(b, [[0, -.7], [0, .42]], WIDE); disc(b, [0, .66], .07); }), copper], -.75 + i * .5, 0, .2); }
    return g;
  };
  /** Two ways in, one answer out. */
  const decision = async () => {
    const { g, add } = make(), pocket: Point[] = [[.72, 0], [0, .72], [-.72, 0], [0, -.72]];
    add(base(2.3, .14), copper); add(slab(shapeOf(square(2.18)), .3, .01, 1), copper, 0, 0, .06); add(base(2.3, .14), copper, 0, 0, .18);
    add(slab(shapeOf(square(2.3), [pathOf(pocket)]), .16, .018, 3), [await onCopper((b) => { line(b, [[-1, .34], [-.38, .34]], .058); line(b, [[-1, -.34], [-.38, -.34]], .058); line(b, [[.72, 0], [1.02, 0]], .058); }), copper], 0, 0, .34);
    add(slab(shapeOf(inset([...pocket], .05)), .34, .02, 3), [await onEnamel((b) => { for (const y of [-.09, .09]) line(b, [[-.24, y], [.24, y]], .06); }), enamel], 0, 0, .34);
    return g;
  };
  /** The simulated door: a shutter in two rails, most of the way up. */
  const door = async () => {
    const { g, add } = make();
    add(base(2.3, .24), [await onGraphite((b) => { line(b, [[-.72, -.1], [-.72, -1]], WIDE); line(b, [[.72, -.1], [.72, -1]], WIDE); for (const y of [-.3, -.55, -.8]) line(b, [[-.1, y - .08], [0, y + .06], [.1, y - .08]], .05); }), graphite]);
    for (const x of [-.86, .86]) add(wall(.26, .34, 1.72), graphite, x, .4, .24);
    add(wall(1.98, .46, .3), copper, 0, .4, 1.9);
    for (let i = 0; i < 7; i++) add(wall(1.5, .14, .128, .02), steel, 0, .4, 1.02 + i * .13);
    add(wall(1.5, .2, .07), copper, 0, .4, .95);
    return g;
  };

  /** A photo of a prescription: a curled corner, and writing that is hard to read. */
  const photo = async () => {
    const { g, add } = make();
    add(base(), graphite);
    const under = add(slab(shapeOf(square(1.66, 2.02, .1)), .05, .01, 2), enamel, .1, -.02, .2); under.rotation.z = -.16;
    const sheet = add(slab(shapeOf(square(1.66, 2.02, .1)), .06, .01, 2), [await onEnamel((b) => { line(b, box(0, .72, 1.3, .26), FINE); [.36, .12, -.12, -.36].forEach((y, i) => { scrawl(b, -.62, y, 1.24 - (i % 3) * .24, i * 2.1); }); scrawl(b, .12, -.72, .5, 9); }), enamel], -.04, .02, .27); sheet.rotation.z = .07;
    return g;
  };
  /** Photos waiting in a rack. */
  const queue = async () => {
    const { g, add } = make();
    add(base(2.3, .24), [await onSteel((b) => { for (let i = 0; i < 7; i++) line(b, [[-.9 + i * .3, -.86], [-.9 + i * .3, .86]], .05); }), steel]);
    for (const y of [-.94, .94]) add(wall(2, .12, .34), steel, 0, y, .24);
    for (const i of [0, 1, 2, 3, 4]) { const card = add(wall(.07, 1.6, 1.02 - (i % 2) * .1, .012), i === 4 ? copper : enamel, -.9 + i * .3, 0, .2); card.rotation.y = -.07; }
    return g;
  };
  /** The sheet goes in under the reading head. */
  const reader = async () => {
    const { g, add } = make();
    add(base(2.3, .2), copper);
    add(slab(shapeOf(square(2.5, 1.24, .08)), .05, .01, 2), [await onEnamel((b) => { [.34, .12, -.1, -.32].forEach((y, i) => { scrawl(b, -1.1, y, .7, i * 2); }); lines(b, .52, .34, [.56, .44, .6, .36], .22); }), enamel], 0, 0, .23);
    for (const y of [-.86, .86]) add(wall(.94, .36, .52), copper, 0, y, .2);
    add(slab(shapeOf(square(.94, 2.08, .14)), .16, .014, 3), copper, 0, 0, .62); add(slab(shapeOf(square(.82, 1.96, .12)), .1, .01, 1), copper, 0, 0, .74);
    add(slab(shapeOf(square(.94, 2.08, .14)), .16, .014, 3), [await onCopper((b) => { line(b, [[0, -.84], [0, .84]], .058); for (let i = 0; i < 11; i++) line(b, [[.12, -.8 + i * .16], [i % 5 ? .22 : .32, -.8 + i * .16]], .022); }), copper], 0, 0, .8);
    return g;
  };
  /** The bar stands at three quarters of the scale. */
  const gate = async () => {
    const { g, add } = make();
    add(base(2.3, .24), [await onGraphite((b) => { line(b, [[-1, 0], [1, 0]], .058); }), graphite]);
    for (const y of [-.82, .82]) { add(wall(.36, .3, 1.8), graphite, 0, y, .24); for (let i = 1; i < 8; i++) add(wall(i % 2 ? .4 : .46, .1, .022, .006), steel, 0, y + Math.sign(y) * -.12, .24 + i * .215); }
    add(wall(.22, 1.5, .16), copper, 0, 0, 1.5); for (const y of [-.82, .82]) add(wall(.52, .42, .22), copper, 0, y, 1.47);
    return g;
  };
  /** The same page, set in type. */
  const copy = async () => {
    const { g, add } = make();
    add(base(), copper);
    add(slab(shapeOf(square(1.7, 2.04, .1)), .09, .012, 3), [await onEnamel((b) => { rect(b, [-.24, .74, .78, .15], .9); lines(b, -.63, .42, [1.2, 1.02, 1.24], .15); lines(b, -.63, -.12, [.94, 1.16], .15); line(b, box(0, -.66, 1.26, .4), FINE); lines(b, -.5, -.6, [.8, .6], .13); }), enamel], 0, 0, .2);
    return g;
  };
  /** Someone looks at it. */
  const person = async () => {
    const { g, add } = make(), body: Point[] = [[.78, -.78], [.78, -.36], [.5, -.02], [-.5, -.02], [-.78, -.36], [-.78, -.78]];
    add(base(2.3, .24), [await onSteel((b) => { line(b, box(0, 0, 1.94, 1.94), FINE); }), steel]);
    add(slab(shapeOf(body), .3, .03, 4), enamel, 0, 0, .24); add(slab(shapeOf(circle(0, .42, .36, 48)), .4, .03, 4), enamel, 0, 0, .24);
    return g;
  };
  /** A blank on the fixture: the next letter is scribed on it, and the cutter has only been round once. */
  const blank = async () => {
    const { g, add } = make(), g1 = G.map(([x, y]): Point => [x * .62, y * .62]);
    const raw = steel.clone(); raw.color.setHex(0xa9aba8); raw.roughness = .46;
    add(base(2.3, .5), [(await cut(raw, plate((b) => { line(b, [...g1, g1[0] ?? [0, 0]], .05); line(b, [[-1.04, 0], [1.04, 0]], .007, .5); line(b, [[0, -1.04], [0, 1.04]], .007, .5); for (const x of [-.74, .74]) line(b, [[x, -1], [x, 1]], .006, .35); for (const y of [-.8, .8]) line(b, [[-1, y], [1, y]], .006, .35); }), false, { grain: grains.brushed, depth: 9, ink: 0x2a1a12, dark: .9, look: { color: 0xb4b6b2, metalness: .8, roughness: .44 } })).material, raw]);
    for (const [x, y, r] of [[-1.02, .5, 0], [1.02, -.5, Math.PI]] as const) {
      const clamp = new Group(), arm = new Mesh(slab(shapeOf(square(.72, .34, .06)), .14, .014, 3), copper), bolt = new Mesh(slab(shapeOf(circle(0, 0, .11, 6)), .14, .01, 2), graphite), block = new Mesh(slab(shapeOf(square(.3, .42, .05)), .52, .014, 2), graphite);
      arm.position.set(.02, 0, .52); bolt.position.set(-.1, 0, .66); block.position.set(-.3, 0, 0); for (const m of [arm, bolt, block]) m.castShadow = m.receiveShadow = true;
      clamp.add(arm, bolt, block); clamp.position.set(x, y, 0); clamp.rotation.z = r; g.add(clamp);
    }
    return g;
  };
  return { blank, picture, zone, rules, decision, door, photo, queue, reader, gate, copy, person };
}
export type PartName = keyof Awaited<ReturnType<typeof parts>>;

/** One station, lying on nothing, with the shadow it would throw. The camera is the plates' own, further away, so that neighbours agree. */
export async function drawPart(canvas: HTMLCanvasElement, name: PartName, size: number, span: number): Promise<void> {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.toneMapping = ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  renderer.setPixelRatio(2); renderer.setSize(size, size, false);
  const scene = new Scene(), root = new Group(), camera = new PerspectiveCamera(6, 1, 1, 200), light = .25, a = -.62 + light * .8;
  scene.environment = await studio(renderer, LOOKS.studio); scene.environmentRotation.set(-1.05, -.3, 0); scene.environmentIntensity = 1.1; // seen from above, the faces mirror the ceiling: it is turned until the lamps hang there
  // The blank lies in the V3 studio, whose soft box stands in front of the letter: tipped over, it hangs above the bench.
  if (name === 'blank') { scene.environmentRotation.set(-1.25, -.3, 0); scene.environmentIntensity = 1.15; }
  const ground = new Mesh(new PlaneGeometry(9, 9), new ShadowMaterial({ opacity: .5 })); ground.receiveShadow = true;
  root.add(await (await parts())[name](), ground); root.rotation.x = -Math.PI / 2; scene.add(root);
  const key = new SpotLight(0xfff1dc, 215, 0, .3, 1, 1.6); key.position.set(Math.sin(a) * 6.5, 8.6, Math.cos(a) * 5); key.castShadow = true; key.shadow.mapSize.setScalar(2048); key.shadow.bias = -.0004; key.shadow.normalBias = .02; key.shadow.radius = 5; key.shadow.camera.near = 3; key.shadow.camera.far = 16;
  const rim = new DirectionalLight(0xff8a50, .22), fill = new DirectionalLight(0xcfe0ff, .1); rim.position.set(5, 1.6, -4.5); fill.position.set(4, 1, 6);
  scene.add(key, key.target, rim, fill);
  const far = span / (2 * Math.tan(camera.fov * Math.PI / 360)), az = .62, el = .5;
  camera.position.set(Math.sin(az) * Math.cos(el) * far, Math.sin(el) * far, Math.cos(az) * Math.cos(el) * far); camera.lookAt(0, .55, 0);
  await renderer.compileAsync(scene, camera); renderer.render(scene, camera); renderer.render(scene, camera);
}
