// A photo goes down MedRead's three checks and stops at the first it fails. gate() is the project's own; the texts are made up.
import { gsap } from 'gsap';
import { type FlagReason, gate } from '~/mechanisms/medread';
import { all, maybe, one, pick } from '../dom';
import type { Scene } from '../setup';
import { EASE, TIME } from '../tokens';

/** What a reader might return for each photo, and how sure it might be. */
export const SHEETS: Record<string, { text: string; sure: number }> = {
  clear: { text: 'Sample Clinic Dr Example Reg. No. 0000 Date 1/1/26 Rx Paracetamol once daily', sure: .91 },
  smudged: { text: 'Sample Clinic Dr Example Reg. No. 0000 Date 1/1/26 Rx Paracetml once dly', sure: .62 },
  list: { text: 'Milk and bread, two kilos of rice, eggs, tomatoes, washing soap', sure: .94 }, blank: { text: '', sure: 0 },
};
const WHY: Record<FlagReason, string> = {
  BLANK_PAGE: 'There is no text to read. A person looks first, and no download is made.', GIBBERISH_TEXT: 'What was read is not words. A person looks first, and no download is made.',
  NOT_A_PRESCRIPTION: 'It reads well, but nothing in it looks like a prescription. A person looks first, and no download is made.', LOW_CONFIDENCE: 'It is a prescription, but the reading is only 62% sure. Under 75% a person looks first, and no download is made.',
};

export const checks: Scene = ({ mode: { still, tall }, signal }) => {
  const form = maybe<HTMLFormElement>('.checks');
  if (!form) return;
  const run = one('.run-of', form), token = one('.token', run), stops = [...all('.check', run), one('.out', run)], said = one('.said', form), radios = all<HTMLInputElement>('input', form);
  let moving: gsap.core.Timeline | undefined;
  const at = (i: number) => { const s = pick(stops, i); return tall ? { x: 0, y: s.offsetTop + s.offsetHeight / 2 } : { x: s.offsetLeft + s.offsetWidth / 2, y: 0 }; };
  const go = (by: 'visitor' | 'page') => {
    const id = radios.find((r) => r.checked)?.value ?? 'clear', sheet = SHEETS[id];
    if (!sheet) return;
    const result = gate(sheet.text, sheet.sure), end = result.stop ?? 3;
    const light = (n: number) => { stops.forEach((s, i) => { s.dataset['is'] = i < n ? 'passed' : i === n && n === end ? (result.stop === null ? 'passed' : 'failed') : ''; }); };
    const tell = () => { light(end); said.textContent = result.stop === null ? 'Three times yes. The typed copy is made.' : WHY[result.reason]; };
    one('.mini', token).className = `mini ${id}`;
    moving?.kill();
    if (still || by === 'page') { gsap.set(token, at(end)); tell(); return; }
    light(-1); said.textContent = '';
    moving = gsap.timeline().set(token, tall ? { x: 0, y: -40 } : { x: -40, y: 0 });
    for (let i = 0; i <= end; i++) moving.to(token, { ...at(i), duration: TIME.settle, ease: EASE.drop }).call(light, [i + (i < end ? 1 : 0)]);
    moving.call(tell);
    if (result.stop !== null) moving.fromTo(token, { rotation: -7 }, { rotation: 0, duration: TIME.settle, ease: EASE.held });
  };
  form.addEventListener('change', () => { go('visitor'); }, { signal });
  form.addEventListener('submit', (e) => { e.preventDefault(); }, { signal });
  new ResizeObserver(() => { if (!moving?.isActive()) go('page'); }).observe(run);
  signal.addEventListener('abort', () => { moving?.kill(); }, { once: true });
};
