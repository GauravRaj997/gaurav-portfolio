import { gsap } from 'gsap';
import { chrome } from './chrome';
import { all, one } from './dom';
import { byLine, drive, wipe } from './reveal';
import { footer } from './scenes/closing';
import { run, type Scene } from './setup';
import { EASE, TIME } from './tokens';

let entered = false;
/** The closed stack opens once, and each plate is named as it comes free. */
const who: Scene = ({ mode: { still } }) => {
  if (still) return;
  const plates = all('.tower li'), first = plates[0]?.offsetTop ?? 0, skip = entered || scrollY > 40;
  entered = true;
  const open = gsap.timeline({ defaults: { ease: EASE.arrive, duration: TIME.heading } })
    .from('.who h1', { clipPath: 'inset(-10% 100% -20% 0%)' }, 0).from('.who-text > *', { clipPath: 'inset(-10% 100% -10% 0%)', stagger: .1 }, .15)
    .from(plates, { y: (_: number, el: HTMLElement) => first - el.offsetTop, duration: TIME.travel, ease: EASE.separate }, .35)
    .from('.tower span', { clipPath: 'inset(-10% 100% -10% 0%)', stagger: .08, duration: TIME.reveal }, 1.15);
  if (skip) open.progress(1);
};

/** The loupe opens over the detail and the picture comes into focus size as it is read. */
const habits: Scene = ({ mode }) => {
  if (mode.still) return;
  wipe('.habits h2', '.habits h2');
  for (const habit of all('.habit')) {
    const loupe = one('.loupe', habit);
    byLine(`.habit:nth-of-type(${all('.habit').indexOf(habit) + 1}) h3`, { yPercent: 102 });
    drive(mode, loupe, 'top 96%', 'top 34%').fromTo(loupe, { '--c': '33%', scale: .72 }, { '--c': '14%', scale: 1, ease: EASE.settle }, 0).fromTo(one('img', loupe), { scale: 1.5 }, { scale: 1, ease: EASE.settle }, 0);
  }
};

/** Each mark is pressed into its place in the list. */
const parts: Scene = ({ mode: { still } }) => {
  if (still) return;
  for (const row of all('.parts tbody tr')) gsap.from(all('.mark-on', row), { scaleX: 0, transformOrigin: '0 50%', duration: TIME.settle, stagger: .06, ease: EASE.arrive, scrollTrigger: { trigger: row, start: 'top 90%' } });
};

void run([who, habits, parts, footer, ...chrome]);
