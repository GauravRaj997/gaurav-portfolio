// The leaderboard on IGRI's own page: the same working board as in the opening chapter, in an enamel frame instead of on the machine.
import { gsap } from 'gsap';
import { board } from '../board';
import { maybe, one } from '../dom';
import type { Scene } from '../setup';
import { EASE, TIME } from '../tokens';

export const scoreboard: Scene = ({ mode: { still, tall, short }, signal }) => {
  const rim = maybe('.rim');
  if (!rim) return;
  const entry = one('.entry'), logic = one('.slab.p-logic'), data = one('.slab.p-data');
  (tall || short ? one('.entry-host') : one('.page', rim)).append(entry);
  /** The plate that is doing the work moves a little further out from behind the board. */
  const nudge = (plate: HTMLElement, then?: () => void) => {
    if (still) { then?.(); return; }
    gsap.timeline({ defaults: { overwrite: 'auto' } }).to(plate, { x: 14, duration: TIME.response, ease: EASE.settle }).call(() => { then?.(); }).to(plate, { x: 0, duration: TIME.rows, ease: EASE.held });
  };
  board({ still, signal }, {
    onChange: () => { nudge(logic); }, onSave: (write) => { nudge(data, write); },
    onRefuse: () => { if (!still) gsap.fromTo(rim, { x: -9 }, { x: 0, duration: TIME.settle, ease: EASE.held }); },
  });
};
