import {
  ACESFilmicToneMapping, BackSide, type BufferGeometry, type Camera, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial, type ToneMapping, MeshPhysicalMaterial, MeshStandardMaterial, NoColorSpace,
  type Object3D, PlaneGeometry, PMREMGenerator, RepeatWrapping, Scene, ShaderChunk, SphereGeometry, Sprite, type Texture, type WebGLRenderer,
} from 'three';
import { type Corners, engraving, type Plate, turns } from './engrave';

type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;
/** Blurred rectangles. Drawn as the shadow of something off the canvas, because Safari has no canvas `filter`; a shadow's blur is twice the filter's. */
export function soften(x: CanvasRenderingContext2D, radius: number): (px: number, py: number, w: number, h: number) => void {
  const away = 4096; x.shadowBlur = radius * 2; x.shadowOffsetX = away;
  return (px, py, w, h) => { x.shadowColor = String(x.fillStyle); x.fillRect(px - away, py, w, h); };
}
export function painted(w: number, h: number, draw: Draw): CanvasTexture<HTMLCanvasElement> {
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const c = canvas.getContext('2d', { willReadFrequently: true }); // engrave.ts reads the grain back
  if (!c) throw new Error('No 2D canvas');
  draw(c, w, h);
  return new CanvasTexture(canvas);
}
const grain = (size: number, repeat: number, draw: Draw) => {
  const t = painted(size, size, draw);
  t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = NoColorSpace; t.anisotropy = 8; t.repeat.set(repeat, repeat);
  return t;
};

// Seeded, so that the live object and its rendered stills have the same grain.
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const grey = (v: number, a = 1) => `rgba(${v},${v},${v},${a})`;
/** Long, faint strokes in one direction, as an abrasive belt leaves them. Drawn twice across the seam. */
const brushed: Draw = (x, s) => {
  x.fillStyle = grey(140); x.fillRect(0, 0, s, s);
  // Many short, faint ones: a few long dark ones look like the grain of wood.
  for (let i = 0; i < s * s * .057; i++) {
    x.fillStyle = grey(Math.floor(104 + rnd() * 92), .1);
    const w = 40 + rnd() * 210, px = rnd() * s, py = Math.floor(rnd() * s);
    x.fillRect(px, py, w, 1); if (px + w > s) x.fillRect(px - s, py, w, 1);
  }
};
/** Bead-blasted, not cast: a fine, even tooth. */
const blasted: Draw = (x, s) => {
  x.fillStyle = grey(138); x.fillRect(0, 0, s, s);
  for (let i = 0; i < 26000; i++) { x.fillStyle = grey(rnd() > .5 ? 205 : 60, .13); x.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 1.6, 1 + rnd() * 1.6); }
};
/** Handling marks: they only change how sharp a reflection is, so they show when the light moves. */
const smudge: Draw = (x, s) => {
  x.fillStyle = grey(125); x.fillRect(0, 0, s, s); const soft = soften(x, 14);
  for (let i = 0; i < 70; i++) { x.fillStyle = grey(Math.floor(100 + rnd() * 70), .3); soft(rnd() * s, rnd() * s, 20 + rnd() * 120, 8 + rnd() * 40); }
};

/** A panel of the studio: size, place, colour, strength. */
type Panel = readonly [w: number, h: number, at: readonly [number, number, number], rgb: readonly [number, number, number], k: number];
export interface Look { tone: ToneMapping; room: number; wall: number; ground: number; panels: readonly Panel[]; key: number; keyColor: number; rim: number; rimColor: number; fill: number }
const WARM = [1, .96, .9] as const, DAY = [.93, .965, 1] as const, EMBER = [1, .62, .42] as const;
/**
 * Four ways to light the same object, compared in docs/v3.1-art-direction.md and docs/v3.2-hero-studies.md. The letter and GateGard's yard use `lamp`; the others stay for the bench.
 * The room matters as much as the lamps: metal shows what stands round it, so a letter in a light sweep has to reflect a light sweep.
 */
