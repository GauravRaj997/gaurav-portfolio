// GateGard's decision, working: a piece is put before a gate, the ported rules answer, and the gate does what the answer means.
// The yard is a model in three.js (src/object/yard.ts). Where that cannot run, the same choices work in a drawing with a gate as wide as the page.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { decide, type Detection, matching, type Outcome, SAMPLE_RULES } from '~/mechanisms/gategard';
import type { Verdict, Yard } from '~/object/yard';
import { all, canDraw, clamp, keepOnScroll, lerp, maybe, one } from '../dom';
import { drive } from '../reveal';
import type { Scene } from '../setup';
import { EASE, TIME } from '../tokens';
import { busy, carry, PIECES, type Piece, placed, send, settle, step, VIEW, world, type Zone, zoneAt, ZONES } from '../yard';

const WORDS: Record<Outcome, string> = { ALLOWED: 'Allowed', DENIED: 'Denied', MONITOR: 'Watched', UNKNOWN: 'No rule', LOW_CONFIDENCE: 'Not sure' };
/** The program's own sentence says why. These say what follows from it. */
const THEN: Record<Outcome, string> = { ALLOWED: 'The gate opens.', DENIED: 'The gate stays shut.', MONITOR: 'It is flagged, and the gate stays shut.', UNKNOWN: 'The gate stays shut, and the log shows which rule is missing.', LOW_CONFIDENCE: 'The rules are not even read. The gate stays shut.' };
const LIGHT: Record<Outcome, Verdict> = { ALLOWED: 'open', DENIED: 'shut', MONITOR: 'watch', UNKNOWN: 'dim', LOW_CONFIDENCE: 'dim' };
/** Where something usually turns up. Choosing it puts it there; the place can then be changed. */
const HOME: Record<Piece, Zone> = { bicycle: 'walkway', person: 'walkway', dog: 'walkway', truck: 'lane', backpack: 'service' };
/** The drawing: what each thing covers, and how far the middle of the other places is from there. */
const BOX: Record<Piece, readonly [x: number, y: number, w: number, h: number]> = { bicycle: [203, 322, 128, 92], person: [124, 234, 76, 196], dog: [42, 412, 118, 92], truck: [408, 162, 224, 240], backpack: [790, 410, 68, 90] };
const MIDDLE: Record<Zone, number> = { walkway: 181, lane: 530, service: 839 }, W = 960, H = 540;

/** Kept while the visitor stays, also when a turned tablet starts the scene again. */
const seen: { piece: Piece; zone: Zone; sure: number } = { piece: 'bicycle', zone: 'walkway', sure: 86 };
/** The model belongs to its canvas, so it outlives a turned tablet too. */
let model: Promise<Yard> | undefined;

const isPiece = (v: string | undefined): v is Piece => PIECES.some((p) => p === v), isZone = (v: string | undefined): v is Zone => ZONES.some((z) => z === v);
interface Answer { outcome: Outcome; text: string; found: readonly string[]; rule: string | null }
const answer = (): Answer => {
  const it: Detection = { target: seen.piece, confidence: seen.sure / 100, camera: 'camera', zones: [seen.zone] }, { outcome, reason, rule } = decide(SAMPLE_RULES, it);
  return { outcome, rule, text: `${reason}. ${THEN[outcome]}`, found: outcome === 'LOW_CONFIDENCE' ? [] : matching(SAMPLE_RULES, it).map((r) => r.id) };
};

