/** The motion tables of design_system.md, for scripted movement. Seconds. src/styles/tokens.css has the CSS half. */
export const TIME = {
  response: .28, settle: .5, rows: .85, reveal: .8, heading: 1, wake: 2.25, wakeAgain: 1.5, wakeFast: 1.05, shut: 1.5, shutFast: .9, lock: 1.5, plate: 1.15, travel: 1.4, day: 2.4,
} as const;

export const EASE = {
  arrive: 'expo.out',             // --out: anything arriving or answering a person
  wipe: 'expo.inOut',             // a mask travelling between two resting places
  separate: 'power2.inOut',       // plates separating and seating under scroll
  turn: 'power1.inOut',
  drop: 'power3.inOut',           // a plate going back down under its own weight
  settle: 'power2.out',
  close: 'power2.in',
  run: 'sine.inOut',              // the light in a channel
  held: 'elastic.out(1.2, .3)',   // only for the plate somebody is holding or has just been refused
  scrub: 'none',
  travel: 'power2.inOut',         // the page going somewhere because it was asked to
} as const;
