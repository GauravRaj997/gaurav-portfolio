// The hand and the eye of GateGard's model: what a pointer does to the pieces, how the view follows, and when the rules may answer.
// src/motion/yard.ts says how things move, src/object/yard.ts draws them, gate.ts owns the choice and the words.
import { gsap } from 'gsap';
import type { Outcome } from '~/mechanisms/gategard';
import type { Verdict, Yard } from '~/object/yard';
import { clamp, lerp } from '../dom';
import type { Mode } from '../mode';
import { drive } from '../reveal';
import { EASE } from '../tokens';
import { busy, carry, type Piece, placed, send, settle, step, VIEW, world, type Zone, zoneAt } from '../yard';

const LIGHT: Record<Outcome, Verdict> = { ALLOWED: 'open', DENIED: 'shut', MONITOR: 'watch', UNKNOWN: 'dim', LOW_CONFIDENCE: 'dim' };
/** A hand shakes: a press that moves less than this many pixels is a press. */
const SHAKE = 5;

export interface YardParts<A extends { outcome: Outcome }> {
  yard: Yard; canvas: HTMLCanvasElement; tool: HTMLElement; /** The frame round what the camera sees. */ tag: HTMLElement; camera: HTMLElement;
  mode: Mode; signal: AbortSignal;
  seen: { readonly piece: Piece; readonly zone: Zone }; home: Record<Piece, Zone>;
  answer: () => A; tell: (a: A) => void; name: () => void; choose: (piece: Piece, zone: Zone) => void;
}