export const gate: Scene = ({ mode, signal }) => {
  if (!maybe('.gate-tool')) return;
  const tool = one('.gate-tool');
  const form = one<HTMLFormElement>('.ask', tool), sure = one<HTMLInputElement>('#camera-sure', form), out = one('output', form), tag = one('.seen', tool), camera = one('.camera', tool);
  const radios = all<HTMLInputElement>('input[type=radio]', form), rows = all('.rules li', tool), reason = one('.reason', tool), word = one('.outcome', tool);
  const check = () => { for (const r of radios) r.checked = r.value === (r.name === 'piece' ? seen.piece : seen.zone); };

  /** Everything the words say. The picture has its own part. */
  const tell = ({ outcome, text, found, rule }: Answer) => {
    tool.dataset['outcome'] = tag.dataset['outcome'] = outcome; word.textContent = WORDS[outcome];
    for (const row of rows) { const id = row.dataset['rule'] ?? ''; row.classList.toggle('applies', found.includes(id)); row.classList.toggle('wins', id === rule); row.classList.toggle('unread', outcome === 'LOW_CONFIDENCE'); }
    if (reason.textContent !== text) reason.textContent = text;
  };
  const name = () => { one('b', tag).textContent = `${seen.piece} ${String(seen.sure)}%`; out.textContent = sure.ariaValueText = `${String(seen.sure)}%`; };
  let show: (moved: boolean) => void = () => { name(); tell(answer()); };
  const choose = (piece: Piece, zone: Zone) => { if (piece === seen.piece && zone === seen.zone) return; seen.piece = piece; seen.zone = zone; check(); show(true); };

  check(); sure.value = String(seen.sure); keepOnScroll(sure, signal);
  form.addEventListener('input', (e) => {
    const it = e.target instanceof HTMLInputElement ? e.target : null;
    if (it?.name === 'piece' && isPiece(it.value)) choose(it.value, HOME[it.value]);
    else if (it?.name === 'zone' && isZone(it.value)) choose(seen.piece, it.value);
    else if (Number(sure.value) !== seen.sure) { seen.sure = Number(sure.value); show(false); }
  }, { signal });
  form.addEventListener('submit', (e) => { e.preventDefault(); }, { signal });
  show(true);

  const drawing = () => { if (signal.aborted) return; tool.classList.remove('live', 'waiting'); tool.classList.add('drawn'); show = drawn(tool, tag, choose, mode, signal, tell, name); show(true); ScrollTrigger.refresh(); };
  if (document.documentElement.classList.contains('nogl') || tool.classList.contains('drawn')) { drawing(); return; }

  const start = async () => {
    if (!canDraw()) { drawing(); return; }
    const { mountYard } = await import('~/object/yard'), canvas = one<HTMLCanvasElement>('.yard', tool);
    model ??= mountYard(canvas, { phone: mode.tall }).then(async (y) => { await y.ready(); return y; });
    const yard = await model;
    if (signal.aborted) return;
    show = live(yard, canvas);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); model = undefined; drawing(); }, { signal, once: true });
  };
  // It is fetched when somebody comes near it, not with the page.
  const near = new IntersectionObserver(([it]) => { if (!it?.isIntersecting) return; near.disconnect(); start().catch(() => { model = undefined; drawing(); }); }, { rootMargin: '90% 0px' });
  near.observe(camera); signal.addEventListener('abort', () => { near.disconnect(); });

  function live(yard: Yard, canvas: HTMLCanvasElement) {
    const w = world(), { state } = yard, view = VIEW[mode.tall ? 'tall' : 'wide'], ease = { az: view.az, x: 0, z: 0, enter: mode.still ? 1 : 0 };
    let last: Answer | null = null, visible = false, dirty = true, hand: { piece: Piece; id: number; moved: boolean } | null = null, turn: { id: number; from: number; az: number } | null = null, hover: Piece | null = null, box = canvas.getBoundingClientRect();
    /** The answer waits until there is something to answer: first the piece stands there, then the camera has it, then the rules. */
    const judge = () => { const now = answer(); last = now; tell(now); tool.classList.remove('waiting'); state.zone = seen.zone; state.verdict = LIGHT[now.outcome]; send(w, seen.piece, seen.zone, now.outcome === 'ALLOWED'); if (mode.still) settle(w); dirty = true; };
    const resize = () => { const { clientWidth: cw, clientHeight: ch } = canvas; if (!cw || !ch) return; yard.resize(cw, ch, Math.min(Math.max(devicePixelRatio, 1.5), mode.tall ? 1.75 : 2)); dirty = true; };
    const sizes = new ResizeObserver(resize); sizes.observe(canvas); resize();
    [ease.x, ease.z] = view.at(seen.zone); Object.assign(state, { el: view.el, span: view.span, x: .5, y: view.y });
    send(w, seen.piece, seen.zone, false); settle(w); judge(); if (last) settle(w);

    const frame = (_t: number, delta: number) => {
      if (!visible) return;
      const dt = Math.min(delta / 1000, .05), moving = busy(w), k = mode.still ? 1 : 1 - Math.exp(-dt * 5), [tx, tz] = view.at(seen.zone), glow = last ? 1 : .35;
      if (moving && !mode.still) step(w, dt);
      if (!last && !hand && placed(w, seen.piece, seen.zone)) judge();
      const { x: px, z: pz } = w.pieces[seen.piece], lift = hover && !hand ? 1 : 0;
      const drift = Math.abs(tx - ease.x) + Math.abs(tz - ease.z) + Math.abs(px - state.look[0]) + Math.abs(pz - state.look[1]) + Math.abs(glow - state.glow) + Math.abs(lift - state.lift) + Math.abs(ease.az - state.az);
      if (!moving && !dirty && drift < .004) return;
      dirty = false;
      ease.x = lerp(ease.x, tx, k); ease.z = lerp(ease.z, tz, k); state.at = [ease.x, ease.z]; state.look = [lerp(state.look[0], px, k), lerp(state.look[1], pz, k)];
      state.glow = lerp(state.glow, glow, k); state.lift = lerp(state.lift, lift, k * 1.6 > 1 ? 1 : k * 1.6); if (hover) state.held = hover;
      state.az = lerp(state.az, ease.az - (1 - ease.enter) * .5, mode.still ? 1 : Math.min(1, k * 2)); state.el = view.el - (1 - ease.enter) * .2; state.gain = .16 + ease.enter * .84;
      yard.render(w);
      const [l, t, bw, bh] = yard.frame(seen.piece); tag.classList.toggle('under', pz < -.2); Object.entries({ left: l - 6, top: t - 6, width: bw + 12, height: bh + 12 }).forEach(([key, v]) => { tag.style.setProperty(key, `${v.toFixed(1)}px`); });
    };
    gsap.ticker.add(frame);
    const eyes = new IntersectionObserver(([it]) => { visible = Boolean(it?.isIntersecting); dirty = true; /* Out of sight nothing is played, and nobody waits for it. */ if (!visible && !last) { settle(w); judge(); settle(w); } }, { rootMargin: '10% 0px' }); eyes.observe(canvas);
    signal.addEventListener('abort', () => { gsap.ticker.remove(frame); eyes.disconnect(); sizes.disconnect(); });

    // A mouse can take a piece and put it down, or turn the yard a little. A finger taps: on a piece, or on a place.
    const at = (e: PointerEvent) => { box = canvas.getBoundingClientRect(); return [e.clientX - box.left, e.clientY - box.top] as const; };
    const drop = () => { if (!hand) return; const { piece, moved } = hand, zone = zoneAt(w.pieces[piece].x, w.pieces[piece].z); hand = null; canvas.classList.remove('hand'); if (moved && zone && (piece !== seen.piece || zone !== seen.zone)) choose(piece, zone); else { send(w, seen.piece, seen.zone, last?.outcome === 'ALLOWED'); if (mode.still) settle(w); dirty = true; } };
    const on = <K extends 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel' | 'pointerleave'>(type: K, does: (e: PointerEvent) => void) => { canvas.addEventListener(type, does, { signal }); };
    on('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button) return; const [x, y] = at(e), piece = yard.pick(x, y); canvas.setPointerCapture(e.pointerId); if (piece) hand = { piece, id: e.pointerId, moved: false }; else turn = { id: e.pointerId, from: e.clientX, az: ease.az }; });
    on('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const [x, y] = at(e);
      if (hand) { const [gx, gz] = yard.ground(x, y, .3); if (carry(w, hand.piece, gx, gz)) { hand.moved = true; canvas.classList.add('hand'); if (hand.piece === seen.piece) { tool.classList.add('waiting'); } dirty = true; } }
      else if (turn) { ease.az = clamp(turn.az - (e.clientX - turn.from) / box.width * 1.1, -.86, .06); dirty = true; }
      else { hover = yard.pick(x, y); canvas.classList.toggle('over', hover !== null); }
    });
    on('pointerup', (e) => {
      const [x, y] = at(e), piece = yard.pick(x, y), was = hand, turned = turn !== null && Math.abs(e.clientX - turn.from) > 5; turn = null;
      if (was?.moved) { drop(); tool.classList.toggle('waiting', !last); return; }
      hand = null; if (turned) return;
      if (piece && piece !== seen.piece) { choose(piece, HOME[piece]); return; }
      const [gx, gz] = yard.ground(x, y), zone = zoneAt(gx, gz); if (!piece && zone && gz > -.3) choose(seen.piece, zone);
    });
    on('pointercancel', () => { turn = null; drop(); tool.classList.toggle('waiting', !last); }); on('pointerleave', () => { if (!hand) hover = null; });

    // The lights of the yard come up as it is reached, and the view swings round to the front of it.
    if (!mode.still) drive(mode, camera, 'top 96%', 'top 34%').to(ease, { enter: 1, ease: EASE.settle, onUpdate: () => { dirty = true; } });
    gsap.ticker.lagSmoothing(500, 33); tool.classList.add('live'); visible = true; frame(0, 16);
    return (moved: boolean) => { name(); if (!moved) { judge(); return; } last = null; tool.classList.add('waiting'); state.verdict = 'none'; state.zone = seen.zone; send(w, seen.piece, seen.zone, false); if (mode.still || !visible) { settle(w); judge(); settle(w); } dirty = true; };
  }
};

