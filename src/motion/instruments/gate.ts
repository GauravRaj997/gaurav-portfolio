// GateGard's decision, working: the ported rules answer whatever turns up, and the gate does what the answer means.
import { gsap } from 'gsap';
import { decide, type Detection, matching, type Outcome, SAMPLE_RULES } from '~/mechanisms/gategard';
import { all, keepOnScroll, maybe, one } from '../dom';
import { drive } from '../reveal';
import type { Scene } from '../setup';
import { EASE, TIME } from '../tokens';

const WORDS: Record<Outcome, string> = { ALLOWED: 'Allowed', DENIED: 'Denied', MONITOR: 'Watched', UNKNOWN: 'No rule', LOW_CONFIDENCE: 'Not sure' };
/** The program's own sentence says why. These say what follows from it. */
const THEN: Record<Outcome, string> = { ALLOWED: 'The gate opens.', DENIED: 'The gate stays shut.', MONITOR: 'It is flagged, and the gate stays shut.', UNKNOWN: 'The gate stays shut, and the log shows which rule is missing.', LOW_CONFIDENCE: 'The rules are not even read. The gate stays shut.' };
const THINGS: Record<string, { target: string; zone: string; box: readonly [x: number, y: number, w: number, h: number] }> = {
  'bicycle-walkway': { target: 'bicycle', zone: 'walkway', box: [203, 322, 128, 92] }, 'bicycle-lane': { target: 'bicycle', zone: 'lane', box: [584, 400, 128, 92] },
  person: { target: 'person', zone: 'walkway', box: [124, 234, 76, 196] }, dog: { target: 'dog', zone: 'walkway', box: [42, 412, 118, 92] },
  truck: { target: 'truck', zone: 'lane', box: [408, 162, 224, 240] }, backpack: { target: 'backpack', zone: 'service', box: [790, 410, 68, 90] },
};
const W = 960, H = 540;

/** Kept while the visitor stays, also when a turned tablet starts the scene again. */
const seen = { thing: 'bicycle-walkway', sure: 86 };

export const gate: Scene = ({ mode, signal }) => {
  const tool = maybe('.gate-tool');
  if (!tool) return;
  const { still } = mode, form = one<HTMLFormElement>('.ask', tool), sure = one<HTMLInputElement>('#camera-sure', form), out = one('output', form), way = one('.gateway', tool), tag = one('.seen', tool);
  const view = one('.camera svg', tool), radios = all<HTMLInputElement>('input[type=radio]', form), rows = all('.rules li', tool), reason = one('.reason', tool), leaves = all('.leaf', way), stamps = all('.stamp', way);
  let last: Outcome | null = null, moving: gsap.core.Timeline | undefined;

  const swing = (outcome: Outcome, by: 'visitor' | 'page') => {
    const open = outcome === 'ALLOWED', was = last === 'ALLOWED', quick = still || by === 'page';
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
  const draw = (by: 'visitor' | 'page' = 'visitor') => {
    const thing = THINGS[seen.thing];
    if (!thing) return;
    const it: Detection = { target: thing.target, confidence: seen.sure / 100, camera: 'camera', zones: [thing.zone] };
    const { outcome, reason: why, rule } = decide(SAMPLE_RULES, it), unread = outcome === 'LOW_CONFIDENCE', found = unread ? [] : matching(SAMPLE_RULES, it).map((r) => r.id);
    out.textContent = sure.ariaValueText = `${seen.sure}%`;
    for (const g of all('[data-thing]', view)) g.classList.toggle('on', g.dataset['thing'] === seen.thing);
    for (const z of all('[data-zone]', view)) z.classList.toggle('on', z.dataset['zone'] === thing.zone);
    const [x, y, w, h] = thing.box;
    Object.entries({ left: x / W, top: y / H, width: w / W, height: h / H }).forEach(([k, v]) => { tag.style.setProperty(k, `${(v * 100).toFixed(2)}%`); });
    tag.dataset['outcome'] = outcome; one('b', tag).textContent = `${thing.target} ${seen.sure}%`;
    tag.classList.toggle('left', x / W > .7); tag.classList.toggle('under', y < 200); // or its name would leave the picture, or cover the lane's
    for (const row of rows) { const id = row.dataset['rule'] ?? ''; row.classList.toggle('applies', found.includes(id)); row.classList.toggle('wins', id === rule); row.classList.toggle('unread', unread); }
    const text = `${why}. ${THEN[outcome]}`;
    if (reason.textContent !== text) reason.textContent = text;
    if (outcome !== last) swing(outcome, by); else if (by === 'visitor' && outcome === 'DENIED' && !still) gsap.fromTo(leaves, { x: (i: number) => (i ? 5 : -5) }, { x: 0, duration: TIME.settle, ease: EASE.held });
  };
  for (const r of radios) r.checked = r.value === seen.thing;
  sure.value = String(seen.sure); keepOnScroll(sure, signal);
  form.addEventListener('input', () => { const thing = radios.find((r) => r.checked)?.value ?? seen.thing, changed = thing !== seen.thing || Number(sure.value) !== seen.sure; seen.thing = thing; seen.sure = Number(sure.value); if (changed) draw(); }, { signal });
  form.addEventListener('submit', (e) => { e.preventDefault(); }, { signal });
  // Pointing at a thing in the picture is the same as choosing it below.
  view.addEventListener('click', (e) => {
    const g = e.target instanceof Element ? e.target.closest<SVGGElement>('[data-thing]') : null, radio = radios.find((r) => r.value === g?.dataset['thing']);
    if (radio && !radio.checked) { radio.checked = true; form.dispatchEvent(new Event('input')); }
  }, { signal });
  last = null; draw('page');

  if (still) return;
  // It is a gate, so it arrives by closing: the two leaves come together as the section comes up.
  const shut = drive(mode, way, 'top bottom', mode.tall ? 'top 84%' : 'top 70%');
  shut.fromTo('.gateway .frame-l', { xPercent: -100 }, { xPercent: 0, ease: EASE.turn }, 0).fromTo('.gateway .frame-r', { xPercent: 100 }, { xPercent: 0, ease: EASE.turn }, 0);
};
