// GateGard's decision, working: a piece is put before a gate, the ported rules answer, and the gate does what the answer means.
// The yard is a model in three.js (src/object/yard.ts). Where that cannot run, the same choices work in a drawing with a gate as wide as the page.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { decide, type Detection, matching, type Outcome, SAMPLE_RULES } from '~/mechanisms/gategard';
import type { Yard } from '~/object/yard';
import { all, canDraw, keepOnScroll, make, maybe, one } from '../dom';
import { drive } from '../reveal';
import type { Scene } from '../setup';
import { EASE, TIME } from '../tokens';
import { PIECES, type Piece, type Zone, ZONES } from '../yard';
import { runYard } from './yard';

const WORDS: Record<Outcome, string> = { ALLOWED: 'Allowed', DENIED: 'Denied', MONITOR: 'Watched', UNKNOWN: 'No rule', LOW_CONFIDENCE: 'Not sure' };
/** The program's own sentence says why. These say what follows from it. */
const THEN: Record<Outcome, string> = { ALLOWED: 'The gate opens.', DENIED: 'The gate stays shut.', MONITOR: 'It is flagged, and the gate stays shut.', UNKNOWN: 'The gate stays shut, and the log shows which rule is missing.', LOW_CONFIDENCE: 'The rules are not even read. The gate stays shut.' };
/** The detector GateGard runs was taught 80 kinds of things. A van is not one of them, so it says truck, and that is what the rule is written for. */
const CALLED = 'The camera knows no vans and says truck. ';
/** Where something usually turns up. Choosing it puts it there; the place can then be changed. */
const HOME: Record<Piece, Zone> = { bicycle: 'walkway', person: 'walkway', dog: 'walkway', truck: 'lane', backpack: 'service' };
/** The drawing: what each thing covers, and how far the middle of the other places is from there. */
const BOX: Record<Piece, readonly [x: number, y: number, w: number, h: number]> = { bicycle: [203, 322, 128, 92], person: [124, 234, 76, 196], dog: [42, 412, 118, 92], truck: [408, 162, 224, 240], backpack: [790, 410, 68, 90] };
const MIDDLE: Record<Zone, number> = { walkway: 181, lane: 530, service: 839 }, W = 960, H = 540;

/** Kept while the visitor stays, also when a turned tablet starts the scene again. */
const seen: { piece: Piece; zone: Zone; sure: number } = { piece: 'bicycle', zone: 'walkway', sure: 86 };
/** What was asked so far, newest first. GateGard keeps such a list; here only the last few are shown. */
interface Entry { no: number; what: string; where: string; sure: number; outcome: Outcome; why: string }
const log: Entry[] = []; const KEEP = 3;
const PLACE: Record<Zone, string> = { walkway: 'walkway', lane: 'vehicle lane', service: 'service door' };
/** The model belongs to its canvas, so it outlives a turned tablet too. */
let model: Promise<Yard> | undefined;

const isPiece = (v: string | undefined): v is Piece => PIECES.some((p) => p === v), isZone = (v: string | undefined): v is Zone => ZONES.some((z) => z === v);
interface Answer { outcome: Outcome; /** The program's own sentence. */ why: string; text: string; found: readonly string[]; rule: string | null }
const answer = (): Answer => {
  const it: Detection = { target: seen.piece, confidence: seen.sure / 100, camera: 'camera', zones: [seen.zone] }, { outcome, reason, rule } = decide(SAMPLE_RULES, it);
  return { outcome, rule, why: reason, text: `${seen.piece === 'truck' ? CALLED : ''}${reason}. ${THEN[outcome]}`, found: outcome === 'LOW_CONFIDENCE' ? [] : matching(SAMPLE_RULES, it).map((r) => r.id) };
};

/** Setting up the model costs the graphics card a tenth of a second. That is not noticed while somebody reads, only while they scroll: so it waits for a pause, or until the model is about to be seen. */
const pause = (camera: HTMLElement) => new Promise<void>((go) => {
  let quiet = 0;
  const end = () => { clearTimeout(quiet); removeEventListener('scroll', wait); go(); };
  const wait = () => { clearTimeout(quiet); if (camera.getBoundingClientRect().top < innerHeight) end(); else quiet = window.setTimeout(end, 160); };
  addEventListener('scroll', wait, { passive: true }); wait();
});