/** The version without a graphics card: GateGard's test scene, drawn, and the gate below it. */
function drawn(tool: HTMLElement, tag: HTMLElement, choose: (piece: Piece, zone: Zone) => void, mode: Parameters<Scene>[0]['mode'], signal: AbortSignal, tell: (a: Answer) => void, name: () => void) {
  const { still } = mode, way = one('.gateway', tool), view = one('.camera svg', tool), leaves = all('.leaf', way), stamps = all('.stamp', way);
  let last: Outcome | null = null, moving: gsap.core.Timeline | undefined;
  const swing = (outcome: Outcome, quick: boolean) => {
    const open = outcome === 'ALLOWED', was = last === 'ALLOWED';
    last = outcome;
    moving?.kill(); moving = gsap.timeline({ defaults: { overwrite: 'auto' } });
    const word = () => { way.dataset['outcome'] = outcome; if (!open) for (const s of stamps) s.textContent = WORDS[outcome]; gsap.set(stamps, { opacity: 1 }); };
    if (quick) { word(); gsap.set(leaves, { xPercent: (i: number) => (open ? (i ? 86 : -86) : 0) }); gsap.set('.lock', { scaleX: open ? 0 : 1 }); if (open) gsap.set(stamps, { opacity: 0 }); return; }
    if (open) moving.call(word).to('.lock', { scaleX: 0, duration: TIME.response, ease: EASE.close, stagger: .07 }).to(leaves, { xPercent: (i: number) => (i ? 86 : -86), duration: TIME.heading, ease: EASE.drop }, '>-.05').to(stamps, { opacity: 0, duration: TIME.response }, '<');
    else {
      // A gate that was open closes first; only then does it say why.
      if (was) moving.set(stamps, { opacity: 0 }).to(leaves, { xPercent: 0, duration: TIME.settle, ease: EASE.close });
      moving.call(word).to('.lock', { scaleX: 1, duration: TIME.response, ease: EASE.settle, stagger: .07 }, was ? '>' : 0)
        .fromTo(leaves, { x: (i: number) => (i ? 7 : -7) }, { x: 0, duration: TIME.settle, ease: EASE.held }, was ? '<' : 0);
    }
  };
  // Pointing at a thing in the picture is the same as choosing it below.
  view.addEventListener('click', (e) => { const piece = e.target instanceof Element ? e.target.closest<SVGGElement>('[data-thing]')?.dataset['thing'] : undefined; if (isPiece(piece)) choose(piece, HOME[piece]); }, { signal });
  if (!still) {
    // It is a gate, so it arrives by closing: the two leaves come together as the section comes up.
    const shut = drive(mode, way, 'top bottom', mode.tall ? 'top 84%' : 'top 70%');
    shut.fromTo('.gateway .frame-l', { xPercent: -100 }, { xPercent: 0, ease: EASE.turn }, 0).fromTo('.gateway .frame-r', { xPercent: 100 }, { xPercent: 0, ease: EASE.turn }, 0);
  }
  return () => {
    const now = answer(), first = last === null, [x, y, w, h] = BOX[seen.piece], shift = seen.zone === HOME[seen.piece] ? 0 : MIDDLE[seen.zone] - x - w / 2;
    name(); tell(now);
    for (const g of all('[data-thing]', view)) { const it = g.dataset['thing'] === seen.piece; g.classList.toggle('on', it); g.style.translate = it ? `${String(shift)}px 0` : ''; }
    for (const z of all('[data-zone]', view)) z.classList.toggle('on', z.dataset['zone'] === seen.zone);
    Object.entries({ left: (x + shift) / W, top: y / H, width: w / W, height: h / H }).forEach(([k, v]) => { tag.style.setProperty(k, `${(v * 100).toFixed(2)}%`); });
    tag.classList.toggle('left', (x + shift) / W > .7); tag.classList.toggle('under', y < 200); // or its name would leave the picture, or cover the lane's
    if (now.outcome !== last) swing(now.outcome, still || first); else if (now.outcome === 'DENIED' && !still) gsap.fromTo(leaves, { x: (i: number) => (i ? 5 : -5) }, { x: 0, duration: TIME.settle, ease: EASE.held });
  };
}
