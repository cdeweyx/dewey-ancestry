import { LEDGER, LINES_TALL, NEARLY_ALL, UP_TO_WHITE } from './look.ts'
import type { Piece } from './pieces.ts'
import { wholeIsOpen } from './private.ts'

/** The whole page a record was cut from. */
export interface Page {
  width: number; height: number
  sizes: { w: number; src: string }[]
  /** Where on it the picture sits, 0 to 1: x, y, width, height. Null when the picture was pieced together, so it has no one place. */
  at: [number, number, number, number] | null
  lines: [number, number, number, number][]
  /** The white between the lines below the family's: where each stretch of it starts and ends, 0 to 1 from the top */
  white?: [number, number][]
}
/** The files made for this view alone, by tools/artifacts/whole-pages.mjs. */
export interface Made { pages: Record<string, Page>; /** where the family's own words start on a strip, 0 to 1 from its left end */ starts: Record<string, number>; /** the same for the smaller window on the wall, where the other spot would begin in the middle of a word */ leads: Record<string, number>; /** the row a record's title is about, or null when it's about the whole of it */ rows: Record<string, Row | null>; /** the family's own lines on a page, when the finds list also boxes the head of the page or boxes them loosely: which of its boxes, counting from 0, or a row read off by eye */ lines: Record<string, (number | Row)[]>; /** where each record or picture is from, for the line under its title */ places: Record<string, string>; /** the records a phone opens on, first to last, one to a row. A tall page shows only a part of itself there: how far down it starts, and how much of it shows, 0 to 1. */ first: Record<string, [number, number] | null>; /** pictures with a written rule about how they may be shown, like a team nobody can pick a face from. They only open whole: nothing marked, no closer look and no other page. */ together: string[] }
/** A row on a picture, 0 to 1: x, y, width, height, and how far it drops from the picture's left end to its right, since pages lie crooked. */
export type Row = [number, number, number, number, number]
export const NONE: Made = { pages: {}, starts: {}, leads: {}, rows: {}, lines: {}, places: {}, first: {}, together: [] }

/** Fetched once for the visit. With none, the view does without whole pages. */
let had: Promise<Made> | null = null
export const fetchMade = (base: string) => (had ??= fetch(`${base}index.json`).then((r) => (r.ok ? r.json() : NONE)).then((x) => ({ pages: x.pages ?? {}, starts: x.starts ?? {}, leads: x.leads ?? {}, rows: x.rows ?? {}, lines: x.lines ?? {}, places: x.places ?? {}, first: x.first ?? {}, together: x.together ?? [] })).catch(() => { had = null; return NONE }))

const together = (made: Made, x: Piece) => x.says.some((y) => made.together.includes(y.id))
/** The parts of a picture worth a closer look, each with its own button. */
export const closerOf = (made: Made, x: Piece) => (x.pic.whole || together(made, x) ? [] : x.says.filter((y) => y.zoom && y.zoom[2] * y.zoom[3] < 0.45))
export const pageOf = (made: Made, x: Piece): Page | null => {
  if (!x.says.every((y) => wholeIsOpen(y.year)) || x.pic.whole || together(made, x)) return null
  // With none of its lines the family's, it's another page of the same book.
  const page = x.says.map((y) => (made.lines[y.id]?.length === 0 ? undefined : made.pages[y.id])).find(Boolean)
  return page && shareOf(x, page) < NEARLY_ALL ? page : null
}
/** How much of its page a picture shows, 0 to 1. One that was pieced together has no one place on it, so there it's by size. */
const shareOf = ({ pic }: Piece, { at, width, height }: Page) => (at ? at[2] * at[3] : (pic.width * pic.height) / (width * height))
/** Where a record or a picture is from: "Gran, Hadeland, Norway" */
export const placeOf = (made: Made, x: Piece) => x.says.map((y) => made.places[y.id]).find(Boolean) ?? ''
export const isLedger = (x: Piece) => x.says.some((y) => /census/.test(y.id))
/** The left end of the family's words, as a share of the strip. */
export const startOf = (made: Made, x: Piece) => x.says.map((y) => made.starts[y.id]).find((n) => typeof n === 'number') ?? x.pic.zoom?.[0] ?? 0
/** The same on the wall. */
export const leadOf = (made: Made, x: Piece) => x.says.map((y) => made.leads[y.id]).find((n) => typeof n === 'number') ?? startOf(made, x)
/** Where it comes among the records a phone opens on, or undefined when it isn't one. */
export const firstOf = (made: Made, x: Piece) => { const all = Object.keys(made.first), n = all.findIndex((id) => x.says.some((y) => y.id === id)); return n < 0 ? undefined : { n, part: x.pic.whole ? null : made.first[all[n]] } }
/** The row its title is about, for the gold band. The rows somebody read off by eye come first, then the part the finds list says is worth going to. */
export function rowOf(made: Made, x: Piece): Row | null {
  if (x.pic.whole || x.pic.kind !== 'Record' || together(made, x)) return null
  for (const y of x.says) if (y.id in made.rows) return made.rows[y.id]
  const z = x.pic.zoom
  return z && z[2] * z[3] < 0.45 ? [...z, 0] : null
}