export const gate: Scene = ({ mode, signal }) => {
  if (!maybe('.gate-tool')) return;
  const tool = one('.gate-tool');
  const form = one<HTMLFormElement>('.ask', tool), sure = one<HTMLInputElement>('#camera-sure', form), out = one('output', form), tag = one('.seen', tool), camera = one('.camera', tool);
  const radios = all<HTMLInputElement>('input[type=radio]', form), rows = all('.rules li', tool), reason = one('.reason', tool), word = one('.outcome', tool);
  const check = () => { for (const r of radios) r.checked = r.value === (r.name === 'piece' ? seen.piece : seen.zone); };

  const written = one('.log ol', tool);
  /** One line for each answer. A certainty that is still being slid belongs to the line it began with, until the answer changes. */
  const write = ({ outcome, why }: Answer, fresh = true) => {
    const top = log[0], it = { what: seen.piece, where: PLACE[seen.zone], sure: seen.sure, outcome, why };
    const same = top?.what === it.what && top.where === it.where && top.outcome === outcome;
    if (same) Object.assign(top, it); else { log.unshift({ no: (top?.no ?? 0) + 1, ...it }); log.length = Math.min(log.length, KEEP); }
    written.replaceChildren(...log.map((e, i) => {
      const li = make('li', i === 0 && !same && fresh ? 'fresh' : ''); li.dataset['outcome'] = e.outcome;
      li.append(make('i', '', String(e.no)), make('span', 'saw', `${e.what}, ${e.where}, ${String(e.sure)}%`), make('b', '', WORDS[e.outcome]), make('span', 'why-so', e.why)); return li;
    }));
  };
  /** Everything the words say. The picture has its own part. */
  const tell = (now: Answer) => {
    const { outcome, text, found, rule } = now; write(now);
    tool.dataset['outcome'] = tag.dataset['outcome'] = outcome; word.textContent = WORDS[outcome];
    for (const row of rows) { const id = row.dataset['rule'] ?? ''; row.classList.toggle('applies', found.includes(id)); row.classList.toggle('wins', id === rule); row.classList.toggle('unread', outcome === 'LOW_CONFIDENCE'); }
    if (reason.textContent !== text) reason.textContent = text;
  };
  const name = () => { one('b', tag).textContent = `${seen.piece}${seen.sure < 50 ? '?' : ''} ${String(seen.sure)}%`; out.textContent = sure.ariaValueText = `${String(seen.sure)}%`; };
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
    if (signal.aborted) return;
    if (!canDraw()) { drawing(); return; }
    const { mountYard } = await import('~/object/yard'), canvas = one<HTMLCanvasElement>('.yard', tool);
    model ??= mountYard(canvas, { phone: mode.tall }).then(async (y) => { await y.ready(); return y; });
    const yard = await model;
    if (signal.aborted) return;
    /** The model may go before the page does. */
    const own = new AbortController(); signal.addEventListener('abort', () => { own.abort(); });
    const give = () => { own.abort(); yard.dispose(); model = undefined; drawing(); };
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); give(); }, { signal: own.signal });
    tool.classList.add('live'); // shown first, so that it can be measured
    try { show = runYard({ yard, canvas, tool, tag, camera, mode, signal: own.signal, seen, home: HOME, answer, tell, name, choose }); } catch (e) { reportError(e); give(); }
  };
  // It is fetched when somebody comes near it, not with the page.
  const near = new IntersectionObserver(([it]) => { if (!it?.isIntersecting) return; near.disconnect(); pause(camera).then(start).catch(() => { model = undefined; drawing(); }); }, { rootMargin: '90% 0px' });
  near.observe(camera); signal.addEventListener('abort', () => { near.disconnect(); });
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
    signal.addEventListener('abort', () => { shut.scrollTrigger?.kill(); shut.revert(); }); // made after a wait, so setup.ts does not know of it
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
