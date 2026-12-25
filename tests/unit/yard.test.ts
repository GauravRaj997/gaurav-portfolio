import { describe, expect, it } from 'vitest';
import { busy, carry, PIECES, placed, PLACE, send, settle, step, TRAY, WALL, world, type World, zoneAt, ZONES } from '~/motion/yard';

/** Everything can stand everywhere: the rules have an answer to all of it. */
const PLACES = PIECES.flatMap((p) => ZONES.map((z) => [p, z] as const));
/** The one rule of the yard, checked on every frame. */
const sound = (w: World) => { for (const p of PIECES) { const b = w.pieces[p], g = b.x < -.9 ? 'walkway' : b.x < .95 ? 'lane' : 'service'; if (b.y < .2 && b.z > WALL[0] - .1 && b.z < WALL[1] + .1) expect(w.gates[g], `${p} in a gate`).toBeGreaterThan(.95); expect(Number.isFinite(b.x + b.y + b.z + b.turn)).toBe(true); } };

describe('the yard', () => {
  it('puts what was asked for before the camera and the rest back in the tray', () => {
    for (const [piece, zone] of PLACES) {
      const w = world(); send(w, piece, zone, false); settle(w);
      expect(busy(w)).toBe(false); expect(placed(w, piece, zone)).toBe(true); expect([w.pieces[piece].x, w.pieces[piece].z]).toEqual([PLACE[zone][0], PLACE[zone][1]]); expect(w.gates).toEqual({ walkway: 0, lane: 0, service: 0 });
      for (const p of PIECES) if (p !== piece) expect([w.pieces[p].x, w.pieces[p].z]).toEqual([TRAY[p][0], TRAY[p][1]]);
    }
  });
  it('lets an allowed one through, and takes it back before the gate shuts', () => {
    const w = world(); send(w, 'truck', 'lane', true);
    for (let i = 0; i < 400; i++) { step(w, 1 / 60); sound(w); }
    expect(w.pieces.truck.z).toBeLessThan(WALL[0]); expect(w.gates.lane).toBe(1);
    send(w, 'truck', 'lane', false); for (let i = 0; i < 400; i++) { step(w, 1 / 60); sound(w); }
    expect(w.pieces.truck.z).toBe(PLACE.lane[1]); expect(w.gates.lane).toBe(0);
  });
  it('never drives anything through a shut gate, however wildly it is used', () => {
    let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, w = world();
    for (let i = 0; i < 9000; i++) {
      if (rnd() < .04) { const [piece, zone] = PLACES[Math.floor(rnd() * PLACES.length)] ?? ['dog', 'lane'] as const; send(w, piece, zone, rnd() < .6); }
      if (rnd() < .05) carry(w, PIECES[Math.floor(rnd() * 5)] ?? 'dog', rnd() * 8 - 4, rnd() * 6 - 3);
      step(w, 1 / 60 + rnd() * .03); sound(w);
    }
    send(w, 'dog', 'lane', false); settle(w); expect(busy(w)).toBe(false);
  });
  it('knows which place a hand is over', () => { for (const z of ZONES) expect(zoneAt(...PLACE[z])).toBe(z); for (const p of PIECES) expect(zoneAt(TRAY[p][0], TRAY[p][1])).toBeNull(); });
});
