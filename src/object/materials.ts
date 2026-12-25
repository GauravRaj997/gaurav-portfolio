import {
  BackSide, BoxGeometry, CanvasTexture, Color, DoubleSide, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, NoColorSpace,
  PlaneGeometry, PMREMGenerator, RepeatWrapping, Scene, SRGBColorSpace, type Texture, type WebGLRenderer,
} from 'three';
import { engraving, type Plate, turns } from './engrave';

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

/**
 * The photographer's studio: softboxes with a fall-off towards their edges, turned into a reflection map. A hard-edged panel is what
 * makes metal look computed; a real softbox is brightest in the middle.
 */
export function studio(renderer: WebGLRenderer): Texture {
  const s = new Scene(), used: { dispose(): void }[] = [];
  const soft = painted(128, 128, (x) => {
    const px = x.createImageData(128, 128);
    for (let i = 0; i < 128 * 128; i++) {
      const u = Math.abs(i % 128 / 63.5 - 1), v = Math.abs(Math.floor(i / 128) / 63.5 - 1), edge = (t: number) => 1 - Math.min(1, Math.max(0, (t - .55) / .45)) ** 2;
      const k = 255 * edge(u) * edge(v) * (1 - .35 * (u * u + v * v) / 2);
      px.data.set([k, k, k, 255], i * 4);
    }
    x.putImageData(px, 0, 0);
  });
  soft.colorSpace = SRGBColorSpace; used.push(soft);
  const add = (geometry: BoxGeometry | PlaneGeometry, material: MeshBasicMaterial) => { const m = new Mesh(geometry, material); used.push(geometry, material); s.add(m); return m; };
  add(new BoxGeometry(26, 18, 26), new MeshBasicMaterial({ color: 0x0a0a0a, side: BackSide }));
  const box = (w: number, h: number, at: [number, number, number], [r, g, b]: readonly [number, number, number], k: number) => {
    const m = new MeshBasicMaterial({ map: soft, side: DoubleSide, transparent: true, depthWrite: false }); m.color.setRGB(r * k, g * k, b * k);
    const p = add(new PlaneGeometry(w, h), m); p.position.set(...at); p.lookAt(0, 0, 0);
  };
  const warm = [1, .945, .86] as const, day = [.9, .955, 1] as const, ember = [1, .46, .22] as const;
  box(9, 5, [-1, 8, 1.5], warm, 7);            // overhead bank
  box(1.5, 11, [-8.2, .6, 3], warm, 16);       // key strip, camera left: the long highlight on every left edge
  box(6, 9, [-6.6, 0, 7.4], warm, 1.7);        // big book light beside it, for the faces
  box(.7, 9, [-3.4, 1.4, 9.6], day, 5);        // narrow strip near the lens: a second, cooler line
  box(1.4, 9, [8.4, 1, -3], ember, 6);         // kicker behind right
  box(3, 7, [8.6, 2, 5.6], day, .6);           // window, camera right: weak, or a plate that faces it is a mirror full of it
  box(9, 2.4, [1, -5.6, 8], day, .5);          // low bounce card
  const generator = new PMREMGenerator(renderer), { texture } = generator.fromScene(s, .008, .1, 60);
  generator.dispose(); used.forEach((x) => { x.dispose(); });
  return texture;
}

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
    // Fired enamel: a warm, matt body under a thin clear coat. The coat carries the reflections, the body the colour.
    enamel: new MeshPhysicalMaterial({ color: 0xc9c1af, roughness: .6, clearcoat: 1, clearcoatRoughness: .2, clearcoatRoughnessMap: tSmudge, envMapIntensity: .62 }),
    copper: new MeshPhysicalMaterial({ color: 0xe89a76, metalness: 1, roughness: .4, roughnessMap: tBrushed, bumpMap: tBrushed, bumpScale: .14, anisotropy: phone ? .4 : .72 }),
    steel: new MeshPhysicalMaterial({ color: 0x3f5a78, metalness: .95, roughness: .42, roughnessMap: tBrushed, bumpMap: tBrushed, bumpScale: .12, anisotropy: phone ? .3 : .5, envMapIntensity: .95 }),
    graphite: new MeshStandardMaterial({ color: 0x5b5b5a, metalness: .85, roughness: .66, roughnessMap: tBlasted, bumpMap: tBlasted, bumpScale: .5, envMapIntensity: .6 }),
    polished: new MeshPhysicalMaterial({ color: 0xbdb9b0, metalness: 1, roughness: .3, roughnessMap: tSmudge }),
    // The lining behind each plate. It takes no light, so the gap between two plates is a line of shadow and not a glow.
    gasket: new MeshStandardMaterial({ color: 0x0b0b0b, metalness: 0, roughness: 1, envMapIntensity: 0 }),
  };
}

