import { ALONE, AT_ONCE, EDGE, HIDES, LOOSE, PHONE as P, SLIDE, THIN } from './look.ts'

/** What the layout needs to know about a picture, and nothing else. `cap` is the widest it may be. */
export interface Shape {
  shape: number; strip: boolean; cap: number; year?: number | null
  /** A gravestone, which never opens a wall */ stone?: boolean
  /** A photo of somebody, which opens one when there is one */ face?: boolean
  /** How far it is from its print to the next one under it in a column this wide, with its words between */ words?(w: number): number
  /** The narrowest the words under it may be */ least?: number
  /** It hangs in a row of its own before the rest, the lowest `n` first. A tall one may show only a part of itself: how far down that starts, and how much of it shows, 0 to 1. */ lead?: { n: number; part: [number, number] | null }
}
/** The picture itself is `w` by `h`. `room` is the width its print and its words take together, and `words` the way down to the next one in its column. `part` is what shows of a tall picture, in pixels: how far down, and how much. */
export interface Cell { i: number; w: number; h: number; room: number; words?: number; part?: [number, number] }
/** A row is columns side by side, with one picture in each or a few. `slide` is a window onto a strip. */
export interface Row { cols: Cell[][]; slide?: boolean; /** from edge to edge */ full: boolean; /** its newest year, or on a computer the newest in it and under it */ year?: number | null }

/** How tall a column stands: its prints without their white edges, and the words between them. */
export const tallOf = (c: Cell[]): number => c.reduce((n, x, i) => n + (x.part?.[1] ?? x.h) + (i < c.length - 1 ? (x.words ?? 0) + 2 * EDGE : 0), 0)
/** How wide a row is. */
export const total = (cols: Cell[][], gap: number) => cols.reduce((n, c) => n + c[0].room, 0) + gap * (cols.length - 1)

// Everything from here down is an upright phone's wall. A computer's, and a phone's held sideways, is in columns.ts.

interface Line { slide?: boolean; cells: Cell[]; full: boolean }
/** The same cells, by another list's numbers. */
const renumber = (r: Line, to: (i: number) => number): Line => ({ ...r, cells: r.cells.map((c) => ({ ...c, i: to(c.i) })) })
/** How wide its words need to be on a phone, at the least, and never past the screen. */
const need = (x: Shape, room: number) => Math.min(room, Math.max(P.words, x.least ?? 0))
const cellAt = (x: Shape, i: number, h: number, words: number): Cell => { const w = Math.min(x.shape * h, x.cap); return { i, w, h: w / x.shape, room: Math.max(w + 2 * EDGE, words) } }
const long = (cells: Cell[], gap: number) => cells.reduce((n, c) => n + c.room, 0) + gap * (cells.length - 1)

/** The height at which these fill the row exactly, never taller than the smallest of them can stand. Null when they're too wide even at the least, and `full` is false when they can't reach the edge. */
function fill(all: Shape[], from: number, to: number, room: number): { cells: Cell[]; h: number; full: boolean } | null {
  const at = (h: number) => { const c: Cell[] = []; for (let i = from; i < to; i++) c.push(cellAt(all[i], i, h, need(all[i], room))); return c }, most = Math.min(P.most, ...all.slice(from, to).map((x) => x.cap / x.shape)), least = Math.min(P.least, most)
  if (long(at(least), P.gap) > room + 0.01) return null
  if (long(at(most), P.gap) < room - 0.01) return { cells: at(most), h: most, full: false }
  let a = least, b = most
  for (let n = 0; n < 30; n++) { const m = (a + b) / 2; if (long(at(m), P.gap) > room) b = m; else a = m }
  return { cells: at(a), h: a, full: true }
}
/** What the empty wall beside a print that's narrower than its words costs. */
const white = (c: Cell[]) => c.reduce((n, { w, room }) => { const bare = room - w - 2 * EDGE; return n + (bare > 1 ? (bare / P.bare) ** 2 : 0) }, 0)
/** A notice from 1922 has no business beside a gravestone from 2011, even when it fills the row. */
const apart = (all: Shape[], from: number, to: number) => { let a = Infinity, b = -Infinity; for (let i = from; i < to; i++) { const y = all[i].year; if (typeof y === 'number') { a = Math.min(a, y); b = Math.max(b, y) } } return (Math.max(0, b - a - 20) / 30) ** 2 }