export const LOOKS = {
  /** A: a bright editorial table top. */
  editorial: { tone: ACESFilmicToneMapping, room: .34, wall: .62, ground: .72, key: 120, keyColor: 0xfff3e2, rim: .1, rimColor: 0xffc9a4, fill: .1, panels: [
    [10, 6, [-1, 8, 1.5], WARM, 4.2], [3, 11, [-8, .6, 3.4], WARM, 5], [7, 9, [5.4, .5, 8.6], DAY, 1.5], [5, 8, [-5, 1, 9], WARM, 1.1]] },
  /** B: a dark workshop with one lamp. */
  workshop: { tone: ACESFilmicToneMapping, room: .012, wall: .02, ground: .045, key: 210, keyColor: 0xffe2bd, rim: .5, rimColor: 0xff9a62, fill: .04, panels: [
    [7, 3.4, [-2, 8, 2], WARM, 8], [1.1, 11, [-8.2, .6, 3], WARM, 17], [2.6, 9, [6.2, 1.2, 7.4], DAY, 1.6], [1.2, 9, [8.4, 1, -3], EMBER, 7]] },
  /** The site's light since V3.2: B's one lamp, with a cool window opposite so that blued steel stays blue, and a warm strip behind for the copper's edge. */
  lamp: { tone: ACESFilmicToneMapping, room: .012, wall: .026, ground: .07, key: 215, keyColor: 0xffe6c8, rim: .6, rimColor: 0xffa06c, fill: .2, panels: [
    [7.5, 3.8, [-2, 8, 2], WARM, 7], [1.2, 11, [-8.2, .6, 3], WARM, 16], [2.8, 8, [7, 2, 7], DAY, 2.3], [2.6, 5, [2.6, 4.2, 9.2], DAY, .42], [1.2, 9, [8.4, 1, -3], EMBER, 6.5]] },
  /** C: a light sweep with black flags, so that faces fall off and edges still catch a line. */
  studio: { tone: ACESFilmicToneMapping, room: .03, wall: .075, ground: .3, key: 165, keyColor: 0xfff0dc, rim: .3, rimColor: 0xffb285, fill: .05, panels: [
    [9, 4.4, [-1, 8, 1.5], WARM, 5.6], [1.4, 11, [-8.2, .6, 3], WARM, 14], [5, 7, [6.6, 3.4, 7.6], DAY, 2.7], [3.6, 6, [-4.2, 3, 9.4], WARM, 1.9], [1.2, 9, [8.4, 1, -3], EMBER, 5]] },
} as const satisfies Record<string, Look>;

/** The room and its softboxes, turned into a reflection map. Each softbox falls off towards its edges: a hard-edged panel is what makes metal look computed. */
export async function studio(renderer: WebGLRenderer, look: Look): Promise<Texture> {
  const s = new Scene(), used: { dispose(): void }[] = [];
  const soft = painted(64, 64, (x) => {
    const px = x.createImageData(64, 64);
    const edge = Float32Array.from({ length: 64 }, (_, i) => 1 - Math.max(0, (Math.abs(i / 31.5 - 1) - .3) / .7) ** 2);
    px.data.fill(255);
    for (let i = 0; i < 64 * 64; i++) px.data[i * 4 + 3] = 255 * (edge[i % 64] ?? 0) * (edge[i >> 6] ?? 0);
    x.putImageData(px, 0, 0);
  });
  used.push(soft);
  const add = (geometry: BufferGeometry, material: MeshBasicMaterial) => { const m = new Mesh(geometry, material); used.push(geometry, material); s.add(m); return m; };
  // The room: dark overhead, lighter where the sweep comes up behind and under the table.
  const room = new SphereGeometry(13, 48, 32), at = room.getAttribute('position'), tone = new Float32Array(at.count * 3), c = new Color();
  for (let i = 0; i < at.count; i++) {
    const y = at.getY(i) / 13, low = Math.min(1, Math.max(0, .5 - y * 1.6)), mid = Math.max(0, 1 - Math.abs(y + .1) * 1.7), k = look.room + (look.ground - look.room) * low + (look.wall - look.room) * mid * (1 - low);
    c.setRGB(k, k * .975, k * .93).toArray(tone, i * 3);
  }
  room.setAttribute('color', new Float32BufferAttribute(tone, 3));
  add(room, new MeshBasicMaterial({ vertexColors: true, side: BackSide }));
  for (const [w, h, [x, y, z], [r, g, b], k] of look.panels) {
    const m = new MeshBasicMaterial({ map: soft, side: DoubleSide, transparent: true, depthWrite: false }); m.color.setRGB(r * k, g * k, b * k);
    const p = add(new PlaneGeometry(w, h), m); p.position.set(x, y, z); p.lookAt(0, 0, 0);
  }
  await breathe();
  const generator = new PMREMGenerator(renderer), { texture } = generator.fromScene(s, .008, .1, 60);
  generator.dispose(); used.forEach((x) => { x.dispose(); });
  return texture;
}

/** Gives the page a turn. Building everything in one go would hold it for half a second. */
export const breathe = () => new Promise<void>((next) => { setTimeout(next); });

/** Everything on the graphics card before it is shown. Its programs are linked beside the page, but the first frame then asks about all of them at once: so the first frame is drawn one material at a time. */
export async function warm(renderer: WebGLRenderer, scene: Scene, camera: Camera): Promise<void> {
  await renderer.compileAsync(scene, camera);
  const by = new Map<unknown, Object3D[]>();
  scene.traverseVisible((o) => { if (o instanceof Mesh || o instanceof Sprite) { const k: unknown = Array.isArray(o.material) ? o.material[0] : o.material; by.set(k, [...by.get(k) ?? [], o]); } });
  const every = [...by.values()];
  for (const o of every.flat()) o.visible = false;
  for (const some of every) { await breathe(); for (const o of some) o.visible = true; renderer.render(scene, camera); }
}

