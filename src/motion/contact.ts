import { gsap } from 'gsap';
import { chrome } from './chrome';
import { maybe, one, relabel } from './dom';
import { footer } from './scenes/closing';
import { form } from './scenes/form';
import { run, type Scene } from './setup';
import { EASE, TIME } from './tokens';

let entered = false;
/** The plate is laid in its recess and stays a little above it: it only seats once a message is accepted. */
const lay: Scene = ({ mode: { still } }) => {
  if (still) return;
  const skip = entered || scrollY > 40, melt = maybe('.melt');
  entered = true;
  const t = gsap.timeline({ defaults: { ease: EASE.arrive, duration: TIME.heading } })
    .from('.write h1', { clipPath: 'inset(-10% 100% -20% 0%)' }, 0).from('.write-text > :not(h1)', { clipPath: 'inset(-10% 100% -10% 0%)', stagger: .1 }, .15)
    .from('.recess > *', { y: () => innerHeight * .35, rotationX: 22, transformPerspective: 1600, transformOrigin: '50% 100%', clearProps: 'transform' }, .1);
  if (melt) t.fromTo(melt, { '--p': '0%' }, { '--p': '138%', duration: TIME.travel * 1.3, ease: EASE.settle }, .7);
  if (skip) t.progress(1);
};

const copy: Scene = ({ signal }) => {
  const button = maybe('[data-copy]');
  button?.addEventListener('click', () => {
    void navigator.clipboard.writeText(button.dataset['copy'] ?? '').then(() => 'Copied', () => 'Not copied. Select the address').then((text) => {
      relabel(button, text); one('.address [role=status]').textContent = text;
      setTimeout(() => { relabel(button, 'Copy the address'); }, 2400);
    });
  }, { signal });
};

void run([lay, copy, ...(maybe('.note') ? [form] : []), footer, ...chrome]);
