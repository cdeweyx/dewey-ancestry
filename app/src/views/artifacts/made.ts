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
export interface Made { pages: Record<string, Page>; /** where the family's own words start on a strip, 0 to 1 from its left end */ starts: Record<string, number>; /** the same for the smaller window on the wall, where the other spot would begin in the middle of a word */ leads: Record<string, number>; /** the row a record's title is about, or null when it's about the whole of it */ rows: Record<string, Row | null> }
/** A row on a picture, 0 to 1: x, y, width, height, and how far it drops from the picture's left end to its right, since pages lie crooked. */
export type Row = [number, number, number, number, number]
export const NONE: Made = { pages: {}, starts: {}, leads: {}, rows: {} }

/** Fetched once for the visit. With none, the view does without whole pages. */
let had: Promise<Made> | null = null
export const fetchMade = (base: string) => (had ??= fetch(`${base}index.json`).then((r) => (r.ok ? r.json() : NONE)).then((x) => ({ pages: x.pages ?? {}, starts: x.starts ?? {}, leads: x.leads ?? {}, rows: x.rows ?? {} })).catch(() => { had = null; return NONE }))

export const pageOf = (made: Made, x: Piece): Page | null => {
  if (!x.says.every((y) => wholeIsOpen(y.year)) || x.pic.whole) return null
  return x.says.map((y) => made.pages[y.id]).find(Boolean) ?? null
}
/** The left end of the family's words, as a share of the strip. */
export const startOf = (made: Made, x: Piece) => x.says.map((y) => made.starts[y.id]).find((n) => typeof n === 'number') ?? x.pic.zoom?.[0] ?? 0
/** The same on the wall. */
export const leadOf = (made: Made, x: Piece) => x.says.map((y) => made.leads[y.id]).find((n) => typeof n === 'number') ?? startOf(made, x)
/** The row its title is about, for the gold band. The rows somebody read off by eye come first, then the part the finds list says is worth going to. */
export function rowOf(made: Made, x: Piece): Row | null {
  if (x.pic.whole || x.pic.kind !== 'Record') return null
  for (const y of x.says) if (y.id in made.rows) return made.rows[y.id]
  const z = x.pic.zoom
  return z && z[2] * z[3] < 0.45 ? [...z, 0] : null
}
