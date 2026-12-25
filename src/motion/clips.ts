// Videos play only on screen, and each has a pause button.
import { all, one, relabel } from './dom';
import type { Scene } from './setup';

/** Paused by the visitor, or by the setting for less movement. Scrolling does not start these again. */
const held = new WeakSet<HTMLVideoElement>();

export const clips: Scene = ({ mode: { still }, signal }) => {
  const onScreen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!(target instanceof HTMLVideoElement)) continue;
      if (isIntersecting && !held.has(target)) target.play().catch(() => undefined); else target.pause(); // refused autoplay leaves the picture under it and the button
    }
  }, { threshold: .25 });
  for (const button of all('[data-video]')) {
    const video = one<HTMLVideoElement>(button.dataset['video'] ?? ''), label = () => { relabel(button, video.paused ? 'Play video' : 'Pause video'); };
    if (still) held.add(video);
    for (const type of ['play', 'pause']) video.addEventListener(type, label, { signal });
    label(); onScreen.observe(video);
    button.addEventListener('click', () => { if (video.paused) { held.delete(video); void video.play(); } else { held.add(video); video.pause(); } }, { signal });
  }
  signal.addEventListener('abort', () => { onScreen.disconnect(); }, { once: true });
};
