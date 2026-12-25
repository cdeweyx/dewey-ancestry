/** One part of a picture, 0 to 1: left, top, width, height. */
export type Part = [number, number, number, number]
const FULL = 690, TALL = 400
/** How wide a print is in the right column of two (`Columns`), from what's shown of it in its own pixels and the widest it may be. One that can't come close to filling the
 *  column gets half of it, so a page has only two widths. `width` is the picture alone, without its white edge. */
export function fitOf(w: number, h: number, widest?: number | null, tall = TALL) {
  const ratio = w / h, own = Math.floor(Math.min(w * 1.02, widest ?? Infinity)), at = Math.min(FULL, own, tall * ratio), half = at < FULL * 0.94
  return { half, width: Math.round(half ? Math.min(at, FULL / 2 - 5) : at), own, ratio }
}
const pct = (n: number) => `${+(n * 100).toFixed(3)}%`
/** Where the whole scan goes, so that only this part of it is in the window. */
export const partOf = ([x, y, w, h]: Part) => ({ '--dw-x': pct(-x / w), '--dw-y': pct(-y / h), '--dw-w': pct(1 / w), '--dw-h': pct(1 / h) })
