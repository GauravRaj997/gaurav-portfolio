// The four products' screens and their live rules. Used by the homepage and by each project's own page.
import { gsap } from 'gsap';
import { gate } from '~/mechanisms/medread';
import { generateSchedule } from '~/mechanisms/winter-arc';
import { deciding } from './deciding';
import { clamp, make, one } from './dom';
import { drawings } from './drawings';
import { scoring } from './scoring';
import { glide } from './scroll';
import type { SceneContext } from './setup';
import { xray, type Xray, type XrayOptions } from './xray';

type Opens = (host: HTMLElement, context: SceneContext, own?: Partial<XrayOptions>) => Xray;

export const hideHeader = (open: boolean): void => { if (open) document.documentElement.classList.add('down'); };
/** An unpinned plate moves the page when it opens, by the least that shows the whole plate and its control. */
export const reframe = (host: HTMLElement, above: number, still: boolean) => (open: boolean) => {
  hideHeader(open);
  if (!open) return;
  const b = one('.bed', host).getBoundingClientRect(), room = innerHeight - b.height - 70, low = Math.max(8, Math.min(above, room));
  const by = b.top - clamp(b.top, low, Math.max(low, room));
  if (Math.abs(by) >= 3) glide(scrollY + by, still);
};
const base = (host: HTMLElement, { mode: { still }, signal }: SceneContext, above: number) => ({
  still, signal, onChange: reframe(host, above, still), place: (a: number) => { host.style.setProperty('--a', a.toFixed(4)); },
});

export const openIgri: Opens = (host, context, own) => {
  const { mode: { tall, still }, signal } = context;
  const x = xray(host, {
    ...base(host, context, 150), plates: tall ? [drawings.igriLogicTall, drawings.igriDataTall] : [drawings.igriLogic, drawings.igriData], turn: tall ? 68 : 64,
    onReveal: (plate) => { if (!plate) gsap.delayedCall(still ? 0 : .7, () => { live.nudge(); }); }, ...own,
  });
  const live = scoring(host, x, { tall, still, signal });
  return x;
};
export const openWinterArc: Opens = (host, context, own) => xray(host, { ...base(host, context, 12), plates: [drawings.winterArc], side: 'left', ...own });
export const openGateGard: Opens = (host, context, own) => {
  const { tall } = context.mode;
  const x = xray(host, { ...base(host, context, tall ? 12 : 150), plates: tall ? [drawings.guardLogicTall, drawings.guardDataTall] : [drawings.guardLogic, drawings.guardData], side: tall ? 'left' : 'top', turn: 68, ...own });
  deciding(x);
  return x;
};
/** The page on a wide screen, and the same page on a phone. */
export const openMedRead: Opens = (host, context, own) => xray(host, { ...base(host, context, 110), plates: [drawings.medread], turn: 68, ...own });
export const openMedReadPhone: Opens = (host, context, own) => xray(host, { ...base(host, context, 12), plates: [drawings.medreadTall], side: 'left', ...own });

/** Winter Arc's schedule. A half-typed time is ignored, so there is always a whole day to show. */
export function liveDay(signal: AbortSignal): void {
  const form = one<HTMLFormElement>('.day'), out = one('.day-out', form);
  const draw = () => {
    if (!form.checkValidity()) return;
    const typed = new FormData(form), at = (name: string) => { const v = typed.get(name); return typeof v === 'string' ? v : ''; };
    out.replaceChildren(...generateSchedule({ wakeTime: at('wakeTime'), leaveHomeTime: at('leaveHomeTime'), returnHomeTime: at('returnHomeTime'), bedTime: at('bedTime') }).map(({ time, label }) => {
      const li = make('li'); li.append(make('b', '', time), label); return li;
    }));
  };
  form.addEventListener('input', draw, { signal }); form.addEventListener('submit', (e) => { e.preventDefault(); }, { signal }); draw();
}

/** MedRead's review rule. */
export function liveReview(signal: AbortSignal): void {
  const conf = one<HTMLInputElement>('#conf'), said = one('.verdict'), sample = one('.gate-text').textContent;
  const judge = () => {
    one('#conf-out').textContent = `${conf.value}%`;
    const text = gate(sample, Number(conf.value) / 100).stop === null ? 'Clear enough. The typed copy is released.' : 'Too unclear. It goes to a person first.';
    if (said.textContent !== text) said.textContent = text; // announced only when it changes
  };
  conf.addEventListener('input', judge, { signal }); one('.gate').addEventListener('submit', (e) => { e.preventDefault(); }, { signal }); judge();
}

/** Kept while the visitor stays, also when the layout changes: from then on the light is theirs and nothing else moves it. */
let lightHeld = false;
/** The light that crosses MedRead's page and turns it from dark to light. Returns the way to move it for them. */
export function passLight(signal: AbortSignal): (percent: number) => void {
  const pass = one('.pass'), slider = one<HTMLInputElement>('#pass');
  const put = (v: number) => { pass.style.setProperty('--light', `${v.toFixed(2)}%`); };
  slider.addEventListener('input', () => { lightHeld = true; put(Number(slider.value)); }, { signal });
  return (v) => { if (lightHeld) return; put(v); slider.value = String(v); };
}