/** How a metal is worked. `edge`: roughness of the cut edge; `hollow`: how dark the bottom of a cut gets. */
interface Finish { edge: number; side: number; cutEdge?: number }
/**
 * What tells machined metal from a picture of it, added to three.js' own material:
 * the studio is near, so a flat face shows a gradient and it slides when the plate moves; the cut edge has its own finish, brighter and
 * smoother than the face; and less light reaches the bottom of a cut.
 */
function machined(s: { vertexShader: string; fragmentShader: string }, { edge, side, cutEdge = 1.12 }: Finish, cuts: boolean) {
  s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float trim; varying float vTrim; varying vec3 vRoom;\nvoid main() { vTrim = trim; \n#ifdef USE_INSTANCING\nvRoom = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz;\n#else\nvRoom = (modelMatrix * vec4(position, 1.)).xyz;\n#endif\n');
  s.fragmentShader = s.fragmentShader
    .replace('#include <envmap_physical_pars_fragment>', 'varying vec3 vRoom;\n' + ShaderChunk.envmap_physical_pars_fragment
      .replace('vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );', 'reflectVec = normalize( reflectVec * 3.1 + vRoom ); vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );'))
    .replace('void main() {', `varying float vTrim;\nvoid main() { float bright = smoothstep(.75, .95, vTrim), flank = smoothstep(.4, .48, vTrim) * (1. - bright), bore = smoothstep(.1, .2, vTrim) * (1. - smoothstep(.3, .4, vTrim));`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, ${side.toFixed(3)}, flank), ${edge.toFixed(3)}, bright); diffuseColor.rgb *= 1. + ${(cutEdge - 1).toFixed(3)} * bright;`)
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, bright));')
    .replace('#include <aomap_fragment>', `#include <aomap_fragment>
      float open = ${cuts ? '1. - cutDepth * (.62 - .34 * texture2D(normalMap, vNormalMapUv, 4.5).a)' : '1.'};
      ${cuts ? 'open *= 1. - texture2D(route, vNormalMapUv).b * .8;' : ''}
      open *= 1. - bore * .86;
      reflectedLight.indirectSpecular *= open; reflectedLight.indirectDiffuse *= open; reflectedLight.directSpecular *= mix(1., open, .55); reflectedLight.directDiffuse *= mix(1., open, .55);`);
}
const work = <M extends MeshStandardMaterial>(material: M, name: string, finish: Finish): M => {
  material.userData['finish'] = finish;
  material.onBeforeCompile = (s) => { machined(s, finish, false); };
  material.customProgramCacheKey = () => `worked-${name}`;
  return material;
};

/** What the shader needs to run light along the cuts of one plate. */
export interface Light { route: { value: Texture }; ink: { value: Color }; dark: { value: number }; head: { value: number }; hot: { value: number }; rest: { value: number } }
export interface Cut { material: MeshStandardMaterial; light: Light }

export async function materials(phone: boolean) {
  seed = 7;
  const size = phone ? 256 : 512, rest = turns(), tBrushed = grain(size, .8, brushed);
  await rest();
  const tBlasted = grain(size, 1.3, blasted);
  await rest();
  const tSmudge = grain(256, .3, smudge);
  return {
    grains: { brushed: tBrushed, blasted: tBlasted },
    // Warm aluminium, blasted and then brushed once: the face everybody sees.
    enamel: work(new MeshPhysicalMaterial({ color: 0xdfd7ca, metalness: 1, roughness: .74, roughnessMap: tBrushed, bumpMap: tBrushed, bumpScale: .1, anisotropy: phone ? .3 : .55 }), 'face', { edge: .16, side: .34 }),
    copper: work(new MeshPhysicalMaterial({ color: 0xd98259, metalness: 1, roughness: .62, roughnessMap: tBrushed, bumpMap: tBrushed, bumpScale: .16, anisotropy: phone ? .4 : .7 }), 'copper', { edge: .14, side: .3, cutEdge: 1.2 }),
    steel: work(new MeshPhysicalMaterial({ color: 0x52647f, metalness: 1, roughness: .5, roughnessMap: tBrushed, bumpMap: tBrushed, bumpScale: .12, anisotropy: phone ? .3 : .5 }), 'steel', { edge: .12, side: .28, cutEdge: 2.2 }),
    graphite: work(new MeshStandardMaterial({ color: 0x5a5957, metalness: .9, roughness: .95, roughnessMap: tBlasted, bumpMap: tBlasted, bumpScale: .5 }), 'graphite', { edge: .3, side: .5, cutEdge: 1.5 }),
    polished: work(new MeshPhysicalMaterial({ color: 0xcfcac0, metalness: 1, roughness: .42, roughnessMap: tSmudge }), 'polished', { edge: .1, side: .2 }),
    // What the joints run on: darker than the rim, light enough to be seen holding it.
    bed: work(new MeshStandardMaterial({ color: 0x8b867d, metalness: 1, roughness: .7, roughnessMap: tBrushed }), 'bed', { edge: .26, side: .4, cutEdge: 1.4 }),
    // Round the display: dark satin, with an edge that catches the lamp.
    bezel: work(new MeshStandardMaterial({ color: 0x3a3a3b, metalness: 1, roughness: .55, roughnessMap: tBlasted }), 'bezel', { edge: .24, side: .4, cutEdge: 2.4 }),
    // The lining behind each plate. It takes no light, so the gap between two plates is a line of shadow and not a glow.
    gasket: new MeshStandardMaterial({ color: 0x0b0b0b, metalness: 0, roughness: 1, envMapIntensity: 0 }),
  };
}

export interface CutLook { corners?: Corners; grain?: CanvasTexture<HTMLCanvasElement>; depth: number; ink: number; dark: number; look?: Partial<Pick<MeshStandardMaterial, 'metalness' | 'roughness' | 'envMapIntensity'>> & { color?: number } }

/** The same metal with a drawing cut into its face. The light that runs in the cuts is part of the material. */
export async function cut(base: MeshStandardMaterial, plate: Plate, phone: boolean, { grain: g, depth, ink, dark, look = {}, corners = { lines: [], discs: [] } }: CutLook): Promise<Cut> {
  const { relief, route } = await engraving(plate, { size: phone ? 1024 : 1536, weight: phone ? 1.35 : 1, grain: g?.image ?? null, depth, corners });
  // Once it is on the graphics card the page need not keep its copy: 45 MB for the four plates.
  for (const t of [relief, route]) t.onUpdate = () => { Object.assign(t.image as object, { data: null }); t.onUpdate = null; };
  const material = base.clone(), finish = base.userData['finish'] as Finish;
  material.normalMap = relief; material.bumpMap = null; material.setValues(look);
  const light: Light = { route: { value: route }, ink: { value: new Color(ink) }, dark: { value: dark }, head: { value: -1 }, hot: { value: 0 }, rest: { value: 0 } };
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, light); machined(s, finish, true);
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', 'uniform sampler2D route; uniform vec3 ink; uniform float dark, head, hot, rest;\nvoid main() {')
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat cutDepth = texture2D(normalMap, vNormalMapUv).a; diffuseColor.rgb = mix(diffuseColor.rgb, ink, cutDepth * dark);')
      .replace('#include <emissivemap_fragment>', `
        vec4 way = texture2D(route, vNormalMapUv);
        float past = head - way.r, on = step(0., past) * smoothstep(0., .01, past), run = exp(-past * 26.) * hot, core = cutDepth * smoothstep(.45, .9, way.g);
        totalEmissiveRadiance += on * (run * (vec3(5., 3.4, 1.9) * core + vec3(.5, .17, .05) * way.g * way.g) + rest * vec3(1., .3, .08) * core);`);
  };
  return { material, light };
}

export interface Glass { material: MeshPhysicalMaterial; /** 1 asleep, 0 clear. */ sleep: { value: number }; /** How strongly it reflects: a screen that is being read does less. */ shine: { value: number }; /** The window of the studio in a pane that is off: without it a dark display seen from the front is a hole. */ sheen: { value: number } }
/**
 * Glass over the page. The canvas is transparent and lies above the product's HTML; where this material is drawn it writes its reflections
 * and an alpha of `sleep`, so the real page shows through and is still hidden by whatever stands in front of it in the scene.
 */
export function glass(): Glass {
  const sleep = { value: 1 }, shine = { value: 1 }, sheen = { value: 0 };
  const material = new MeshPhysicalMaterial({ color: 0x000000, metalness: 0, roughness: .16, specularIntensity: 1, envMapIntensity: 1.6 });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { sleep, shine, sheen });
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float sleep, shine, sheen;\nvoid main() {').replace('#include <opaque_fragment>', `
      float across = vViewPosition.x * .8 + vViewPosition.y * .45, pane = smoothstep(-.55, .1, across) * (1. - smoothstep(.55, .62, across)) + .5 * smoothstep(.74, .8, across) * (1. - smoothstep(.95, 1.02, across));
      gl_FragColor = vec4(totalSpecular * shine + vec3(.0062, .0066, .0074) * sleep + vec3(.03, .033, .038) * pane * sheen, sleep);`);
  };
  material.customProgramCacheKey = () => 'asleep';
  return { material, sleep, shine, sheen };
}
