// The one picture viewer. Every link with the class `view` leads to the full capture; with this script it opens over the page instead.
// The dialog is the browser's own: Escape, the focus that stays inside and goes back to the link afterwards are not written here.
import { gsap } from 'gsap';
import { clamp, make, maybe, one } from './dom';
import { hold, jump } from './scroll';
import type { Scene } from './setup';
import { EASE, TIME } from './tokens';

interface Viewer { dialog: HTMLDialogElement; show: (link: HTMLAnchorElement, still: boolean) => void }
let viewer: Viewer | undefined;

function build(): Viewer {
  const dialog = make('dialog', 'viewer'), bar = make('div', 'viewer-bar'), size = make('button', 'viewer-size'), close = make('button', 'viewer-close', 'Close'),
    room = make('div', 'viewer-room'), image = make('img'), says = make('p', 'viewer-says'), trouble = make('p', 'viewer-trouble');
  size.type = close.type = 'button'; trouble.setAttribute('role', 'status'); image.decoding = 'async';
  room.tabIndex = 0; room.setAttribute('role', 'group'); room.setAttribute('aria-label', 'Picture. When enlarged, the arrow keys move it.'); // it scrolls, so the keyboard has to reach it
  bar.append(size, close); room.append(image); dialog.append(bar, room, says, trouble); document.body.append(dialog);

  /** The capture's own width in pixels, known before it has loaded: the server sends it with the link's picture. */
  let full = 0, large = false, asked = 0, place = 0, ratio = 1, width = innerWidth;
  const fitted = () => Math.min(room.clientWidth, room.clientHeight * ratio, full);
  /** Large is at least the size the screen was designed at: captures are twice that. */
  const wide = () => Math.min(full, Math.max(full / 2, fitted() * 1.8));
  /** `x` and `y` say which point of the picture to look at, from 0 to 1. */
  const set = (on: boolean, x = .5, y = .5) => {
    large = on; dialog.classList.toggle('large', on); image.style.width = `${on ? wide() : fitted()}px`;
    size.textContent = on ? 'Fit' : 'Zoom in';
    if (on) room.scrollTo(image.offsetWidth * x - room.clientWidth / 2, image.offsetHeight * y - room.clientHeight / 2);
  };
  /** The page may have moved since it was opened, by a phone that was turned. Where it is now is where it stays. */
  const shut = () => { place = scrollY; dialog.close(); };
  const point = (e: MouseEvent) => { const box = image.getBoundingClientRect(); return [clamp((e.clientX - box.left) / box.width), clamp((e.clientY - box.top) / box.height)] as const; };

  /** A mouse has no other way to move a picture sideways; a finger scrolls it natively. */
  let from: { x: number; y: number; left: number; top: number } | undefined, dragged = false;
  room.addEventListener('pointerdown', (e) => { dragged = false; if (large && e.pointerType === 'mouse' && e.button === 0) { from = { x: e.clientX, y: e.clientY, left: room.scrollLeft, top: room.scrollTop }; room.setPointerCapture(e.pointerId); } });
  room.addEventListener('pointermove', (e) => { if (!from) return; const x = e.clientX - from.x, y = e.clientY - from.y; dragged ||= Math.hypot(x, y) > 5; room.scrollTo(from.left - x, from.top - y); });
  for (const end of ['pointerup', 'pointercancel'] as const) room.addEventListener(end, () => { from = undefined; });
  room.addEventListener('click', (e) => {
    if (dragged) return;
    const box = image.getBoundingClientRect(), on = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom; // while the mouse is held the room is the target, not the picture
    if (!on) shut(); else if (!size.hidden) set(!large, ...point(e));
  });
  size.addEventListener('click', () => { set(!large); });
  close.addEventListener('click', shut);
  dialog.addEventListener('cancel', () => { place = scrollY; });
  image.draggable = false;
  dialog.addEventListener('close', () => { asked += 1; hold(false); jump(place); /* the focus going back to its link can move the page */ gsap.killTweensOf(image); gsap.set(image, { clearProps: 'transform,transformOrigin' }); image.removeAttribute('src'); });
  addEventListener('resize', () => { if (dialog.open && (!large || innerWidth !== width)) { width = innerWidth; set(false); size.hidden = wide() < fitted() * 1.2; } });
  addEventListener('pageshow', (e) => { if (e.persisted && dialog.open) shut(); });

  return { dialog, show: (link, still) => {
    const small = one<HTMLImageElement>('img', link), mine = asked += 1, start = small.getBoundingClientRect(), text = maybe('figcaption', link.closest('figure') ?? link)?.textContent.trim() ?? '';
    dialog.setAttribute('aria-label', text || small.alt); says.textContent = text; says.hidden = !text; trouble.textContent = ''; image.alt = small.alt;
    // What is already on the page stands in until the full capture is here.
    image.width = small.naturalWidth || start.width; image.height = small.naturalHeight || start.height; image.src = small.currentSrc || small.src;
    full = Number(link.dataset['width']) || small.naturalWidth;
    ratio = start.width / Math.max(1, start.height); width = innerWidth; dialog.showModal(); hold(true); close.focus({ preventScroll: true });
    size.hidden = wide() < fitted() * 1.2;
    // Where the page shows only a part, larger than the whole would fit here, it opens on that same part.
    const seen = link.getBoundingClientRect();
    set(start.width > fitted() * 1.02 && !size.hidden, (seen.left + seen.width / 2 - start.left) / start.width, (seen.top + seen.height / 2 - start.top) / start.height);
    const end = image.getBoundingClientRect();
    if (!still && end.width) gsap.fromTo(image, { x: start.left - end.left, y: start.top - end.top, scale: start.width / end.width, transformOrigin: '0 0' }, { x: 0, y: 0, scale: 1, duration: TIME.settle, ease: EASE.arrive, clearProps: 'transform,transformOrigin' });
    const whole = new Image(); whole.src = link.href;
    whole.decode().then(() => { if (mine !== asked) return; image.src = whole.src; }, () => { if (mine === asked) trouble.textContent = 'The full picture did not load. This is the smaller one.'; });
  } };
}

export const pictureViewer: Scene = ({ mode: { still }, signal }) => {
  document.addEventListener('click', (e) => {
    const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a.view') : null;
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return; // asked for a new tab: that is the browser's business
    e.preventDefault(); viewer ??= build(); viewer.show(link, still);
  }, { signal }); // turning the phone ends this scene but leaves an open picture open
};
