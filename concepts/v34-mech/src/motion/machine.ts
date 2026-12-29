// The part of the opening that both the homepage and the viewer play: the camera while the letter turns into its product, and the product's page on the glass.
import { facing, matrixFor, type Quad } from '~/lib/homography';
import type { MachinedObject } from '~/object';
import { type Concept, DISPLAY, displayOutline, frameAt, move, settle } from '~/object/mechanism';
import type { ObjectState, Place } from '~/object/state';

/** From three quarters, where thickness shows, to face on, where a page can be read. */
const VIEW = { wide: { az: .46, el: .13, away: .27 }, tall: { az: .27, el: .15, away: .35 } } as const;
/** Adds the machine's own movement to a pose from poses.ts. Pure. */
export function opened(pose: Pick<ObjectState, 'x' | 'y' | 'az' | 'el' | 'span' | 'light' | 'pivot' | 'parts' | 'gain'>, m: number, shape: 'wide' | 'tall', concept: Concept = 'chassis'): Partial<ObjectState> {
  const { camera: c } = frameAt(m, concept), view = VIEW[shape], face = 1 - 2 * pose.pivot, back = move(m, .05, .2);
  const filed = ([x, y, z, ...turned]: Place): Place => [x, shape === 'tall' ? y * 1.9 : y, z - .42 * back, ...turned];
  return {
    wake: m, x: pose.x - (shape === 'tall' ? .065 * c.turn * face : 0),
    // Upright there is room below while no words stand there: the machine works in the middle and goes up as they come.
    y: pose.y + (shape === 'tall' ? .13 * face * move(m, 0, .26) * (1 - move(m, .6, .85)) : 0), az: pose.az + view.az * c.turn * face, el: pose.el + view.el * c.rise * face, span: pose.span * (1 + view.away * (shape === 'tall' ? move(m, .17, .46) * (1 - settle(m, .56, .86)) : c.away) + (shape === 'tall' ? .17 : 0) * c.turn * (1 - c.away) * face - .035 * c.push),
    light: pose.light - .5 * c.turn * face, gain: pose.gain * (1 + .25 * c.turn * face),
    parts: { ...pose.parts, logic: filed(pose.parts.logic), data: filed(pose.parts.data), base: filed(pose.parts.base) },
  };
}

const clip = (points: readonly (readonly [number, number])[], w: number, h: number) => `polygon(${points.map(([x, y]) => `${((x / w / 2 + .5) * 100).toFixed(3)}% ${((.5 - y / h / 2) * 100).toFixed(3)}%`).join()})`;
/** Only through the glass in the letter's opening. */
const OPENING = [[1.12, .22], [1.12, .6], [.59, .6], [.49, .7], [-.43, .7], [-.58, .55], [-.58, -.55], [-.43, -.7], [.5, -.7], [0, -.17], [0, .18]] as const;

export interface Rest { x: number; y: number; w: number; h: number }
/** Lays the page on the glass. `rest` is where it lies when nothing moves: whole pixels, so that its text is as sharp as any other. */
export function surface(under: HTMLElement, page: HTMLElement, concept: Concept = 'chassis') {
  const d = DISPLAY[concept], opening = clip(OPENING, d.w, d.h), whole = clip(displayOutline(d), d.w, d.h);
  return {
    size: (h: number) => ({ w: Math.round(h * d.w / d.h), h: Math.round(h) }),
    lay(object: MachinedObject, rest: Rest) {
      const m = object.state.wake, still = m >= 1, z = object.plane();
      const corners = ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([x, y]) => object.project('glass', x * d.w, y * d.h, z)) as unknown as Quad;
      const matrix = still ? `translate(${String(rest.x)}px, ${String(rest.y)}px)` : matrixFor(rest.w, rest.h, corners), seen = facing(corners) > 1 && matrix;
      under.style.transform = matrix ?? 'none'; under.style.visibility = seen ? 'visible' : 'hidden';
      page.style.clipPath = m > .3 ? whole : opening;
      const { power } = frameAt(m, concept), booting = m > .3 && !still;
      under.classList.toggle('booting', booting); under.classList.toggle('ready', still);
      if (booting) { under.style.setProperty('--power', power.toFixed(3)); } else under.style.removeProperty('--power');
    },
    clear() { under.style.cssText = ''; page.style.clipPath = ''; under.classList.remove('booting', 'ready'); },
  };
}
