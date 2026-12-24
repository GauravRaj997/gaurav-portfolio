// Runs before the first paint, from its own file because the Content Security Policy allows no inline scripts.
// The markup starts in its finished, unpinned state; scripts and motion are switched on from there.
(() => {
  const root = document.documentElement.classList;
  const short = matchMedia('(max-height: 559px) and (min-aspect-ratio: 1/1)'), reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const forced = new URLSearchParams(location.search).has('still');
  const set = () => {
    const still = forced || reduced.matches || root.contains('late');
    root.toggle('still', still); root.toggle('flat', still || short.matches); // short: too low to pin anything
  };
  root.remove('nojs'); root.add('js'); set();
  short.addEventListener('change', set); reduced.addEventListener('change', set);
  // The hero waits for its entrance. If the main script has not arrived by now, show the finished page instead of nothing.
  setTimeout(() => { if (!root.contains('run')) { root.add('late'); set(); } }, 4000);
})();