/** Runs the model. Returns what to call when the choice (`moved`) or only the certainty has changed. */
export function runYard<A extends { outcome: Outcome }>({ yard, canvas, tool, tag, camera, mode, signal, seen, home, answer, tell, name, choose }: YardParts<A>): (moved: boolean) => void {
  const w = world(), { state } = yard, view = VIEW[mode.tall ? 'tall' : 'wide'];
  /** Where the view is on its way: `enter` is 0 as the section comes up and 1 once it is reached. */
  const eye = { az: view.az, x: 0, z: 0, enter: mode.still ? 1 : 0 };
  let last: A | null = null, visible = true, dirty = true, hover: Piece | null = null;
  let hand: { piece: Piece; x: number; y: number; moved: boolean } | null = null, turn: { from: number; az: number } | null = null;

  /** The answer waits until there is something to answer: first the piece stands there, then the camera has it, then the rules. */
  const judge = () => {
    last = answer(); tell(last); tool.classList.remove('waiting');
    state.zone = seen.zone; state.verdict = LIGHT[last.outcome];
    send(w, seen.piece, seen.zone, last.outcome === 'ALLOWED'); if (mode.still) settle(w);
    dirty = true;
  };
  /** Everything at its end, for when nobody can watch it get there. */
  const finish = () => { settle(w); judge(); settle(w); };
  const resize = () => {
    const { clientWidth: cw, clientHeight: ch } = canvas; if (!cw || !ch) return;
    yard.resize(cw, ch, Math.min(Math.max(devicePixelRatio, 1.5), mode.tall ? 1.75 : 2)); dirty = true;
  };

  const frame = (_t: number, delta: number) => {
    if (!visible) return;
    const dt = Math.min(delta / 1000, .05), moving = busy(w), k = mode.still ? 1 : 1 - Math.exp(-dt * 5);
    if (moving && !mode.still) step(w, dt);
    if (!last && !hand && placed(w, seen.piece, seen.zone)) judge();
    const [tx, tz] = view.at(seen.zone), { x: px, z: pz } = w.pieces[seen.piece], [lx, lz] = state.look;
    const glow = last ? 1 : .35, lift = hover && !hand ? 1 : 0, az = eye.az - (1 - eye.enter) * .5;
    const drift = Math.abs(tx - eye.x) + Math.abs(tz - eye.z) + Math.abs(px - lx) + Math.abs(pz - lz) + Math.abs(glow - state.glow) + Math.abs(lift - state.lift) + Math.abs(az - state.az);
    if (!moving && !dirty && drift < .004) return; // nothing moves: nothing is drawn
    dirty = false;
    eye.x = lerp(eye.x, tx, k); eye.z = lerp(eye.z, tz, k); state.at = [eye.x, eye.z];
    state.look = [lerp(lx, px, k), lerp(lz, pz, k)];
    state.glow = lerp(state.glow, glow, k); state.lift = lerp(state.lift, lift, Math.min(1, k * 1.6)); if (hover) state.held = hover;
    state.az = lerp(state.az, az, mode.still ? 1 : Math.min(1, k * 2)); state.el = view.el - (1 - eye.enter) * .2; state.gain = .16 + eye.enter * .84;
    yard.render(w);
    const [left, top, width, height] = yard.frame(seen.piece);
    tag.classList.toggle('under', pz < -.2);
    for (const [key, v] of Object.entries({ left: left - 6, top: top - 6, width: width + 12, height: height + 12 })) tag.style.setProperty(key, `${v.toFixed(1)}px`);
  };

  // A mouse can take a piece and put it down, or turn the yard a little. A finger taps: on a piece, or on a place.
  const at = (e: PointerEvent) => { const box = canvas.getBoundingClientRect(); return [e.clientX - box.left, e.clientY - box.top, box.width] as const; };
  const on = (type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel' | 'pointerleave', does: (e: PointerEvent) => void) => { canvas.addEventListener(type, does, { signal }); };
  const drop = () => {
    if (!hand) return;
    const { piece, moved } = hand, { x, z } = w.pieces[piece], zone = zoneAt(x, z);
    hand = null; canvas.classList.remove('hand');
    if (moved && zone && (piece !== seen.piece || zone !== seen.zone)) choose(piece, zone);
    else { send(w, seen.piece, seen.zone, last?.outcome === 'ALLOWED'); if (mode.still) settle(w); dirty = true; }
    tool.classList.toggle('waiting', !last);
  };
  on('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button) return;
    const [x, y] = at(e), piece = yard.pick(x, y);
    canvas.setPointerCapture(e.pointerId);
    if (piece) hand = { piece, x: e.clientX, y: e.clientY, moved: false }; else turn = { from: e.clientX, az: eye.az };
  });
  on('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const [x, y, width] = at(e);
    if (hand) {
      if (!hand.moved && Math.hypot(e.clientX - hand.x, e.clientY - hand.y) < SHAKE) return;
      const [gx, gz] = yard.ground(x, y, .3);
      if (!carry(w, hand.piece, gx, gz)) return;
      hand.moved = dirty = true; canvas.classList.add('hand');
      if (hand.piece === seen.piece) tool.classList.add('waiting');
    } else if (turn) { eye.az = clamp(turn.az - (e.clientX - turn.from) / width * 1.1, -.86, .06); dirty = true; }
    else { hover = yard.pick(x, y); canvas.classList.toggle('over', hover !== null); }
  });
  on('pointerup', (e) => {
    const [x, y] = at(e), piece = yard.pick(x, y), turned = turn !== null && Math.abs(e.clientX - turn.from) > SHAKE;
    turn = null;
    if (hand?.moved) { drop(); return; }
    hand = null; if (turned) return;
    if (piece) { if (piece !== seen.piece) choose(piece, home[piece]); return; }
    const [gx, gz] = yard.ground(x, y), zone = zoneAt(gx, gz);
    if (zone && gz > -.3) choose(seen.piece, zone);
  });
  on('pointercancel', () => { turn = null; drop(); });
  on('pointerleave', () => { if (!hand) hover = null; });

  const sizes = new ResizeObserver(resize); sizes.observe(canvas); resize();
  [eye.x, eye.z] = view.at(seen.zone); Object.assign(state, { el: view.el, span: view.span, x: .5, y: view.y });
  finish(); frame(0, 16); gsap.ticker.add(frame);
  // Out of sight nothing is played, and nobody waits for it.
  const eyes = new IntersectionObserver(([it]) => { visible = Boolean(it?.isIntersecting); dirty = true; if (!visible && !last) finish(); }, { rootMargin: '10% 0px' }); eyes.observe(canvas);
  // The lights of the yard come up as it is reached, and the view swings round to the front of it.
  const arrive = mode.still ? null : drive(mode, camera, 'top 96%', 'top 34%').to(eye, { enter: 1, ease: EASE.settle, onUpdate: () => { dirty = true; } });
  signal.addEventListener('abort', () => { gsap.ticker.remove(frame); eyes.disconnect(); sizes.disconnect(); arrive?.scrollTrigger?.kill(); arrive?.kill(); });
  if (location.search.includes('probe')) Object.assign(window, { yard: { world: w, state } }); // for tests: what stands where, and which gate is open

  return (moved) => {
    name();
    if (!moved) { if (last) judge(); return; } // still on its way: the rules read the new number when it gets there
    last = null; tool.classList.add('waiting'); state.verdict = 'none'; state.zone = seen.zone;
    send(w, seen.piece, seen.zone, false); dirty = true;
    if (mode.still || !visible) finish();
  };
}
