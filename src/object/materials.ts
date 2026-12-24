import {
  BackSide, BoxGeometry, CanvasTexture, Color, DoubleSide, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, NoColorSpace,
  PlaneGeometry, PMREMGenerator, RepeatWrapping, Scene, type Texture, type WebGLRenderer,
} from 'three';
import { engraving, type Plate } from './engrave';

type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;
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
const brushed: Draw = (x, s) => {
  x.fillStyle = grey(140); x.fillRect(0, 0, s, s);
  for (let i = 0; i < 5200; i++) {
    x.fillStyle = grey(Math.floor(90 + rnd() * 120), .28);
    const w = 60 + rnd() * 380, px = rnd() * s, py = Math.floor(rnd() * s);
    x.fillRect(px, py, w, 1); if (px + w > s) x.fillRect(px - s, py, w, 1);
  }
};
const cast: Draw = (x, s) => {
  x.fillStyle = grey(138); x.fillRect(0, 0, s, s);
  for (let i = 0; i < 16000; i++) {
    const v = rnd() > .5 ? 215 : 40, r = .6 + rnd() * 2.6;
    x.fillStyle = grey(v, .17); x.beginPath(); x.arc(rnd() * s, rnd() * s, r * .8, 0, 7); x.fill();
  }
};
const smudge: Draw = (x, s) => {
  x.fillStyle = grey(125); x.fillRect(0, 0, s, s); x.filter = 'blur(14px)';
  for (let i = 0; i < 90; i++) { x.fillStyle = grey(Math.floor(95 + rnd() * 90), .35); x.fillRect(rnd() * s, rnd() * s, 20 + rnd() * 120, 8 + rnd() * 40); }
};

/** Softboxes and strips around the object, turned into a reflection map. The strips are what the edges pick up. */
export function studio(renderer: WebGLRenderer): Texture {
  const s = new Scene(), used: { dispose(): void }[] = [];
  const add = (geometry: BoxGeometry | PlaneGeometry, material: MeshBasicMaterial) => { const m = new Mesh(geometry, material); used.push(geometry, material); s.add(m); return m; };
  add(new BoxGeometry(24, 16, 24), new MeshBasicMaterial({ color: 0x0b0b0a, side: BackSide }));
  const panel = (w: number, h: number, at: [number, number, number], [r, g, b]: readonly [number, number, number], k: number) => {
    const m = new MeshBasicMaterial({ side: DoubleSide }); m.color.setRGB(r * k, g * k, b * k);
    const p = add(new PlaneGeometry(w, h), m); p.position.set(...at); p.lookAt(0, 0, 0);
  };
  const warm = [1, .93, .82] as const, cool = [.82, .91, 1] as const, ember = [1, .42, .18] as const;
  panel(7, 3.2, [-1.5, 7, 2], warm, 5);         // overhead softbox
  panel(.55, 9, [-7.5, 1, 3.4], warm, 34);      // tall key strip, camera left
  panel(4, 8.5, [-6.2, -.4, 5.6], warm, 2.3);   // wide soft glow beside it, for the flat faces
  panel(.35, 8, [-5.2, 1, 7.4], cool, 9);       // thin second strip, keeps bevels from going dead
  panel(.6, 7, [7.5, .5, -2.6], ember, 11);     // low copper kicker behind right
  panel(1.1, 5, [7.2, 2.4, 4.2], cool, 2.2);
  panel(5, 1.6, [-4, -3.2, 9], cool, .55);      // faint low front fill
  panel(10, 10, [0, -7.4, 0], warm, .05);
  const generator = new PMREMGenerator(renderer), { texture } = generator.fromScene(s, .012, .1, 60);
  generator.dispose(); used.forEach((x) => { x.dispose(); });
  return texture;
}

/** What the shader needs to run light along the cuts of one plate. */
export interface Light { route: { value: Texture }; ink: { value: Color }; dark: { value: number }; head: { value: number }; hot: { value: number }; rest: { value: number } }
export interface Cut { material: MeshStandardMaterial; light: Light }

export function materials(phone: boolean) {
  seed = 7;
  const size = phone ? 256 : 512, tBrushed = grain(size, .42, brushed), tCast = grain(size, 1.1, cast), tSmudge = grain(256, .3, smudge);
  return {
    grains: { brushed: tBrushed, cast: tCast },
    enamel: new MeshPhysicalMaterial({ color: 0xcdc6b4, roughness: .7, roughnessMap: tSmudge, clearcoat: .8, clearcoatRoughness: .22, clearcoatRoughnessMap: tSmudge, envMapIntensity: .4 }),
    copper: new MeshPhysicalMaterial({ color: 0xf29f78, metalness: 1, roughness: .56, roughnessMap: tBrushed, bumpMap: tBrushed, bumpScale: .5, anisotropy: phone ? 0 : .55 }),
    steel: new MeshPhysicalMaterial({ color: 0x2a4766, metalness: .5, roughness: .66, roughnessMap: tBrushed, bumpMap: tBrushed, bumpScale: .3, envMapIntensity: .55 }),
    graphite: new MeshStandardMaterial({ color: 0x6b6b69, metalness: .7, roughness: .85, roughnessMap: tCast, bumpMap: tCast, bumpScale: 1.1 }),
    zinc: new MeshStandardMaterial({ color: 0xa9a59b, metalness: 1, roughness: .55, roughnessMap: tBrushed }),
  };
}

export interface CutLook { grain?: CanvasTexture<HTMLCanvasElement>; depth: number; ink: number; dark: number; look?: Partial<Pick<MeshStandardMaterial, 'metalness' | 'roughness' | 'envMapIntensity'>> & { color?: number } }

/** The same metal with a drawing cut into its face. The light that runs in the cuts is part of the material. */
export function cut(base: MeshStandardMaterial, plate: Plate, phone: boolean, { grain: g, depth, ink, dark, look = {} }: CutLook): Cut {
  const { relief, route } = engraving(plate, { size: phone ? 1024 : 1536, weight: phone ? 1.35 : 1, grain: g?.image ?? null, depth });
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
