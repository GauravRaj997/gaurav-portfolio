// Two ways to write one correction. Place is unique in a match, so the first way meets the row that is still there.
import { gsap } from 'gsap';
import { all, maybe, one, pick } from '../dom';
import type { Scene } from '../setup';
import { EASE, TIME } from '../tokens';

const SAID = {
  single: "Alpha is saved first, but 1st is still Bravo's. The database refuses it, and the correction stops there.",
  step: 'Both old rows come out and both new ones go in, as one step. If anything had failed, neither would have moved.',
} as const;

export const swap: Scene = ({ mode: { still }, signal }) => {
  const box = maybe('.swap');
  if (!box) return;
  const said = one('.said', box), [bravo, alpha] = [pick(all('.tile', box), 0), pick(all('.tile', box), 1)];
  /** Bravo starts in the first bay. After a good save the two have changed bays, and the next try starts from the beginning again. */
  const place = (tile: HTMLElement, row: number) => { tile.style.setProperty('--row', String(row)); };
  let moving: gsap.core.Timeline | undefined;
  const start = () => { moving?.kill(); gsap.set([bravo, alpha], { clearProps: 'transform,zIndex' }); place(bravo, 0); place(alpha, 1); box.dataset['state'] = 'start'; };
  start();
  for (const button of all('[data-way]', box)) button.addEventListener('click', () => {
    const way = button.dataset['way'] === 'step' ? 'step' : 'single', step = alpha.offsetTop - bravo.offsetTop, done = () => { box.dataset['state'] = way; said.textContent = SAID[way]; };
    start();
    if (still) { if (way === 'step') { place(bravo, 1); place(alpha, 0); } done(); return; }
    moving = gsap.timeline();
    const by = alpha.offsetTop - bravo.offsetTop || step;
    if (way === 'single') moving.set(alpha, { zIndex: 2 }).to(alpha, { y: -by * .56, duration: TIME.settle, ease: EASE.close }).call(done).to(bravo, { x: 10, duration: TIME.response / 2, ease: EASE.settle }, '>').to(alpha, { y: 0, duration: TIME.rows, ease: EASE.held }, '<').to(bravo, { x: 0, duration: TIME.rows, ease: EASE.held }, '<.1');
    else moving.to([bravo, alpha], { x: (i: number) => (i ? 46 : -46), scale: 1.03, duration: TIME.settle, ease: EASE.drop }).to(bravo, { y: by, duration: TIME.rows, ease: EASE.drop }).to(alpha, { y: -by, duration: TIME.rows, ease: EASE.drop }, '<').to([bravo, alpha], { x: 0, scale: 1, duration: TIME.settle, ease: EASE.drop }).call(done, undefined, '>-.15')
      // Their new bays are where they now belong, at any width.
      .call(() => { gsap.set([bravo, alpha], { clearProps: 'transform' }); place(bravo, 1); place(alpha, 0); });
  }, { signal });
  signal.addEventListener('abort', () => { moving?.kill(); }, { once: true });
};