export interface CutLook { grain?: CanvasTexture<HTMLCanvasElement>; depth: number; ink: number; dark: number; look?: Partial<Pick<MeshStandardMaterial, 'metalness' | 'roughness' | 'envMapIntensity'>> & { color?: number } }

/** The same metal with a drawing cut into its face. The light that runs in the cuts is part of the material. */
export async function cut(base: MeshStandardMaterial, plate: Plate, phone: boolean, { grain: g, depth, ink, dark, look = {} }: CutLook): Promise<Cut> {
  const { relief, route } = await engraving(plate, { size: phone ? 1024 : 1536, weight: phone ? 1.35 : 1, grain: g?.image ?? null, depth });
  // Once it is on the graphics card the page need not keep its copy: 45 MB for the four plates.
  for (const t of [relief, route]) t.onUpdate = () => { Object.assign(t.image as object, { data: null }); t.onUpdate = null; };
  const material = base.clone();
  material.normalMap = relief; material.bumpMap = null; material.setValues(look);
  const light: Light = { route: { value: route }, ink: { value: new Color(ink) }, dark: { value: dark }, head: { value: -1 }, hot: { value: 0 }, rest: { value: 0 } };
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, light);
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

export interface Glass { material: MeshPhysicalMaterial; /** 1 asleep, 0 clear. */ sleep: { value: number }; /** How far the light has crossed, 0 to 1. */ wake: { value: number } }
/**
 * Glass over the page. The canvas is transparent and lies above the product's HTML; where this material is drawn it writes its reflections
 * and an alpha of `sleep`, so the real page shows through and is still hidden by whatever stands in front of it in the scene.
 * `wiped`: it only exists where the light has already passed, which is how enamel turns into screen.
 */
export function glass(wiped: boolean): Glass {
  const sleep = { value: 1 }, wake = { value: 0 };
  const material = new MeshPhysicalMaterial({ color: 0x000000, metalness: 0, roughness: wiped ? .34 : .16, specularIntensity: wiped ? .35 : 1, envMapIntensity: wiped ? .5 : 1.6 });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { sleep, wake });
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 onFace;\nvoid main() { onFace = position.xy;');
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', 'uniform float sleep, wake; varying vec2 onFace;\nvoid main() {')
      .replace('#include <opaque_fragment>', wiped ? `
        float ahead = wake * 4.5 - 2.1 - (onFace.x * .9 + onFace.y * -.42), passed = smoothstep(0., .1, ahead);
        if (ahead <= 0.) discard;
        vec3 edge = vec3(1., .5, .24) * 3.2 * exp(-ahead * 26.) + vec3(1., .82, .62) * .5 * exp(-ahead * 7.);
        gl_FragColor = vec4(totalSpecular + edge * (1. - smoothstep(.9, 1., wake)), (1. - passed) * .9);` : `
        gl_FragColor = vec4(totalSpecular, sleep);`);
  };
  // three.js tells programs apart by the text of the function above, which is the same for both kinds.
  material.customProgramCacheKey = () => (wiped ? 'awake' : 'asleep');
  return { material, sleep, wake };
}
