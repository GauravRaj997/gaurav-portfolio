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

const again: Scene = ({mode}) => {
  if (!mode.still) wipe('.again h2', '.again h2');
};

/** The versions of this site, one at a time. Without this script all of them show. */
const archive: Scene = ({ signal }) => {
  const box = one('.again'), names = all<HTMLButtonElement>('.selector button', box), sheets = all('figure', box), dialog = one<HTMLDialogElement>('dialog', box), large = one<HTMLImageElement>('img', dialog); large.sizes = '(max-width: 899px) 230vw, 94vw';
  names.forEach((name, i) => { name.addEventListener('click', () => { names.forEach((b, k) => { b.setAttribute('aria-pressed', String(i === k)); }); sheets.forEach((s, k) => { s.hidden = i !== k; }); }, { signal }); });
  for (const sheet of sheets) {
    const enlarge = one<HTMLButtonElement>('button', sheet), small = one<HTMLImageElement>('img', sheet); enlarge.disabled = false;
    enlarge.addEventListener('click', () => { large.srcset = small.srcset; large.src = small.src; large.alt = small.alt; dialog.showModal(); }, { signal }); // Escape and the way back to this button are the browser's own
  }
  dialog.addEventListener('click', () => { dialog.close(); }, { signal });
};

void run([who, simple, unlike, rule, again, archive, footer, ...chrome]);
