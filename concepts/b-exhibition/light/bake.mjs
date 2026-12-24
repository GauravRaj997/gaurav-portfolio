// node light/bake.mjs [samples]  -> light/desktop.css and light/phone.css. Needs clang (macOS) and cwebp.
// Traces light through scene.js and stores one small image per surface. The page only stretches them over the walls.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { desktop, phone, heading, FLOOR } from '../scene.js';

const spp = process.argv[2] ?? '256';
const tmp = mkdtempSync(join(tmpdir(), 'bake-'));
const bin = join(tmp, 'bake');
execFileSync('clang', ['-O3', '-ffast-math', '-o', bin, join(import.meta.dirname, 'bake.c')]);
const lin = (hex) => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });

const BRIGHTNESS = { hall: 0.8, igri: 0.8, winter: 0.62, medread: 0.82, shop: 0.8, exit: 0.66 };
for (const [mode, scene, P, H] of [['desktop', desktop(), 1152, 900], ['phone', phone(), 585, 760]]) {
  const k = H / P;
  const vec = ([x, y, f]) => [x, y * k, -f];
  const line = (p, id = p.id) => {
    const col = p.emit ? [0, 0, 0] : lin(p.col), em = p.emit ? lin(p.tint ?? '#FFF6E8').map((c) => c * p.emit) : [0, 0, 0];
    const lu = Math.hypot(...vec(p.u)), lv = Math.hypot(...vec(p.v)), max = 112;
    const px = (l) => Math.max(8, Math.min(max, Math.round(l * 44)));
    const group = p.room === 'hall' && p.lamp !== undefined ? p.lamp : -1;
    return [id, ...vec(p.o), ...vec(p.u), ...vec(p.v), ...col, ...em, ...lin(p.paint ?? '#000000'), p.door?.a ?? 0, p.door?.b ?? 0, p.door?.t ?? 0, p.paint ? 1 : 0,
      p.bakeMe ? 1 : 0, px(lu), px(lv), group].join(' ');
  };
  // Boards and screens: they shade the wall behind them, and screens give off a little light.
  const occ = scene.occ.map((o, i) => ({ id: `occ${i}`, ...o }));
  for (const [id, b] of Object.entries(scene.boards)) {
    if (id === 'desk' || b.bare) continue;
    const s = scene.stops.find((x) => x.id === b.at), { look, right } = heading(s.yaw);
    const h = b.shade?.[1] ?? b.hgt ?? (b.img ? b.w / k * b.img[1] / b.img[0] : 0.6);
    const y0 = b.shade ? b.shade[0] : b.bottom !== undefined ? b.bottom - h : b.y - h / 2;
    const at = (dx) => [s.x + look[0] * b.d + right[0] * dx, s.f + look[1] * b.d + right[1] * dx];
    const [ax, af] = at(b.dx - b.w / 2);
    const quad = { o: [ax, y0, af], u: [right[0] * b.w, 0, right[1] * b.w], v: [0, h, 0] };
    occ.push({ id: `b-${id}`, ...quad, col: '#E8E8EA' });
    if (b.glow) occ.push({ id: `g-${id}`, ...quad, o: [ax - look[0] * 0.004, y0, af - look[1] * 0.004], col: '#000000', emit: 0.5, tint: b.glow });
  }
  const rooms = scene.rooms;
  const css = [];
  const bake = (room, state, exposure = BRIGHTNESS[room]) => {
    const i = rooms.indexOf(room);
    const near = scene.planes.filter((p) => Math.abs(rooms.indexOf(roomOf(p)) - i) <= 1);
    const jobs = near.map((p) => ({ ...p, bakeMe: !p.emit && roomOf(p) === room && (!state || p.room === 'hall') }));
    const out = mkdtempSync(join(tmp, 'o-'));
    const used = execFileSync(bin, [out, spp, String(state), String(exposure)], { encoding: 'utf8', input: [...jobs, ...occ].map((p) => line(p)).join('\n') + '\n' });
    for (const f of readdirSync(out)) {
      const webp = join(out, f + '.webp');
      execFileSync('cwebp', ['-quiet', '-q', '86', '-m', '6', '-sharp_yuv', join(out, f), '-o', webp]);
      css.push(`--l-${f.replace('.ppm', '')}${state ? `-s${state - 1}` : ''}:url(data:image/webp;base64,${readFileSync(webp, 'base64')});`);
    }
    return Number(used);
  };
  const roomOf = (p) => (/^j\d/.test(p.room) ? rooms[rooms.indexOf(p.room) - 1] : p.room);
  for (const room of rooms.filter((r) => !/^j\d/.test(r))) {
    const used = bake(room, 0);
    console.log(mode, room, used);
    if (room === 'hall') for (let s = 1; s <= 5; s++) bake('hall', s, -used); // the same hall with s-1 lamps lit
  }
  writeFileSync(join(import.meta.dirname, `${mode}.css`), `:root{\n${css.sort().join('\n')}\n}\n`);
}