/** How far this row reaches past rows of the other kind, in years, after the first three. Whatever it reaches past comes under it, so a reader would see the years go back up. */
const across = (all: Shape[], from: number, to: number, other: number[]) => { const a = all[from].year, b = all[to - 1].year; return typeof a === 'number' && typeof b === 'number' ? other.reduce((n, y) => n + (y < a && y > b ? Math.max(0, y - b - 3) : 0), 0) : 0 }

/** Breaks a list into rows the way a good typesetter breaks a paragraph: by looking at all of them, not one row at a time. */
function breakUp(all: Shape[], room: number, other: number[]): { cost: number; rows: Line[] } {
  const n = all.length; if (!n) return { cost: 0, rows: [] }
  const { want, most } = P
  const best = [0, ...Array<number>(n).fill(Infinity)], cut = Array<number>(n + 1).fill(0), made = Array<Line | null>(n + 1).fill(null)
  for (let i = 0; i < n; i++) {
    if (best[i] === Infinity) continue
    for (let j = i + 1; j <= n; j++) {
      let r = fill(all, i, j, room)
      // One that's too wide even alone still gets its row, at the full width.
      if (!r && j === i + 1) { const x = all[i], w = Math.min(room - 2 * EDGE, x.cap); r = { cells: [{ i, w, h: w / x.shape, room }], h: w / x.shape, full: true } }
      if (!r) break
      // A few pixels more in every gap still reach the edge.
      const each = r.full || j - i < 2 ? Infinity : (room - long(r.cells, P.gap)) / (j - i - 1), near = each <= LOOSE
      if (!r.full && !near) { const h = Math.min(want * 1.12, most, r.h); r = { ...r, cells: r.cells.map((c) => cellAt(all[c.i], c.i, h, need(all[c.i], room))), h } }
      const off = Math.log(r.h / want), empty = r.full || near ? 0 : 1 - Math.min(1, long(r.cells, P.gap) / room)
      const cost = best[i] + 0.1 + off * off * 4 + white(r.cells) + (r.full ? 0 : near ? (each / 5) ** 2 : P.short) + empty * empty * 8 + apart(all, i, j) + Math.min(12, across(all, i, j, other) / P.across)
      if (cost < best[j]) { best[j] = cost; cut[j] = i; made[j] = { cells: r.cells, full: r.full } }
    }
  }
  const out: Line[] = []
  for (let j = n; j > 0; j = cut[j]) out.unshift(made[j]!)
  return { cost: best[n], rows: out }
}
/** Newest first. Only two from the same year may trade places, when the rows come out fuller for it. */
function rows(all: Shape[], room: number, other: number[]): Line[] {
  let order = all.map((_, i) => i), got = breakUp(all, room, other), least = got.cost
  for (let pass = 0, better = true; better && pass < 4; pass++) {
    better = false
    for (let i = 0; i < all.length - 1; i++) for (let j = i + 1; j < Math.min(all.length, i + 5); j++) {
      if ((all[order[i]].year ?? null) !== (all[order[j]].year ?? null)) continue
      const next = [...order]; [next[i], next[j]] = [next[j], next[i]]
      const list = next.map((k) => all[k]), now = breakUp(list, room, other)
      if (now.cost < least - 0.01) { least = now.cost; got = now; order = next; better = true }
    }
  }
  return got.rows.map((r) => renumber(r, (i) => order[i]))
}
/** The pictures, a few at a time. What's left over at the end of one batch starts the next, so only the last row can stop short. */
function run(all: Shape[], pick: number[], room: number, other: number[]): Line[] {
  const out: Line[] = []
  let left: number[] = [], at = 0
  while (at < pick.length || left.length) {
    const end = pick.length - at <= AT_ONCE * 1.5 ? pick.length : at + AT_ONCE, batch = [...left, ...pick.slice(at, end)]
    const got = rows(batch.map((i) => all[i]), room, other).map((r) => renumber(r, (i) => batch[i]))
    left = []; at = end
    // Only from the end. A short row further up keeps its place, or it would come out under something older.
    if (at < pick.length) {
      const back = () => left.unshift(...got.pop()!.cells.map((c) => c.i))
      while (got.length && !got[got.length - 1].full) back()
      // And the last two rows with it, or the first of the next batch could only share a row with what's after it.
      for (let n = 0; n < 2 && got.length > 1; n++) back()
    }
    out.push(...got)
    if (at >= pick.length) break
  }
  return out
}
/** Where a row belongs in time: its newest year. So the first print of each row is never newer than the one above it. */
const when = (all: Shape[], r: Line) => Math.max(...r.cells.map((c) => all[c.i].year ?? -Infinity))

