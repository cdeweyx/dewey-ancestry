import { PHONE, PHONE_ROOM, WIDE, type Sizes } from './look.ts'

/** What the layout needs to know about a picture, and nothing else. */
export interface Shape { shape: number; strip: boolean; cap: number; year?: number | null }
export interface Cell { i: number; /** the picture */ w: number; h: number; /** the picture and its words */ room: number }
export interface Row { kind: 'pics' | 'ink'; cells: Cell[]; /** strips stacked beside the pictures, when there was space left */ beside: Cell[]; /** from edge to edge */ full: boolean }

export const sizesFor = (room: number): Sizes => (room < PHONE_ROOM ? PHONE : WIDE)

const cellAt = (x: Shape, i: number, h: number, words: number): Cell => { const w = Math.min(x.shape * h, x.cap); return { i, w, h: w / x.shape, room: Math.max(w, words) } }
const total = (cells: Cell[], gap: number) => cells.reduce((n, c) => n + c.room, 0) + gap * (cells.length - 1)

/** The height at which these fill the row exactly. Null when they're too wide even at the least, and `full` is false when they can't reach the edge. */
function fill(all: Shape[], from: number, to: number, room: number, s: Sizes, least: number, most: number): { cells: Cell[]; h: number; full: boolean } | null {
  const at = (h: number) => { const c: Cell[] = []; for (let i = from; i < to; i++) c.push(cellAt(all[i], i, h, s.words)); return c }
  if (total(at(least), s.gap) > room + 0.01) return null
  if (total(at(most), s.gap) < room - 0.01) return { cells: at(most), h: most, full: false }
  let a = least, b = most
  for (let n = 0; n < 34; n++) { const m = (a + b) / 2; if (total(at(m), s.gap) > room) b = m; else a = m }
  return { cells: at(a), h: a, full: true }
}

/** Breaks a list into rows the way a good typesetter breaks a paragraph: by looking at all of them, not one row at a time. */
function breakUp(all: Shape[], room: number, s: Sizes, kind: Row['kind']): { cost: number; rows: Row[] } {
  const n = all.length; if (!n) return { cost: 0, rows: [] }
  const { want, least, most } = kind === 'ink' ? s.ink : s.pic
  const best = [0, ...Array<number>(n).fill(Infinity)], cut = Array<number>(n + 1).fill(0), made = Array<Row | null>(n + 1).fill(null)
  for (let i = 0; i < n; i++) {
    if (best[i] === Infinity) continue
    for (let j = i + 1; j <= n; j++) {
      let r = fill(all, i, j, room, s, least, most)
      // One that's too wide even alone still gets its row: at the full width, or, when that would make a ribbon of it, taller than fits, to slide along.
      if (!r && j === i + 1) { const x = all[i], whole = Math.min(room, x.cap), slide = x.strip && whole / x.shape < s.ink.thin, w = slide ? Math.min(want * x.shape, x.cap) : whole; r = { cells: [{ i, w, h: w / x.shape, room }], h: w / x.shape, full: true } }
      if (!r) break
      if (!r.full) { const h = Math.min(want * 1.12, most); r = { ...r, cells: r.cells.map((c) => cellAt(all[c.i], c.i, h, s.words)), h } }
      const off = Math.log(r.h / want), empty = r.full ? 0 : 1 - Math.min(1, total(r.cells, s.gap) / room)
      const cost = best[i] + 0.12 + off * off * 4 + empty * empty * 6
      if (cost < best[j]) { best[j] = cost; cut[j] = i; made[j] = { kind, cells: r.cells, beside: [], full: r.full } }
    }
  }
  const out: Row[] = []
  for (let j = n; j > 0; j = cut[j]) out.unshift(made[j]!)
  return { cost: best[n], rows: out }
}
/** How far this order strays from newest first, in tens of years. */
const astray = (all: Shape[]) => { let n = 0; for (let i = 1; i < all.length; i++) n += Math.max(0, (all[i].year ?? 0) - (all[i - 1].year ?? 0)) / 10; return n }

/** Newest first, but two neighbors in time may trade places when the rows come out fuller for it. */
function rows(all: Shape[], room: number, s: Sizes, kind: Row['kind']): Row[] {
  let order = all.map((_, i) => i), got = breakUp(all, room, s, kind), least = got.cost
  for (let pass = 0, better = true; better && pass < 4; pass++) {
    better = false
    for (let i = 0; i < all.length - 1; i++) for (let j = i + 1; j < Math.min(all.length, i + 5); j++) {
      const next = [...order]; [next[i], next[j]] = [next[j], next[i]]
      const list = next.map((k) => all[k]), now = breakUp(list, room, s, kind), cost = now.cost + astray(list) * 0.05
      if (cost < least - 0.01) { least = cost; got = now; order = next; better = true }
    }
  }
  return got.rows.map((r) => ({ ...r, cells: r.cells.map((c) => ({ ...c, i: order[c.i] })) }))
}

/** A stretch of years: its pictures, then its writing. When the last row of pictures stops short, writing fills the space beside it. */
export function layStretch(all: Shape[], room: number, s = sizesFor(room)): Row[] {
  const split = all.findIndex((x) => x.strip), at = split < 0 ? all.length : split
  const pics = rows(all.slice(0, at), room, s, 'pics')
  let strips = all.slice(at), off = at
  const last = pics.at(-1)
  if (last && !last.full && room >= PHONE_ROOM) {
    const left = room - total(last.cells, s.gap) - s.gap * 1.5, tall = Math.max(...last.cells.map((c) => c.h))
    let used = 0
    while (strips.length && left >= 320) {
      const x = strips[0], w = Math.min(left, x.cap, x.shape * s.ink.most), h = w / x.shape
      if (h < s.ink.least * 0.75 || (used && used + h > tall * 1.15)) break
      last.beside.push({ i: off, w, h, room: left }); used += h + 78; strips = strips.slice(1); off++
      if (used > tall) break
    }
  }
  const ink = rows(strips, room, s, 'ink').map((r) => ({ ...r, cells: r.cells.map((c) => ({ ...c, i: c.i + off })) }))
  return [...pics, ...ink]
}
