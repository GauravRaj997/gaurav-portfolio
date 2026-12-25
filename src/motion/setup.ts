// The one place where motion starts. It decides the mode, runs every scene of the page in it, and undoes them all when the mode
// changes: a rotated tablet or a changed system setting gets the other composition without a reload.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { type Mode, modeFrom, QUERY } from './mode';
import './place';

export interface SceneContext { mode: Mode; /** Aborted when the scene has to go: pass it to every listener. */ signal: AbortSignal }
/** Tweens, triggers and split text made while it runs are reverted for it. Anything else it undoes through `signal`. */
export type Scene = (context: SceneContext) => void;

// Type is measured when headings are split, so wait for it, but never long enough to be noticed.
const sheets = [...document.querySelectorAll<HTMLLinkElement>('link.type')].map((link) => (link.sheet ? null : new Promise((done) => { link.addEventListener('load', done, { once: true }); link.addEventListener('error', done, { once: true }); })));
const type = Promise.race([Promise.all(sheets).then(() => Promise.all([document.fonts.load('600 80px "Clash Display"'), document.fonts.load('400 17px "General Sans"')])), new Promise((done) => setTimeout(done, 700))]);

export async function run(scenes: readonly Scene[]): Promise<void> {
  gsap.registerPlugin(ScrollTrigger, SplitText);
  await type.catch(() => undefined);
  // A family that came later than that has moved a line or two.
  document.fonts.addEventListener('loadingdone', () => { ScrollTrigger.refresh(); });
  gsap.matchMedia().add({ ...QUERY }, ({ conditions = {} }) => {
    const mode = modeFrom(conditions), scene = new AbortController(), { signal } = scene;
    // One broken scene must not take the menu and everything below it along. The page goes on in its plain layout,
    // where nothing waits for a script to put it in place, and the error is still reported.
    for (const start of scenes) try { start({ mode, signal }); } catch (e) { reportError(e); document.documentElement.classList.add('nogl', 'flat'); }
    document.documentElement.classList.add('run');
    return () => { scene.abort(); };
  });
}
