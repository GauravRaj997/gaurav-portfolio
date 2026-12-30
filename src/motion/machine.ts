// The part of the opening that both the homepage and the viewer play: the camera while the letter turns into its product, and the product's page on the glass.
import { facing, matrixFor, type Quad } from '~/lib/homography';
import type { MachinedObject } from '~/object';
import { DISPLAY, frameAt, move, type Shape } from '~/object/mechanism';
import type { ObjectState, Place } from '~/object/state';

/** From three quarters, where thickness shows, to face on, where a page can be read. `away`: how much further off the camera stands while the frame is open. It only ever comes closer. */
const VIEW = { wide: { az: .46, el: .13, away: .24 }, tall: { az: .27, el: .15, away: .32 } } as const;
/** Adds the machine's own movement to a pose from poses.ts. Pure. */
export function opened(pose: Pick<ObjectState, 'x' | 'y' | 'az' | 'el' | 'span' | 'light' | 'pivot' | 'parts' | 'gain'>, m: number, shape: Shape): Partial<ObjectState> {
  const { camera: c } = frameAt(m, shape), view = VIEW[shape], tall = shape === 'tall', face = 1 - 2 * pose.pivot, back = move(m, .02, .3);
  const filed = ([x, y, z, ...turned]: Place): Place => [x, tall ? y * 1.9 : y, z - .3 * back, ...turned];
  return {
    wake: m, x: pose.x - (tall ? .045 : .012) * c.away * face,
    // Upright there is room below while no words stand there: the machine works in the middle and goes up as they come. On a wide window it keeps clear of the header, which is back when somebody scrolls up.
    y: pose.y + (tall ? .13 * (1 - move(m, .55, .82)) : .024 * c.away) * face, az: pose.az + view.az * c.turn * face, el: pose.el + view.el * c.rise * face, span: pose.span * (1 + view.away * c.away * face),
    light: pose.light - .5 * c.turn * face, gain: pose.gain * (1 - .12 * c.turn * face),
    parts: { ...pose.parts, logic: filed(pose.parts.logic), data: filed(pose.parts.data), base: filed(pose.parts.base) },
  };
}

export interface Rest { x: number; y: number; w: number; h: number }
/** Lays the page on the glass. `rest` is where it lies when nothing moves: whole pixels, so that its text is as sharp as any other. */
export function surface(under: HTMLElement, shape: Shape) {
  const d = DISPLAY[shape];
  return {
    size: (h: number) => ({ w: Math.round(h * d.w / d.h), h: Math.round(h) }),
    lay(object: MachinedObject, rest: Rest) {
      const m = object.state.wake, still = m >= 1, z = object.plane();
      const corners = ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([x, y]) => object.project('face', x * d.w, y * d.h, z)) as unknown as Quad;
      const matrix = still ? `translate(${String(rest.x)}px, ${String(rest.y)}px)` : matrixFor(rest.w, rest.h, corners), seen = facing(corners) > 1 && matrix;
      under.style.transform = matrix ?? 'none'; under.style.visibility = seen ? 'visible' : 'hidden';
      const { power, glow } = frameAt(m, shape), booting = m > .3 && !still;
      under.classList.toggle('booting', booting); under.classList.toggle('ready', still);
      if (booting) { under.style.setProperty('--power', power.toFixed(3)); under.style.setProperty('--glow', glow.toFixed(3)); } else { under.style.removeProperty('--power'); under.style.removeProperty('--glow'); }
    },
    clear() { under.style.cssText = ''; under.classList.remove('booting', 'ready'); },
  };
}