/** The gold on a whole page: the row somebody read off by eye when the picture has one place on the page, and otherwise the family's lines from the finds list. */
export function goldOf(made: Made, x: Piece, page: Page): Row[] {
  const at = page.at, id = x.says.find((y) => made.pages[y.id] === page)?.id ?? x.id, row = at && made.rows[id]
  if (at && row) return [[at[0] + row[0] * at[2], at[1] + row[1] * at[3], row[2] * at[2], row[3] * at[3], (row[4] * at[3]) / at[2]]]
  const own = made.lines[id] ?? page.lines.map((_, i) => i)
  return own.flatMap((l): Row[] => (typeof l !== 'number' ? [l] : page.lines[l] ? [[...page.lines[l], 0]] : []))
}
/** The part of a page a record opens on. It fills the frame's width with the family's lines, and keeps enough of the page around them to
 *  see what it is. Null when the lines are most of the page: then the picture itself says it better. `w` and `h` are the frame's, in pixels. `ledger` is for a
 *  census: its rows are as wide as the page, too small to read all at once, so it opens on the left end, where the names are. `up` starts it this many pixels higher, so a heading printed over the lines isn't cut.
 *  It never ends halfway through a line when the page's white is known: it stops a little sooner. */
export function partOf(page: Page, gold: Row[], w: number, h: number, ledger = false, up = 0): { at: [number, number, number, number]; wide: number } | null {
  if (!gold.length) return null
  const l = Math.min(...gold.map((g) => g[0])), t = Math.min(...gold.map((g) => g[1])), bw = Math.max(...gold.map((g) => g[0] + g[2])) - l, bh = Math.max(...gold.map((g) => g[1] + g[3])) - t
  const tall = page.height / page.width, wide = Math.min(w, page.width), most = h
  const pw = Math.min(1, Math.max(Math.min(bw + 0.02, ledger ? LEDGER : 1), wide / page.width, (bh * tall * wide) / (most * LINES_TALL))), ph = Math.min(1, (most * pw) / (wide * tall))
  if (bh > ph * LINES_TALL * 1.05) return null
  const keep = (v: number, room: number) => Math.min(Math.max(0, v), room)
  const px = pw / (tall * wide), y = keep(t + bh / 2 - ph * 0.42 - up * px, 1 - ph), end = y + ph // `px` is one pixel, as a share of the page
  const white = end < 1 ? page.white?.findLast((s) => s[0] < end) : undefined, stop = white && white[1] < end && end - white[1] <= UP_TO_WHITE * px ? white[1] : end
  return { at: [keep(pw < bw ? l - 0.01 : l + bw / 2 - pw / 2, 1 - pw), y, pw, stop - y], wide }
}
