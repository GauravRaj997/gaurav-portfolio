/** The motion tables of design_system.md, for scripted movement. Seconds. src/styles/tokens.css has the CSS half. */
export const TIME = {
  response: .28, settle: .5, rows: .85, reveal: .8, heading: 1, plate: 1.15, light: 1.1, sweep: 1.2, glance: 1.6, travel: 1.4,
} as const;

export const EASE = {
  arrive: 'expo.out',             // --out: anything arriving or answering a person
  wipe: 'expo.inOut',             // a mask travelling between two resting places
  separate: 'power2.inOut',       // plates separating and seating under scroll
  turn: 'power1.inOut',
  seat: 'back.out(1.15)',         // a plate landing: a little give, once
  drop: 'power3.inOut',           // a plate going back down under its own weight
  settle: 'power2.out',
  close: 'power2.in',
  run: 'sine.inOut',              // the light in a channel
  held: 'elastic.out(1.2, .3)',   // only for the plate somebody is holding or has just been refused
  rise: 'back.out(3)',
  scrub: 'none',
  travel: 'power2.inOut',         // the page going somewhere because it was asked to
} as const;
