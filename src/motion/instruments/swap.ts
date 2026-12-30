// Two ways to write one correction. Place is unique in a match, so the first way meets the row that is still there.
// Each write is ticked, refused or never reached on its own card; the card keeps its result while the other way is tried.
import { gsap } from 'gsap';
import { all, maybe, one, pick } from '../dom';
import type { Scene } from '../setup';
import { EASE, TIME } from '../tokens';

const SAID = {
  single: "Alpha is saved first, but 1st is still Bravo's. The database refuses it, and the correction stops there.",
  step: 'Both old rows come out and both new ones go in, as one step. If anything had failed, neither would have moved.',
} as const;
const GOES = { single: 'Alpha goes to 1st on its own.', step: 'Both old rows come out first.' } as const;
type Way = keyof typeof SAID;
/** What becomes of each write, in order. */
const ENDS = { single: ['no', 'skip'], step: ['ok', 'ok', 'ok'] } as const;

export const swap: Scene = ({ mode: { still }, signal }) => {
  const box = maybe('.swap');
  if (!box) return;
  const said = one('.said', box), [bravo, alpha] = [pick(all('.tile', box), 0), pick(all('.tile', box), 1)], first = pick(all('.bay', box), 0);
  const card = (way: Way) => { const c = one(`[data-try=${way}]`, box); return { c, writes: all('li', c) }; };
  /** Bravo starts in the first bay. After a good save the two have changed bays, and the next try starts from the beginning again. */
  const place = (tile: HTMLElement, row: number) => { tile.style.setProperty('--row', String(row)); };
  const mark = (way: Way, i: number, is: string) => { const li = card(way).writes[i]; if (li) li.dataset['is'] = is; };
  const finish = (way: Way) => { ENDS[way].forEach((is, i) => { mark(way, i, is); }); card(way).c.classList.add('done'); };
  let moving: gsap.core.Timeline | undefined, running: Way | null = null;
  const start = () => {
    moving?.kill(); if (running) finish(running); // a try that is interrupted had only one possible end
    running = null; gsap.set([bravo, alpha], { clearProps: 'transform,zIndex' }); place(bravo, 0); place(alpha, 1); box.dataset['state'] = 'start'; first.classList.remove('met');
  };
  // Another layout keeps what the last try ended with.
  if (box.dataset['state'] === 'step') { place(bravo, 1); place(alpha, 0); } else { place(bravo, 0); place(alpha, 1); }
  for (const button of all('[data-way]', box)) button.addEventListener('click', () => {
    const way: Way = button.dataset['way'] === 'step' ? 'step' : 'single', done = () => { box.dataset['state'] = way; said.textContent = SAID[way]; };
    start();
    const { c, writes } = card(way);
    if (still) { if (way === 'step') { place(bravo, 1); place(alpha, 0); } finish(way); first.classList.toggle('met', way === 'single'); done(); return; }
    said.textContent = GOES[way]; // what the other try ended with is over
    c.classList.remove('done'); for (const li of writes) delete li.dataset['is'];
    running = way; moving = gsap.timeline({ onComplete: () => { running = null; } });
    /** On a phone there is less room beside the rack. */
    const aside = Math.min(46, bravo.offsetWidth * .07), by = alpha.offsetTop - bravo.offsetTop, at = (i: number, is: string, when?: gsap.Position) => { moving?.call(() => { mark(way, i, is); }, undefined, when); }, over = () => { finish(way); };
    at(0, 'now', 0);
    if (way === 'single') {
      // It gets as far as the row that is still there, touches it, and has to go back.
      moving.set(alpha, { zIndex: 2 }).to(alpha, { y: -by * .56, duration: TIME.rows, ease: EASE.close }, .12).call(() => { first.classList.add('met'); done(); }); at(0, 'no');
      moving.to(bravo, { x: 10, duration: TIME.response / 2, ease: EASE.settle }, '>').to({}, { duration: TIME.settle }).to(alpha, { y: 0, duration: TIME.rows, ease: EASE.held }).to(bravo, { x: 0, duration: TIME.rows, ease: EASE.held }, '<.1').call(over, undefined, '<.3');
    } else {
      moving.to([bravo, alpha], { x: (i: number) => (i ? aside : -aside), scale: 1.03, duration: TIME.settle, ease: EASE.drop }, .12); at(0, 'ok'); at(1, 'now');
      moving.to(alpha, { y: -by, duration: TIME.rows, ease: EASE.drop }); at(1, 'ok', '>-.1'); at(2, 'now');
      moving.to(bravo, { y: by, duration: TIME.rows, ease: EASE.drop }, '<-.35'); at(2, 'ok');
      moving.to([bravo, alpha], { x: 0, scale: 1, duration: TIME.settle, ease: EASE.drop }).call(() => { done(); over(); }, undefined, '>-.15')
        // Their new bays are where they now belong, at any width.
        .call(() => { gsap.set([bravo, alpha], { clearProps: 'transform' }); place(bravo, 1); place(alpha, 0); });
    }
  }, { signal });
  signal.addEventListener('abort', () => { moving?.kill(); if (running) { finish(running); box.dataset['state'] = running; said.textContent = SAID[running]; } gsap.set([bravo, alpha], { clearProps: 'transform,zIndex' }); }, { once: true });
};
