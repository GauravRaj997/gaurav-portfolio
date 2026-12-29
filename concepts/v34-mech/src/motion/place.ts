// Keeps the reader's place when another layout takes over: a phone that is turned, a window that is made narrower.
// The browser keeps the distance from the top, and that is somebody else's section in a page of another height.
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { all } from './dom';
import { jump } from './scroll';

/** The opening chapter has its own way of knowing where it is: src/motion/stage.ts. `at` is the scene that is nearest, null outside of it. */
export const chapter: { at: () => number | null; go: (scene: number) => void } = { at: () => null, go: () => undefined };

/** Things a reader is looking at, as one would name them. The smallest one under the middle of the window counts. */
const SPOTS = '.arc header, .arc-tool, .plan-phone, .times, .guard header, .gate-tool, .camera, .say, .ask, .rules, .med header, .sheet, .copy, .certain, .building, .job, .bg-text, .crossed li, .foot, .case > section, .case > section > *, main > section, main > article';
type Place = { scene: number } | { node: Element; share: number };
let place: Place | null = null, width = innerWidth, waiting = 0;
/** Our own jump is not the reader moving: turned back at once, the phone shows exactly what it showed before. */
let settling = 0;

const note = () => {
  if (innerWidth !== width || performance.now() < settling) return; // the layout has changed already: what scrolls now is not the reader
  const scene = chapter.at(), middle = innerHeight / 2;
  if (scene !== null) { place = { scene }; return; }
  let size = Infinity; place = null;
  for (const node of all(SPOTS)) { const { top, bottom, height } = node.getBoundingClientRect(); if (top <= middle && bottom > middle && height < size) { size = height; place = { node, share: (middle - top) / height }; } }
};
const goBack = () => {
  if (innerWidth === width) return;
  width = innerWidth;
  const was = place; if (!was) return;
  settling = performance.now() + 400;
  if ('scene' in was) chapter.go(was.scene);
  else { const { top, height } = was.node.getBoundingClientRect(); if (height) jump(scrollY + top + height * was.share - innerHeight / 2); }
};

addEventListener('scroll', () => { clearTimeout(waiting); waiting = window.setTimeout(note, 90); }, { passive: true });
// ScrollTrigger measures again once a resize has come to rest, and puts the scroll back where it was in pixels. After that it is our turn.
ScrollTrigger.addEventListener('refresh', () => { requestAnimationFrame(goBack); });
