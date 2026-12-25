/** Small helpers. `one` throws when the markup and the script disagree, so that mistake is found in the first test run. */
export const one = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document): T => {
  const found = root.querySelector<T>(selector);
  if (!found) throw new Error(`Missing in the page: ${selector}`);
  return found;
};
export const maybe = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document): T | null => root.querySelector<T>(selector);
export const all = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document): T[] => [...root.querySelectorAll<T>(selector)];

export function make<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text; // never innerHTML: some of this is what a visitor typed
  return node;
}

/** An item that is known to be there. Out of range is a mistake in the code, so it stops loudly. */
export const pick = <T>(list: readonly T[], index: number): T => {
  const item = list[index];
  if (item === undefined) throw new RangeError(`No item ${index} in a list of ${list.length}`);
  return item;
};

/** Asked before the graphics library is fetched: without this it would be downloaded only to fail. */
export const canDraw = (): boolean => {
  try { const gl = document.createElement('canvas').getContext('webgl2'); gl?.getExtension('WEBGL_lose_context')?.loseContext(); return gl !== null; } catch { return false; } // a page may hold only so many contexts: this one is given back
};
export const clamp = (v: number, min = 0, max = 1): number => Math.min(max, Math.max(min, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** The label inside a milled button. */
export const relabel = (button: Element, text: string): void => { one('.face', button).textContent = text; };
/** A slider takes the value under the finger at once, also when that finger was only on its way up the page. Then it gets its old value back. */
export function keepOnScroll(slider: HTMLInputElement, signal: AbortSignal): void {
  let before = slider.value;
  slider.addEventListener('pointerdown', () => { before = slider.value; }, { signal });
  slider.addEventListener('pointercancel', () => { slider.value = before; slider.dispatchEvent(new Event('input', { bubbles: true })); }, { signal });
}
