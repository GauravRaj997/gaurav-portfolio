// The monogram: a square-shouldered G (its tongue is cut on the diagonal, the leg of an R), machined from
// four plates and four bolts. Built into object.min.js; see the last line of this file.
import {
  ACESFilmicToneMapping, AdditiveBlending, BackSide, BoxGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide, ExtrudeGeometry, Group,
  Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, NoColorSpace, Path, PCFShadowMap, PerspectiveCamera,
  PlaneGeometry, PMREMGenerator, PointLight, RepeatWrapping, Scene, Shape, SphereGeometry, SpotLight, Sprite, SpriteMaterial, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { PLATES, PORT, ROWS, at, engraving } from './engrave.js';

// Counter-clockwise outline, 2.4 wide by 2.6 high. engrave.js draws inside it. main.js and index.html draw the flat mark from the same numbers.
const G = [
  [1.2, .62], [1.2, .96], [.86, 1.3], [-.86, 1.3], [-1.2, .96], [-1.2, -.96], [-.86, -1.3], [.86, -1.3], [1.2, -.96], [1.2, .2],
  [-.02, .2], [-.02, -.16], [.54, -.72], [-.44, -.72], [-.6, -.56], [-.6, .56], [-.44, .72], [.5, .72], [.6, .62],
];
const BOLTS = [[-.83, .943], [-.817, -.938], [.838, -.947], [.846, .941]];

/** Moves every edge inwards by d and intersects the neighbours. */
function inset(points, d) {
  return points.map((p, i) => {
    const a = points[(i + points.length - 1) % points.length], b = points[(i + 1) % points.length];
    const u = norm(p[0] - a[0], p[1] - a[1]), v = norm(b[0] - p[0], b[1] - p[1]);
    const k = d / (1 + u[0] * v[0] + u[1] * v[1]); // mitre
    return [p[0] + k * (-u[1] - v[1]), p[1] + k * (u[0] + v[0])];
  });
}
const norm = (x, y) => { const l = Math.hypot(x, y); return [x / l, y / l]; };
const shapeOf = (pts, holes = []) => { const s = new Shape(pts.map((p) => new Vector2(...p))); s.holes = holes; return s; };
const pathOf = (pts) => new Path([...pts].reverse().map((p) => new Vector2(...p)));
const hole = (x, y, r, n = 28) => new Path(Array.from({ length: n }, (_, i) => new Vector2(x + r * Math.cos(-i / n * 6.2832), y + r * Math.sin(-i / n * 6.2832))));
/** Slab with rounded machined edges; total thickness is t, outline stays where it was drawn. */
function slab(shape, t, bevel, segments) {
  const g = new ExtrudeGeometry(shape, { depth: t - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: segments, curveSegments: 10 });
  g.translate(0, 0, bevel);
  const out = toCreasedNormals(g, .42);
  // Large faces must stay optically flat: smoothing them into the bevel smears the reflections.
  const n = out.attributes.normal, cap = g.groups[0];
  for (let i = cap.start; i < cap.start + cap.count; i++) n.setXYZ(i, 0, 0, Math.sign(n.getZ(i)));
  out.groups = g.groups; // 0 the flat faces, 1 everything round the edge
  return out;
}

function noise(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d', { willReadFrequently: true }); // engrave.js reads the grain back
  draw(x, size);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = NoColorSpace;
  t.anisotropy = 8;
  return t;
}
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const brushed = (x, s) => {
  x.fillStyle = '#8c8c8c'; x.fillRect(0, 0, s, s);
  for (let i = 0; i < 5200; i++) {
    const v = 90 + rnd() * 120 | 0;
    x.fillStyle = `rgba(${v},${v},${v},.28)`;
    const w = 60 + rnd() * 380, px = rnd() * s, py = rnd() * s | 0;
    x.fillRect(px, py, w, 1); if (px + w > s) x.fillRect(px - s, py, w, 1);
  }
};
const cast = (x, s) => {
  x.fillStyle = '#8a8a8a'; x.fillRect(0, 0, s, s);
  for (let i = 0; i < 16000; i++) {
    const v = rnd() > .5 ? 215 : 40, r = .6 + rnd() * 2.6;
    x.fillStyle = `rgba(${v},${v},${v},.17)`;
    x.beginPath(); x.arc(rnd() * s, rnd() * s, r * .8, 0, 7); x.fill();
  }
};
const smudge = (x, s) => {
  x.fillStyle = '#7d7d7d'; x.fillRect(0, 0, s, s); x.filter = 'blur(14px)';
  for (let i = 0; i < 90; i++) {
    const v = 95 + rnd() * 90 | 0;
    x.fillStyle = `rgba(${v},${v},${v},.35)`;
    x.fillRect(rnd() * s, rnd() * s, 20 + rnd() * 120, 8 + rnd() * 40);
  }
};

/** Softboxes and strips around the object, turned into a reflection map. The strips are what the edges pick up. */
function studio(renderer) {
  const s = new Scene();
  const room = new Mesh(new BoxGeometry(24, 16, 24), new MeshBasicMaterial({ color: 0x0b0b0a, side: BackSide }));
  s.add(room);
  const panel = (w, h, x, y, z, rgb, k) => {
    const m = new MeshBasicMaterial({ side: DoubleSide });
    m.color.setRGB(rgb[0] * k, rgb[1] * k, rgb[2] * k);
    const p = new Mesh(new PlaneGeometry(w, h), m);
    p.position.set(x, y, z); p.lookAt(0, 0, 0); s.add(p);
  };
  const warm = [1, .93, .82], cool = [.82, .91, 1], ember = [1, .42, .18];
  panel(7, 3.2, -1.5, 7, 2, warm, 5);        // overhead softbox
  panel(.55, 9, -7.5, 1, 3.4, warm, 34);     // tall key strip, camera left
  panel(4, 8.5, -6.2, -.4, 5.6, warm, 2.3);      // wide soft glow beside it, for the flat faces
  panel(.35, 8, -5.2, 1, 7.4, cool, 9);      // thin second strip, keeps bevels from going dead
  panel(.6, 7, 7.5, .5, -2.6, ember, 11);    // low copper kicker behind right
  panel(1.1, 5, 7.2, 2.4, 4.2, cool, 2.2);
  panel(5, 1.6, -4, -3.2, 9, cool, .55);     // faint low front fill
  panel(10, 10, 0, -7.4, 0, warm, .05);
  const pm = new PMREMGenerator(renderer);
  const rt = pm.fromScene(s, .012, .1, 60);
  pm.dispose();
  s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return rt.texture;
}

export function createObject(canvas, { phone = false } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  scene.environment = studio(renderer);
  const camera = new PerspectiveCamera(20, 1, .1, 60);

  const seg = phone ? 2 : 4;
  const tex = phone ? 256 : 512;
  const tBrushed = noise(tex, brushed), tCast = noise(tex, cast), tSmudge = noise(256, smudge);
  tBrushed.repeat.set(.42, .42); tCast.repeat.set(1.1, 1.1); tSmudge.repeat.set(.3, .3);

  const enamel = new MeshPhysicalMaterial({ color: 0xcdc6b4, roughness: .7, roughnessMap: tSmudge, clearcoat: .8, clearcoatRoughness: .22, clearcoatRoughnessMap: tSmudge, envMapIntensity: .4 });
  const copper = new MeshPhysicalMaterial({ color: 0xf29f78, metalness: 1, roughness: .56, roughnessMap: tBrushed, bumpMap: tBrushed, bumpScale: .5, anisotropy: phone ? 0 : .55 });
  const steel = new MeshPhysicalMaterial({ color: 0x2a4766, metalness: .5, roughness: .66, roughnessMap: tBrushed, bumpMap: tBrushed, bumpScale: .3, envMapIntensity: .55 });
  const graphite = new MeshStandardMaterial({ color: 0x6b6b69, metalness: .7, roughness: .85, roughnessMap: tCast, bumpMap: tCast, bumpScale: 1.1 });
  const zinc = new MeshStandardMaterial({ color: 0xa9a59b, metalness: 1, roughness: .55, roughnessMap: tBrushed });

  const drill = (r) => BOLTS.map(([x, y]) => hole(x, y, r));
  const root = new Group(); scene.add(root);
  const parts = []; // front to back: Interface, Logic, Data, Delivery, bolts
  const part = (z) => { const g = new Group(); g.userData.z = z; root.add(g); parts.push(g); return g; };
  const add = (g, geo, mat, z) => { const m = new Mesh(geo, mat); m.position.z = z; m.castShadow = m.receiveShadow = true; g.add(m); return m; };

  /** The same metal with a drawing cut into its face. The light that runs in the cuts is part of the material. */
  const cut = (mat, i, { grain, depth, ink, dark, ...look }) => {
    const { relief, route } = engraving(PLATES[i], { size: phone ? 1024 : 1536, weight: phone ? 1.35 : 1, grain: grain?.image, depth });
    const m = mat.clone();
    m.normalMap = relief; m.bumpMap = null; m.setValues(look);
    const u = m.userData.light = { route: { value: route }, ink: { value: new Color(ink) }, dark: { value: dark }, head: { value: -1 }, hot: { value: 0 }, rest: { value: 0 } };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.fragmentShader = s.fragmentShader
        .replace('void main() {', 'uniform sampler2D route; uniform vec3 ink; uniform float dark, head, hot, rest;\nvoid main() {')
        .replace('#include <map_fragment>', '#include <map_fragment>\nfloat cutDepth = texture2D(normalMap, vNormalMapUv).a; diffuseColor.rgb = mix(diffuseColor.rgb, ink, cutDepth * dark);')
        .replace('#include <emissivemap_fragment>', `
          vec4 way = texture2D(route, vNormalMapUv);
          float past = head - way.r, on = step(0., past) * smoothstep(0., .01, past), run = exp(-past * 26.) * hot, core = cutDepth * smoothstep(.45, .9, way.g);
          totalEmissiveRadiance += on * (run * (vec3(5., 3.4, 1.9) * core + vec3(.5, .17, .05) * way.g * way.g) + rest * vec3(1., .3, .08) * core);`);
    };
    return m;
  };
  const cuts = [
    cut(enamel, 0, { depth: 5, ink: 0x241a12, dark: .9 }), cut(copper, 1, { grain: tBrushed, depth: 9, ink: 0x1c0803, dark: .92, color: 0xe08a62, metalness: .74, roughness: .66, envMapIntensity: 1.25 }),
    cut(steel, 2, { grain: tBrushed, depth: 8, ink: 0xb9cbdb, dark: .72 }), cut(graphite, 3, { grain: tCast, depth: 9, ink: 0x080808, dark: .75 })];

  // Interface: thin enamelled face, counterbored for the bolt heads, framed by one line. The table's four bars are inlaid.
  const face = part(.965);
  add(face, slab(shapeOf(inset(G, .03), [pathOf(inset(G, .062))]), .1, .012, seg), enamel, 0);
  add(face, slab(shapeOf(inset(G, .07), BOLTS.map(([x, y]) => hole(x, y, .098))), .1, .009, seg), [cuts[0], enamel], 0);
  add(face, slab(shapeOf(inset(G, .06), drill(.055)), .05, .008, 1), enamel, 0);
  const bar = slab(shapeOf([[0, -.04], [.3, -.04], [.3, .04], [0, .04]]), .03, .008, 2);
  const bars = [0, 1, 2, 3].map((i) => add(face, bar, i === 2 ? copper : zinc, .085)); // the copper one is the team whose result is saved

  // Logic: thick, finned at the side.
  const logic = part(.5);
  add(logic, slab(shapeOf(G, drill(.055)), .115, .016, seg), copper, 0);
  add(logic, slab(shapeOf(inset(G, .06), drill(.055)), .36, .01, 1), copper, 0);
  add(logic, slab(shapeOf(G, drill(.055)), .115, .016, seg), copper, .15);
  add(logic, slab(shapeOf(G, drill(.055)), .15, .016, seg), [cuts[1], copper], .3);

  // Data: blued steel.
  const data = part(.32);
  add(data, slab(shapeOf(inset(G, .015), drill(.055)), .165, .014, phone ? 1 : 2), [cuts[2], steel], 0);

  // Delivery: cast base with a raised rim and threaded bosses.
  const base = part(0);
  add(base, slab(shapeOf(inset(G, -.075)), .2, .03, seg), [cuts[3], graphite], 0);
  add(base, slab(shapeOf(inset(G, -.05), [pathOf(inset(G, .07))]), .31, .02, seg), graphite, 0);
  for (const [x, y] of BOLTS) add(base, slab(shapeOf(Array.from({ length: 24 }, (_, i) => [x + .15 * Math.cos(i / 24 * 6.2832), y + .15 * Math.sin(i / 24 * 6.2832)]), [hole(x, y, .05)]), .31, .012, 1), graphite, 0);

  // Socket-head bolts, seated flush in the face.
  const bolts = part(1.05);
  const head = slab(shapeOf(Array.from({ length: 32 }, (_, i) => [.082 * Math.cos(i / 32 * 6.2832), .082 * Math.sin(i / 32 * 6.2832)]), [hole(0, 0, .042, 6)]), .09, .012, 2);
  const shank = new CylinderGeometry(.036, .036, .95, 16).rotateX(Math.PI / 2);
  for (const [x, y] of BOLTS) { add(bolts, head, zinc, -.075).position.set(x, y, -.075); add(bolts, shank, zinc, 0).position.set(x, y, -.52); }

  // Bench: a dark worktop that catches the key light and fades out before the frame does.
  const fade = (draw, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); return new CanvasTexture(c); };
  const radial = fade((x) => { const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#a5a5a5'); g.addColorStop(.7, '#2b2b2b'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }, 256, 256);
  const FLOOR = -1.378;
  const bench = new Mesh(new PlaneGeometry(13, 9), new MeshStandardMaterial({ color: 0x34332f, roughness: .58, metalness: .1, alphaMap: radial, transparent: true, depthWrite: false, envMapIntensity: .12 }));
  bench.rotation.x = -Math.PI / 2; bench.position.y = FLOOR; bench.receiveShadow = true; bench.renderOrder = -2;
  root.add(bench);
  const contact = fade((x) => { x.filter = 'blur(13px)'; x.fillStyle = '#000'; x.fillRect(36, 44, 184, 40); }, 256, 128);
  const touch = [];
  parts.forEach((p, i) => {
    if (i === 4) return;
    const m = new Mesh(new PlaneGeometry(3.3, [.62, 1.2, .75, 1.05][i]), new MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false, opacity: .85 }));
    m.rotation.x = -Math.PI / 2; m.position.set(0, FLOOR + .004, [.05, .22, .08, .15][i]); m.renderOrder = -1; p.add(m); touch.push(m);
  });

  const key = new SpotLight(0xfff1dc, 0, 0, .34, 1, 1.6);
  key.castShadow = true; key.shadow.mapSize.setScalar(phone ? 1024 : 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .022; key.shadow.radius = 5;
  key.shadow.camera.near = 3; key.shadow.camera.far = 16;
  scene.add(key, key.target);
  const rim = new DirectionalLight(0xff8a50, .9); rim.position.set(5, 1.6, -4.5); scene.add(rim);
  const fill = new DirectionalLight(0xcfe0ff, .1); fill.position.set(4, 1, 6); scene.add(fill);

  // The light itself: a hot bead with a glow round it, and a lamp that warms the metal it passes.
  const glow = fade((x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#ffd9b0'); g.addColorStop(.16, '#ff8a4699'); g.addColorStop(.5, '#e6501c22'); g.addColorStop(1, '#e6501c00'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }, 128, 128);
  const bead = new Group(), lamp = new PointLight(0xff9a5c, 0, 1.5, 2);
  bead.add(new Mesh(new SphereGeometry(.026, 12, 8), new MeshBasicMaterial({ color: new Color(6, 3.4, 1.8) })), new Sprite(new SpriteMaterial({ map: glow, blending: AdditiveBlending, depthWrite: false, transparent: true })), lamp);
  const tail = new Mesh(new CylinderGeometry(.009, .009, 1, 8, 1).rotateX(Math.PI / 2), new MeshBasicMaterial({ color: new Color(3, 1.1, .4), blending: AdditiveBlending, transparent: true, depthWrite: false }));
  bead.children[1].scale.setScalar(.42); root.add(bead, tail);
  const FACE = [.1, .45, .165, .2]; // height of each plate's drawn face above the plate's own zero
  // One trip: along a plate, across the gap, and so on; home from the last plate through the hole they all share.
  const TRIP = [[0, 0], [PORT.save, 0, 1], [1, 0], [PORT.checked, 1, 2], [2, 0], [PORT.saved, 2, 3], [3, 0], [PORT.back, 3, 0], [0, 1]];

  const state = { trip: -1, rest: 0, rank: 0, explode: 0, az: -.42, el: .1, span: 4.2, x: .5, y: .5, light: 0, gain: 1, lay: 0, lift: [0, 0, 0, 0], bench: 1, key: 1, paint: 1 };
  const v = new Vector3();
  let W = 1, H = 1;

  function apply() {
    const s = state;
    parts.forEach((p, i) => {
      const step = [1.5, .5, -.5, -1.5, 2.55][i];
      p.position.z = p.userData.z - .53 + s.explode * step * 1.12;
      p.position.y = i < 4 ? s.lift[i] : 0;
    });
    const level = (i) => parts[i].position.z + FACE[i], i = Math.min(TRIP.length - 1, Math.floor(s.trip)), t = s.trip - i, leg = TRIP[i];
    cuts.forEach((m) => { m.userData.light.head.value = -1; m.userData.light.hot.value = 0; m.userData.light.rest.value = s.rest; });
    bead.visible = tail.visible = false; lamp.intensity = 0;
    if (leg) {
      for (let n = 0; n <= i; n++) if (TRIP[n].length === 2) { // plates already crossed keep a faint ember
        const [p, way] = TRIP[n], ways = PLATES[p].light.length;
        cuts[p].userData.light.head.value = .047 + .933 * (way + .94 * (n < i ? 1 : t)) / ways;
        cuts[p].userData.light.hot.value = n < i ? Math.max(0, 1 - (s.trip - n - 1) * 2.5) : 1;
      }
      let x, y, z;
      if (leg.length === 2) { const p = leg[0]; [x, y] = at(PLATES[p].light[leg[1]], t); y += parts[p].position.y; z = level(p) + .012; }
      else {
        const [hole, a, b] = leg, e = t * t * (3 - 2 * t), za = level(a), zb = level(b); [x, y] = hole;
        y += parts[a].position.y * (1 - e) + parts[b].position.y * e; z = za + (zb - za) * e;
        const from = za + (zb - za) * Math.max(0, e - .45);
        tail.visible = Math.abs(z - from) > .01; tail.position.set(x, y, (z + from) / 2); tail.scale.z = Math.max(.01, Math.abs(z - from));
      }
      // Waiting at a hole, it breathes; on the move it is steady.
      bead.children[1].scale.setScalar(.42 * (1 + (t > .99 ? .3 * Math.sin(performance.now() / 260) : 0)));
      bead.visible = true; bead.position.set(x, y, z); lamp.position.z = .16; lamp.intensity = phone ? 1.1 : 1.5;
    }
    // The table: the copper bar gains points and goes from third to first; the two above it move down one.
    [[0, 1, .3], [1, 2, .25], [2, 0, .17], [3, 3, .13]].forEach(([was, now, size], n) => {
      const k = Math.min(1, Math.max(0, s.rank)), b = bars[n];
      b.position.set(-1.04, ROWS[was] + (ROWS[now] - ROWS[was]) * k, .085 + Math.sin(k * Math.PI) * (n === 2 ? .11 : 0));
      b.scale.x = (size + (n === 2 ? .15 * k : 0)) / .3;
    });
    touch.forEach((m, i) => { m.position.y = FLOOR + .004 - s.lift[i]; m.material.opacity = .85 * s.bench * (1 - Math.min(1, s.lift[i] * 2.5)); });
    bench.material.opacity = s.bench; bench.visible = s.bench > .01;
    root.rotation.x = -Math.PI / 2 * s.lay;
    const dist = s.span / (2 * Math.tan(camera.fov * Math.PI / 360));
    camera.position.set(Math.sin(s.az) * Math.cos(s.el) * dist, Math.sin(s.el) * dist, Math.cos(s.az) * Math.cos(s.el) * dist);
    camera.lookAt(0, 0, 0);
    camera.setViewOffset(W, H, (.5 - s.x) * W, (.5 - s.y) * H, W, H);
    // light: -1 the strip is behind camera left, 0 resting, 1 it has crossed to the right.
    scene.environmentRotation.set(0, -s.light * 1.15, 0);
    enamel.color.setHex(0xcdc6b4).multiplyScalar(s.paint);
    scene.environmentIntensity = .95 * s.gain;
    const a = -.62 + s.light * .8;
    key.position.set(Math.sin(a) * 8, 5.4, Math.cos(a) * 7);
    key.target.position.set(-.6 + s.light * .5, .95, .2);
    key.angle = .185 + s.explode * .22;
    key.intensity = 215 * s.gain * s.key;
    rim.intensity = .22 * s.gain;
    camera.updateMatrixWorld(); root.updateMatrixWorld();
  }

  return {
    state, renderer,
    resize(w, h, dpr) { W = w; H = h; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); },
    render() { apply(); renderer.render(scene, camera); },
    /** Screen position of a point on plate i, in canvas pixels. */
    project(i, x, y, z = .05) { v.set(x, y, z).applyMatrix4(parts[i].matrixWorld).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; },
    compile: () => renderer.compileAsync(scene, camera),
  };
}
// Rebuild after editing: ESBUILD=path/to/esbuild ./build.sh
