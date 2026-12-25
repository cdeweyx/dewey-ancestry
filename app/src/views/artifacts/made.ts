import type { Piece } from './pieces.ts'
import { wholeIsOpen } from './private.ts'

/** The whole page a record was cut from. */
export interface Page {
  width: number; height: number
  sizes: { w: number; src: string }[]
  /** Where on it the picture sits, 0 to 1: x, y, width, height. Null when the picture was pieced together, so it has no one place. */
  at: [number, number, number, number] | null
  lines: [number, number, number, number][]
}
/** The files made for this view alone, by tools/artifacts/whole-pages.mjs. */
export interface Made { pages: Record<string, Page>; /** where the family's own words start on a strip, 0 to 1 from its left end */ starts: Record<string, number> }
export const NONE: Made = { pages: {}, starts: {} }

/** Fetched once for the visit. With none, the view does without whole pages. */
let had: Promise<Made> | null = null
export const fetchMade = (base: string) => (had ??= fetch(`${base}index.json`).then((r) => (r.ok ? r.json() : NONE)).then((x) => ({ pages: x.pages ?? {}, starts: x.starts ?? {} })).catch(() => { had = null; return NONE }))

export const pageOf = (made: Made, x: Piece): Page | null => {
  if (!x.says.every((y) => wholeIsOpen(y.year)) || x.pic.whole) return null
  return x.says.map((y) => made.pages[y.id]).find(Boolean) ?? null
}
/** The left end of the family's words, as a share of the strip. */
export const startOf = (made: Made, x: Piece) => x.says.map((y) => made.starts[y.id]).find((n) => typeof n === 'number') ?? x.pic.zoom?.[0] ?? 0
