// Runs before the first paint, from its own file because the Content Security Policy allows no inline scripts.
// The markup starts in its finished, unpinned state; scripts and motion are switched on from there.
(() => {
  const root = document.documentElement.classList;
  const short = matchMedia('(max-height: 559px) and (min-aspect-ratio: 1/1), (max-height: 499px)'), reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const forced = new URLSearchParams(location.search).has('still');
  const set = () => {
    const still = forced || reduced.matches || root.contains('late');
    const large = parseFloat(getComputedStyle(document.documentElement).fontSize) > 20;
    root.toggle('large', large); root.toggle('still', still); root.toggle('flat', still || short.matches || large || root.contains('nogl')); // short: too low to pin anything; or a text set so large that it has to flow
  };
  root.remove('nojs'); root.add('js'); set();
  short.addEventListener('change', set); reduced.addEventListener('change', set);
  // A stylesheet put in by a script does not hold back the paint. The stand-in faces in base.css keep the text in place until then.
  for (const { href } of document.querySelectorAll('link[data-type]')) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href, className: 'type' }));

  // The hero waits for its entrance. If the main script has not arrived by now, show the finished page instead of nothing.
  setTimeout(() => { if (!root.contains('run')) { root.add('late'); set(); } }, 4000);

  // From page to page the project's screen travels with the visitor. Both pages give it the same name, only while it moves:
  // a permanent name would flatten the 3D scenes it belongs to.
  const project = (url) => /^\/work\/([\w-]+)\/?$/.exec(new URL(url).pathname)?.[1];
  const inView = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; };
  const name = (from, to, { viewTransition }) => {
    const screen = [project(to), project(from)].filter(Boolean).map((id) => [...document.querySelectorAll(`[data-screen="${id}"]`)].find(inView)).find(Boolean);
    if (!screen) return;
    screen.style.viewTransitionName = 'screen';
    viewTransition.finished.finally(() => { screen.style.viewTransitionName = ''; });
  };
  addEventListener('pageswap', (e) => { if (e.viewTransition && e.activation?.entry?.url) name(location.href, e.activation.entry.url, e); });
  addEventListener('pagereveal', (e) => {
    const from = window.navigation?.activation?.from?.url;
    if (!e.viewTransition || !from) return;
    root.add('arrived'); // the page is already in motion: no second entrance
    name(from, location.href, e);
  });
})();
