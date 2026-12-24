// The operable pieces. They run the projects' own rules from /shared/mechanisms.js and work the same in the rooms and in the flat page.
import { leaderboard, generateSchedule, gate, authenticity } from '/shared/mechanisms.js';

const { gsap } = window;
const $ = (s, el = document) => el.querySelector(s);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const motion = document.documentElement.classList.contains('walk');
const ms = (s) => (motion ? s : 0);

// ---------------------------------------------------------------- IGRI
{
  const list = $('.rows'), say = $('.ex-igri .say');
  const teams = [...list.children].map((li) => ({ team: li.dataset.team, placement: +li.dataset.placement, kills: +li.dataset.kills, li }));
  for (const t of teams) {
    const stepper = (key, min, max) => {
      const value = el('b');
      const button = (by, sign, word) => { const b = el('button', { type: 'button', textContent: sign, ariaLabel: `${t.team}, ${key} ${word}` }); b.onclick = () => change(t, key, by); return b; };
      const less = button(-1, '\u2212', 'down'), more = button(1, '+', 'up');
      t[`show_${key}`] = () => { value.textContent = t[key]; less.disabled = t[key] <= min; more.disabled = t[key] >= max; };
      const wrap = el('span', { className: 'step' }, less, value, more);
      wrap.setAttribute('role', 'group'); wrap.setAttribute('aria-label', `${t.team} ${key}`);
      return wrap;
    };
    t.rank = el('span', { className: 'rank' }); t.pts = el('span', { className: 'pts' });
    t.li.replaceChildren(t.rank, el('span', { className: 'team', textContent: t.team }), stepper('placement', 1, 4), stepper('kills', 0, 20), t.pts);
  }
  function change(t, key, by) {
    const next = t[key] + by;
    if (key === 'placement') { const other = teams.find((o) => o.placement === next); if (other) other.placement = t.placement; } // two teams never share a place
    t[key] = next; render(true);
  }
  function render(animate) {
    const before = new Map(teams.map((t) => [t, t.li.offsetTop])), focus = document.activeElement;
    const table = leaderboard(teams.map((t) => ({ team: t.team, matches: [{ placement: t.placement, kills: t.kills }] })));
    table.forEach((row, i) => {
      const t = teams.find((o) => o.team === row.team);
      if (animate && t.points !== row.points) gsap.fromTo(t.pts, { scale: 1.5 }, { scale: 1, duration: ms(.45), ease: 'back.out(3)' });
      t.points = row.points; t.pts.textContent = row.points; t.rank.textContent = i + 1; t.show_placement(); t.show_kills();
    });
    const order = table.map((row) => teams.find((o) => o.team === row.team).li);
    if (order.some((li, i) => list.children[i] !== li)) { list.append(...order); if (list.contains(focus)) focus.focus({ preventScroll: true }); }
    if (list.contains(focus) && focus.disabled) [...focus.parentElement.children].find((b) => b.tagName === 'BUTTON' && !b.disabled)?.focus({ preventScroll: true });
    if (animate) for (const t of teams) { // FLIP on layout offsets, so it holds inside the 3D room
      const dy = before.get(t) - t.li.offsetTop;
      if (dy) gsap.fromTo(t.li, { y: dy, zIndex: dy > 0 ? 2 : 1 }, { y: 0, zIndex: 0, duration: ms(.6), ease: 'expo.out', overwrite: true });
    }
    say.textContent = `${table[0].team} leads with ${table[0].points} points.`;
  }
  render(false);
}

// ---------------------------------------------------------------- Winter Arc
export const layoutDay = (() => {
  const day = $('.day'), [leave, back] = document.querySelectorAll('.ex-winter input'), wake = 315, bed = 1350;
  const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const tint = { workout: '#5EB7FF', cooldown: '#5EB7FF', breakfast: '#FFC65C', 'snack-am': '#FFC65C', lunch: '#FFC65C', 'snack-pm': '#FFC65C', dinner: '#FFC65C', walk: '#5FD98A', 'phone-down': '#BFA5FF', sleep: '#BFA5FF' };
  const items = new Map();
  const plan = () => generateSchedule({ wakeTime: '05:15', leaveHomeTime: clock(+leave.value), returnHomeTime: clock(+back.value), bedTime: '22:30' });
  day.replaceChildren(...plan().map((i) => {
    const li = el('li', { className: i.id === 'leave' || i.id === 'home' ? 'key' : '' }, el('time'), i.label);
    if (tint[i.id]) li.style.setProperty('--c', tint[i.id]);
    items.set(i.id, li); return li;
  }));
  let first = true;
  function render() {
    const plans = plan(), wide = getComputedStyle(day).display === 'block', rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const room = 10.5 * rem, axis = day.clientWidth - room, x = (m) => (m - wake) / (bed - wake) * axis;
    leave.parentElement.querySelector('output').textContent = clock(+leave.value);
    back.parentElement.querySelector('output').textContent = clock(+back.value);
    const old = wide ? null : new Map([...items.values()].map((li) => [li, li.offsetTop]));
    for (const i of plans) items.get(i.id).firstChild.textContent = i.time;
    if (plans.some((i, n) => day.children[n] !== items.get(i.id))) day.append(...plans.map((i) => items.get(i.id)));
    if (wide) {
      const widths = plans.map((i) => items.get(i.id).offsetWidth + 6), lanes = [];
      for (let n = plans.length - 1; n >= 0; n--) { // each post stands taller than every later post its label would run into
        lanes[n] = 0;
        for (let k = n + 1; k < plans.length; k++) if (x(plans[k].min) < x(plans[n].min) + widths[n]) lanes[n] = Math.max(lanes[n], lanes[k] + 1);
        const li = items.get(plans[n].id);
        li.style.setProperty('--h', `${4.6 + Math.min(lanes[n], 5) * 2.75 + (li.className ? .5 : 0)}rem`);
        gsap.to(li, { x: x(plans[n].min), duration: first ? 0 : ms(.35), ease: 'power3.out', overwrite: true });
      }
      const thumb = 1.75 * rem;
      for (const input of [leave, back]) Object.assign(input.parentElement.style, { left: `${x(+input.min) - thumb / 2}px`, width: `${x(+input.max) - x(+input.min) + thumb}px` });
    } else {
      for (const input of [leave, back]) input.parentElement.removeAttribute('style');
      for (const li of items.values()) { const dy = old.get(li) - li.offsetTop; gsap.set(li, { x: 0 }); if (dy && !first) gsap.fromTo(li, { y: dy }, { y: 0, duration: ms(.4), ease: 'power3.out' }); }
    }
    first = false;
  }
  leave.oninput = back.oninput = render;
  render();
  return () => { first = true; render(); };
})();