/** What hangs first. A gravestone never opens a wall, and on an upright phone the newest photo of somebody has a row to itself. */
function opening(all: Shape[], room: number): Line[] {
  const own = (i: number) => lay([{ ...all[i], lead: undefined }], room).map((r) => renumber(r, () => i))
  const leads = all.map((_, i) => i).filter((i) => all[i].lead).sort((a, b) => all[a].lead!.n - all[b].lead!.n)
  if (leads.length) return leads.flatMap((i) => { const { part } = all[i].lead!, w = Math.min(room - 2 * EDGE, all[i].cap), h = w / all[i].shape; return part ? [{ full: true, cells: [{ i, w, h, room, part: [part[0] * h, part[1] * h] }] }] : own(i) })
  if (all[0]?.stone) { const i = all.findIndex((x) => !x.stone); return i < 0 ? [] : own(i) }
  const x = all[0], w = room - 2 * EDGE
  return x?.face && !x.strip && x.shape >= ALONE && x.cap >= w ? [{ full: true, cells: [{ i: 0, w, h: w / x.shape, room }] }] : []
}

/** An upright phone's whole wall: what it opens on, then everything else, newest first. */
export function layPhone(all: Shape[], room: number): Row[] {
  const first = opening(all, room), used = new Set(first.flatMap((r) => r.cells.map((c) => c.i))), rest = all.map((_, i) => i).filter((i) => !used.has(i))
  return [...first, ...lay(rest.map((i) => all[i]), room).map((r) => renumber(r, (i) => rest[i]))].map((r) => { const y = when(all, r); return { cols: r.cells.map((c) => [c]), full: r.full, year: y === -Infinity ? null : y, ...(r.slide && { slide: true }) } })
}
/** Newest first: rows of pictures, and each strip of writing in a row of its own, in its place in time. */
function lay(all: Shape[], room: number): Line[] {
  // A strip too small to reach across hangs in a row with others.
  const long = (i: number) => all[i].strip && all[i].cap >= room - 2 * EDGE - 1, wide = all.map((_, i) => i).filter(long), pick = all.map((_, i) => i).filter((i) => !long(i))
  const years = [...new Set(wide.map((i) => all[i].year).filter((y): y is number => typeof y === 'number'))]
  const ink = wide.map((i): Line => ({ slide: true, cells: [slideCell(all[i], i, room, windowTall(all[i], room))], full: true }))
  return [...run(all, pick, room, years), ...ink].map((r) => ({ r, y: when(all, r) })).sort((a, b) => b.y - a.y || 0).map(({ r }) => r)
}
/** How tall a strip stands on a phone. One that nearly fits shows whole, a little lower, since a window that hides only its end would cut its last words in half. */
function windowTall(x: Shape, room: number) {
  const w = room - 2 * EDGE, whole = w / x.shape, tall = Math.max(THIN, Math.min(SLIDE, (4 * room) / x.shape))
  return whole >= P.strip || 1 - w / Math.min(tall * x.shape, x.cap) < HIDES ? whole : tall
}
/** A window as wide as the row onto a strip that's tall enough to read. `w` is the whole strip's width, and `room` the window's. */
function slideCell(x: Shape, i: number, room: number, tall: number): Cell { const w = Math.min(Math.max(tall * x.shape, room - 2 * EDGE), x.cap); return { i, w, h: w / x.shape, room } }
