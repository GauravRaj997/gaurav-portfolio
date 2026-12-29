// One day, two orders. By the clock a 00:15 bedtime comes first; counted from waking it comes last, as in the app.
import { gsap } from 'gsap';
import { all, maybe, one } from '../dom';
import type { Scene } from '../setup';
import { EASE, TIME } from '../tokens';

export const midnight: Scene = ({ mode: { still }, signal }) => {
  const box = maybe('.midnight');
  if (!box) return;
  const list = one('ol', box), said = one('[role=status]', box), waking = all('li', list), radios = all<HTMLInputElement>('input', box);
  const min = (li: HTMLElement) => Number(li.dataset['min']), clock = [...waking].sort((a, b) => min(a) - min(b));
  const order = (by: string, tell: boolean) => {
    const from = new Map(waking.map((li) => [li, li.offsetTop])), next = by === 'clock' ? clock : waking;
    list.append(...next); box.dataset['by'] = by;
    if (tell) said.textContent = by === 'clock' ? 'Sleep is now the first thing in the day.' : 'Sleep is the last thing in the day.';
    if (still || !tell) return;
    next.forEach((li, i) => {
      const dy = (from.get(li) ?? 0) - li.offsetTop;
      // The one that is out of place travels over the others.
      if (dy) gsap.fromTo(li, { y: dy, zIndex: li.classList.contains('late') ? 2 : 1 }, { y: 0, duration: TIME.rows, delay: i * .012, ease: EASE.drop, overwrite: true, clearProps: 'transform,zIndex' });
    });
  };
  box.addEventListener('change', () => { order(radios.find((r) => r.checked)?.value ?? 'waking', true); }, { signal });
  order(radios.find((r) => r.checked)?.value ?? 'waking', false);
};
