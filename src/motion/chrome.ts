// Header, menu and links to sections. On every page.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { all, maybe, one } from './dom';
import { hold, jump, placeOf, topOf, travel } from './scroll';
import type { Scene } from './setup';
import { EASE, TIME } from './tokens';
import { pictureViewer } from './viewer';

const root = document.documentElement;

/** The header draws back while you read down the page and returns when you scroll up. */
const header: Scene = ({ signal }) => {
  let last = scrollY;
  addEventListener('scroll', () => {
    const down = root.classList.contains('down'), d = scrollY - last;
    if (down ? d > 0 : d < 0) last = scrollY; // still going the same way: move the mark along
    else if (Math.abs(d) > (down ? 60 : 8)) { root.classList.toggle('down', d > 0); last = scrollY; }
  }, { passive: true, signal });
};

function goTo(hash: string) {
  const place = placeOf(hash.slice(1));
  if (!place) return;
  if (location.hash !== hash) history.pushState(null, '', hash); // so Back undoes the jump
  travel(() => topOf(place.target));
  place.focus.tabIndex = -1; place.focus.focus({ preventScroll: true });
}

const menu: Scene = ({ mode: { still }, signal }) => {
  const dialog = one<HTMLDialogElement>('.menu'), close = one('.menu-close');
  const deal = gsap.timeline({ paused: true })
    .fromTo(all('nav a', dialog), { xPercent: 104, rotationY: -38, z: 160 }, { xPercent: 0, rotationY: 0, z: 0, duration: TIME.reveal, stagger: .065, ease: EASE.arrive })
    .fromTo(close, { yPercent: -200 }, { yPercent: 0, duration: TIME.settle, ease: EASE.arrive }, .3);
  if (still) deal.progress(1);
  const shut = (then?: () => void) => {
    const done = () => { dialog.close(); then?.(); };
    if (still) { done(); return; }
    deal.timeScale(1.9).reverse().eventCallback('onReverseComplete', () => { deal.eventCallback('onReverseComplete', null); done(); });
  };
  one('.btn-menu').addEventListener('click', () => { dialog.showModal(); hold(true); if (!still) deal.timeScale(1).play(0); }, { signal });
  close.addEventListener('click', () => { shut(); }, { signal });
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); shut(); }, { signal });
  // Coming back to a page the browser kept: it must not still be open.
  addEventListener('pageshow', (e) => { if (e.persisted && dialog.open) dialog.close(); }, { signal });
  // However it was closed, the page scrolls again. Not tied to `signal`: a turned phone closes it by ending this scene.
  dialog.onclose = () => { hold(false); };
  signal.addEventListener('abort', () => { if (dialog.open) dialog.close(); }, { once: true });
  document.addEventListener('click', (e) => {
    const link = e.target instanceof Element ? e.target.closest('a') : null;
    if (!link?.hash || link.pathname !== location.pathname || link.classList.contains('skip') || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (dialog.open) shut(() => { goTo(link.hash); }); else goTo(link.hash);
  }, { signal });
};

/** The notch slides to the section you are in: a section names its header link with data-nav. A page of its own keeps its link marked. */
const rail: Scene = () => {
  const plate = one('.rail'), links = all('a', plate), page = maybe('[aria-current="page"]', plate);
  const mark = (link: HTMLElement | null | undefined) => {
    for (const a of links) if (a !== page) { if (a === link) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); }
    plate.classList.toggle('lit', Boolean(link));
    if (link) plate.style.setProperty('--nx', `${link.offsetLeft + link.offsetWidth / 2}px`);
  };
  mark(page);
  const read: ScrollTrigger[] = [];
  for (const trigger of all('[data-nav]')) read.push(ScrollTrigger.create({ trigger, start: 'top 55%', end: 'bottom 55%', onToggle: (own) => { // on a page opened further down this runs before the list is complete
    const now = (own.isActive ? own : read.find((t) => t.isActive))?.trigger;
    mark(now instanceof HTMLElement ? links.find((a) => a.dataset['to'] === now.dataset['nav']) : page); // above the first of them, none
  } }));
};

let arrived = false;
/** A link into the page lands before the fonts have set its heights, so it is corrected once. Reloading and going back keep their own place. */
const deepLink: Scene = () => {
  const [entry] = performance.getEntriesByType('navigation'), fresh = entry instanceof PerformanceNavigationTiming && entry.type === 'navigate';
  if (arrived || !fresh || !location.hash) return;
  arrived = true;
  const id = location.hash.slice(1);
  if (placeOf(id)) requestAnimationFrame(() => { const place = placeOf(id); if (place) jump(topOf(place.target)); });
};

/** Whatever takes the keyboard's focus has to be uncovered and in place. */
const focusRescue: Scene = ({ mode: { still }, signal }) => {
  document.addEventListener('focusin', ({ target }) => {
    if (still || !(target instanceof HTMLElement) || target.tabIndex < 0 || !target.matches(':focus-visible')) return;
    const below = target.getBoundingClientRect().bottom - innerHeight + 24;
    if (below > 0) jump(scrollY + below);
    for (const t of ScrollTrigger.getAll()) if (t.animation && !t.vars.scrub && t.trigger?.contains(target)) t.animation.progress(1);
  }, { signal });
};

export const chrome: readonly Scene[] = [header, menu, rail, focusRescue, deepLink, pictureViewer];
