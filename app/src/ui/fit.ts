/** One part of a picture, 0 to 1: left, top, width, height. */
export type Part = [number, number, number, number]
/** One part of a scan in a file of its own, made when the site was packed: which part, its size in the scan's pixels, and its files. */
export interface Cut { at: Part; w: number; h: number; sizes: { w: number; src: string }[] }
/** Whether a word stays in one piece: a short one with a hyphen, like "Ninety-eight". A long one, or "great-grandmother", may still break. */
export const staysWhole = (word: string) => /[\p{L}\d]-[\p{L}\d]/u.test(word) && word.length <= 20 && !/^great-/i.test(word)
const FULL = 690, TALL = 400
/** How wide a print is in the right column of two (`Columns`), from what's shown of it in its own pixels and the widest it may be. One that can't come close to filling the
 *  column gets half of it, so a page has only two widths. `width` is the picture alone, without its white edge. */
export function fitOf(w: number, h: number, widest?: number | null, tall = TALL) {
  const ratio = w / h, own = Math.floor(Math.min(w * 1.02, widest ?? Infinity)), at = Math.min(FULL, own, tall * ratio), half = at < FULL * 0.94
  return { half, width: Math.round(half ? Math.min(at, FULL / 2 - 5) : at), own, ratio }
}
/** A small window of this shape on a scan, from where it starts and how tall it is, 0 to 1: left, top, height. Its width follows, so the ink keeps its shape. */
export function windowOn([x, y, h]: [number, number, number], ratio: number, shape: number): Part {
  const w = Math.min(1, (h * shape) / ratio), high = (w * ratio) / shape
  return [Math.min(x, 1 - w), Math.min(y, 1 - high), w, high]
}
const pct = (n: number) => `${+(n * 100).toFixed(3)}%`
/** Where the whole scan goes, so that only this part of it is in the window. */
export const partOf = ([x, y, w, h]: Part) => ({ '--dw-x': pct(-x / w), '--dw-y': pct(-y / h), '--dw-w': pct(1 / w), '--dw-h': pct(1 / h) })