// ---------------------------------------------------------------- MedRead
export const layoutBench = (() => {
  const box = $('.ex-medread'), input = $('.clarity input', box), slip = $('.slip', box), arm = $('.gate i', box), say = $('.say', box), note = $('.note', box);
  const text = $('.note-ink', box).textContent.replace(/\s+/g, ' ');
  let held = null;
  function render(jump) {
    const v = +input.value, person = gate(text, v / 100).stop !== null, changed = held !== person; held = person;
    $('output', box).textContent = `${v}%`;
    note.style.setProperty('--blur', `${((99 - v) * .085).toFixed(2)}px`); note.style.setProperty('--fade', (1 - (99 - v) * .006).toFixed(2));
    say.textContent = person ? `${v}% clear. Too unclear to finish alone, so a person reads it.` : `${v}% clear. The typed copy goes to the finished tray.`;
    if (!changed && !jump) return;
    const tray = $(person ? '.tray.person' : '.tray.done', box), wide = arm.offsetParent !== null;
    const to = { x: tray.offsetLeft + tray.offsetWidth - slip.offsetWidth - (wide ? 24 : 8), y: tray.offsetTop + tray.offsetHeight - slip.offsetHeight - (wide ? 14 : 12) };
    gsap.killTweensOf([slip, arm]);
    if (jump || !motion) { gsap.set(slip, { left: 0, right: 'auto', ...to, rotation: person ? 3 : -2 }); gsap.set(arm, { rotation: person ? 17 : -17 }); slip.classList.toggle('unclear', person); return; }
    // The slip is taken back to the gate, the arm swings, and it drops into the other tray.
    const home = wide ? { x: arm.parentElement.offsetLeft, y: arm.parentElement.offsetTop + arm.parentElement.offsetHeight / 2 - slip.offsetHeight } : { x: to.x, y: note.offsetTop + note.offsetHeight / 2 };
    gsap.timeline()
      .to(slip, { ...home, rotation: 0, duration: .32, ease: 'power2.in' })
      .add(() => slip.classList.toggle('unclear', person))
      .to(arm, { rotation: person ? 17 : -17, duration: .3, ease: 'back.out(2.5)' }, '-=.06')
      .to(slip, { x: to.x, duration: .5, ease: 'power1.in' }, '-=.1')
      .to(slip, { y: to.y, rotation: person ? 3 : -2, duration: .5, ease: 'bounce.out' }, '<');
  }
  input.oninput = () => render(false);
  render(true);
  return () => render(true);
})();

// ---------------------------------------------------------------- GitFlare
{
  const box = $('.git'), area = $('textarea', box), out = $('.struck', box), score = $('.score', box), shown = { n: 35 };
  let last = new Set();
  const render = () => {
    const text = area.value, { score: value, hits } = authenticity(text), parts = [];
    let at = 0;
    for (const { phrase } of hits.map((h) => ({ ...h, i: text.indexOf(h.phrase) })).sort((a, b) => a.i - b.i)) {
      const i = text.indexOf(phrase, at); if (i < 0) continue;
      const s = el('s', { textContent: phrase }); if (last.has(phrase)) s.style.animation = 'none';
      parts.push(text.slice(at, i), s); at = i + phrase.length;
    }
    out.replaceChildren(...parts, text.slice(at)); last = new Set(hits.map((h) => h.phrase));
    score.classList.toggle('good', value >= 80);
    gsap.to(shown, { n: value, duration: ms(.5), ease: 'power2.out', overwrite: true, onUpdate: () => { $('b', score).textContent = Math.round(shown.n); } });
  };
  area.oninput = render; render();
}

// ---------------------------------------------------------------- "not built yet" notice
{
  const notice = $('.notice'); let t;
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-later]')) return;
    notice.textContent = 'This page gets built once you choose a direction.'; notice.classList.add('on');
    clearTimeout(t); t = setTimeout(() => notice.classList.remove('on'), 3600);
  });
}
