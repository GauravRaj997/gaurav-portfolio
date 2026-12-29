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

/** The three moments happen in order: the results are laid down, Alpha knocks at a taken place and is refused, both go in together. */
const simple: Scene = ({ mode: { still, tall } }) => {
  if (still) return;
  byLine('.simple h2', { yPercent: 102 }, 'top 94%');
  all('.moments li').forEach((moment, i) => {
    const teams = all('.places span:not(.refused)', moment), knocks = all('.refused', moment), scrollTrigger = { trigger: moment, start: 'top 82%' }, delay = tall ? 0 : i * .55;
    gsap.from(teams, { x: () => moment.clientWidth, duration: TIME.rows, stagger: i === 2 ? 0 : .18, delay, ease: EASE.arrive, scrollTrigger });
    if (knocks.length) gsap.from(knocks, { x: 36, duration: TIME.rows, delay: delay + .5, ease: EASE.held, scrollTrigger });
  });
};

/** Each subject comes out from behind its own rule. */
const unlike: Scene = ({ mode: { still } }) => {
  if (still) return;
  wipe('.unlike h2', '.unlike h2');
  all('.unlike li').forEach((_, i) => { byLine(`.unlike li:nth-child(${i + 1}) .subject`, { yPercent: 102 }, 'top 92%'); });
};

/** The loupe opens over the detail and the picture comes into focus size as it is read. */
const rule: Scene = ({ mode }) => {
  if (mode.still) return;
  const loupe = one('.loupe');
  byLine('.rule h2', { yPercent: 102 }, 'top 94%');
  drive(mode, loupe, 'top 96%', 'top 34%').fromTo(loupe, { '--c': '33%', scale: .72 }, { '--c': '14%', scale: 1, ease: EASE.settle }, 0).fromTo(one('img', loupe), { scale: 1.5 }, { scale: 1, ease: EASE.settle }, 0);
};

/** One version after the other stands up on the shelf. */
const again: Scene = ({ mode: { still, tall } }) => {
  if (still) return;
  wipe('.again h2', '.again h2');
  const sheets = all('.versions img');
  if (tall) for (const sheet of sheets) gsap.from(sheet, { clipPath: 'inset(100% 0% 0% 0%)', duration: TIME.reveal, ease: EASE.drop, scrollTrigger: { trigger: sheet, start: 'top 88%' } });
  else gsap.from(sheets, { clipPath: 'inset(100% 0% 0% 0%)', duration: TIME.reveal, stagger: .16, ease: EASE.drop, scrollTrigger: { trigger: '.versions', start: 'top 82%' } });
};

/** Each mark is pressed into its place in the list. */
const parts: Scene = ({ mode: { still } }) => {
  if (still) return;
  for (const row of all('.parts tbody tr')) gsap.from(all('.mark-on', row), { scaleX: 0, transformOrigin: '0 50%', duration: TIME.settle, stagger: .06, ease: EASE.arrive, scrollTrigger: { trigger: row, start: 'top 90%' } });
};

void run([who, simple, unlike, rule, again, parts, footer, ...chrome]);
