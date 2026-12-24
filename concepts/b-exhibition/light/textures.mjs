// node light/textures.mjs  -> light/ply.webp and light/concrete.webp. Grey tiles that are multiplied over the painted light.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const N = 512, dir = mkdtempSync(join(tmpdir(), 'tex-'));
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise = (x, y, px, py, s) => { // value noise that repeats after px, py cells
  const X = Math.floor(x), Y = Math.floor(y), f = (t) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), g = (i, j) => hash(((X + i) % px + px) % px, ((Y + j) % py + py) % py, s);
  return (g(0, 0) * (1 - u) + g(1, 0) * u) * (1 - v) + (g(0, 1) * (1 - u) + g(1, 1) * u) * v;
};
const make = (name, fn) => {
  const b = Buffer.alloc(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) b[y * N + x] = Math.max(0, Math.min(255, fn(x / N, y / N) * 255));
  const f = join(dir, name + '.pgm'); writeFileSync(f, Buffer.concat([Buffer.from(`P5\n${N} ${N}\n255\n`), b]));
  execFileSync('cwebp', ['-quiet', '-q', '60', '-m', '6', f, '-o', join(import.meta.dirname, name + '.webp')]);
};
make('ply', (x, y) => { // rotary-cut veneer: wide wandering bands plus short pores along the grain
  const w = noise(x * 2, y * 5, 2, 5, 1) * 2.2 + noise(x * 5, y * 11, 5, 11, 2) * .5, band = .5 + .5 * Math.sin((y * 9 + w) * Math.PI * 2);
  return .94 + .06 * band - .1 * Math.max(0, noise(x * 26, y * 256, 26, 256, 3) - .62) * 2 - .035 * noise(x * 8, y * 90, 8, 90, 4);
});
make('concrete', (x, y) => .93 + .07 * (noise(x * 4, y * 4, 4, 4, 5) * .5 + noise(x * 11, y * 11, 11, 11, 6) * .3 + noise(x * 40, y * 40, 40, 40, 7) * .2) * 1.1 - .05 * Math.max(0, noise(x * 170, y * 170, 170, 170, 8) - .8) * 5);
