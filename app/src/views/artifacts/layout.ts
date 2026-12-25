import { ALONE, AT_ONCE, EDGE, FLAT, HIDES, PHONE, PHONE_ROOM, SLIDE, THIN, type Sizes } from './look.ts'

/** What the layout needs to know about a picture, and nothing else. `cap` is the widest it may be. */
export interface Shape {
  shape: number; strip: boolean; cap: number; year?: number | null
  /** A gravestone, which never opens a wall */ stone?: boolean
  /** A photo of somebody, which opens one when there is one */ face?: boolean
  /** How far it is from its print to the next one under it in a column this wide, with its words between */ words?(w: number): number
  /** It hangs in a row of its own before the rest, the lowest `n` first. A tall one may show only a part of itself: how far down that starts, and how much of it shows, 0 to 1. */ lead?: { n: number; part: [number, number] | null }
}
/** The picture itself is `w` by `h`. `room` is the width its print and its words take together, and `words` the way down to the next one in its column. `part` is what shows of a tall picture, in pixels: how far down, and how much. */
export interface Cell { i: number; w: number; h: number; room: number; words?: number; part?: [number, number] }
/** A row is columns side by side, with one picture in each or a few. `slide` is a window onto a strip. */
export interface Row { cols: Cell[][]; slide?: boolean; /** from edge to edge */ full: boolean; /** its newest year */ year?: number | null }

/** A phone's sizes, upright or sideways. */
export const sizesFor = (room: number): Sizes => (room < PHONE_ROOM ? PHONE : FLAT)

/** How tall a column stands: its prints without their white edges, and the words between them. */
export const tallOf = (c: Cell[]): number => c.reduce((n, x, i) => n + (x.part?.[1] ?? x.h) + (i < c.length - 1 ? (x.words ?? 0) + 2 * EDGE : 0), 0)
/** How wide a row is. */
export const total = (cols: Cell[][], gap: number) => cols.reduce((n, c) => n + c[0].room, 0) + gap * (cols.length - 1)

// Everything from here down is a phone's wall. A computer's is in columns.ts.

interface Line { kind: 'pics' | 'ink' | 'slide'; cells: Cell[]; full: boolean }
/** The same cells, by another list's numbers. */
const renumber = (r: Line, to: (i: number) => number): Line => ({ ...r, cells: r.cells.map((c) => ({ ...c, i: to(c.i) })) })
const cellAt = (x: Shape, i: number, h: number, words: number): Cell => { const w = Math.min(x.shape * h, x.cap); return { i, w, h: w / x.shape, room: Math.max(w + 2 * EDGE, words) } }
const long = (cells: Cell[], gap: number) => cells.reduce((n, c) => n + c.room, 0) + gap * (cells.length - 1)

/** The height at which these fill the row exactly. Null when they're too wide even at the least, and `full` is false when they can't reach the edge. */
function fill(all: Shape[], from: number, to: number, room: number, s: Sizes, least: number, most: number): { cells: Cell[]; h: number; full: boolean; slide?: boolean } | null {
  const at = (h: number) => { const c: Cell[] = []; for (let i = from; i < to; i++) c.push(cellAt(all[i], i, h, s.words)); return c }
  if (long(at(least), s.gap) > room + 0.01) return null
  if (long(at(most), s.gap) < room - 0.01) return { cells: at(most), h: most, full: false }
  let a = least, b = most
  for (let n = 0; n < 30; n++) { const m = (a + b) / 2; if (long(at(m), s.gap) > room) b = m; else a = m }
  return { cells: at(a), h: a, full: true }
}
/** Small scans stand lower than the rest of their row. A little is fine, and a lot looks like a missing tooth, a bit less so at the end. */
const uneven = (c: Cell[], h: number) => c.reduce((n, x, i) => n + (1 - Math.min(1, x.h / h)) ** 2 * (i && i === c.length - 1 ? 0.8 : 1), 0)
/** A notice from 1922 has no business beside a gravestone from 2011, even when it fills the row. */
const apart = (all: Shape[], from: number, to: number) => { let a = Infinity, b = -Infinity; for (let i = from; i < to; i++) { const y = all[i].year; if (typeof y === 'number') { a = Math.min(a, y); b = Math.max(b, y) } } return (Math.max(0, b - a - 20) / 30) ** 2 }

/** How far this row reaches past rows of the other kind, in years, after the first three. Whatever it reaches past comes under it, so a reader would see the years go back up. */
const across = (all: Shape[], from: number, to: number, other: number[]) => { const a = all[from].year, b = all[to - 1].year; return typeof a === 'number' && typeof b === 'number' ? other.reduce((n, y) => n + (y < a && y > b ? Math.max(0, y - b - 3) : 0), 0) : 0 }

/** Breaks a list into rows the way a good typesetter breaks a paragraph: by looking at all of them, not one row at a time. */
function breakUp(all: Shape[], room: number, s: Sizes, kind: 'pics' | 'ink', other: number[]): { cost: number; rows: Line[] } {
  const n = all.length; if (!n) return { cost: 0, rows: [] }
  const { want, least, most } = kind === 'ink' ? s.ink : s.pic
  const best = [0, ...Array<number>(n).fill(Infinity)], cut = Array<number>(n + 1).fill(0), made = Array<Line | null>(n + 1).fill(null)
  for (let i = 0; i < n; i++) {
    if (best[i] === Infinity) continue
    for (let j = i + 1; j <= n; j++) {
      let r = fill(all, i, j, room, s, least, most)
      // One that's too wide even alone still gets its row, at the full width. A very long one would be a thread there, so it's a window onto it.
      if (!r && j === i + 1) { const x = all[i], w = Math.min(room - 2 * EDGE, x.cap); r = { cells: [{ i, w, h: w / x.shape, room }], h: w / x.shape, full: true, slide: x.strip && w / x.shape < s.ink.least && x.cap > w * (w / x.shape < THIN ? 1 : 1.02) } }
      if (!r) break
      if (!r.full) { const h = Math.min(want * 1.12, most); r = { ...r, cells: r.cells.map((c) => cellAt(all[c.i], c.i, h, s.words)), h } }
      const off = Math.log(r.h / want), empty = r.full ? 0 : 1 - Math.min(1, long(r.cells, s.gap) / room)
      const cost = best[i] + 0.1 + off * off * 4 + 3 * uneven(r.cells, r.h) + (r.full ? 0 : 2) + empty * empty * 8 + apart(all, i, j) + Math.min(12, across(all, i, j, other) / s.across)
      if (cost < best[j]) { best[j] = cost; cut[j] = i; made[j] = r.slide ? { kind: 'slide', cells: [slideCell(all[i], i, room, s.ink.least)], full: true } : { kind, cells: r.cells, full: r.full } }
    }
  }
  const out: Line[] = []
  for (let j = n; j > 0; j = cut[j]) out.unshift(made[j]!)
  return { cost: best[n], rows: out }
}
/** Newest first. Only two from the same year may trade places, when the rows come out fuller for it. */
function rows(all: Shape[], room: number, s: Sizes, kind: 'pics' | 'ink', other: number[]): Line[] {
  let order = all.map((_, i) => i), got = breakUp(all, room, s, kind, other), least = got.cost
  for (let pass = 0, better = true; better && pass < 4; pass++) {
    better = false
    for (let i = 0; i < all.length - 1; i++) for (let j = i + 1; j < Math.min(all.length, i + 5); j++) {
      if ((all[order[i]].year ?? null) !== (all[order[j]].year ?? null)) continue
      const next = [...order]; [next[i], next[j]] = [next[j], next[i]]
      const list = next.map((k) => all[k]), now = breakUp(list, room, s, kind, other)
      if (now.cost < least - 0.01) { least = now.cost; got = now; order = next; better = true }
    }
  }
  return got.rows.map((r) => renumber(r, (i) => order[i]))
}
/** One kind of picture, a few at a time. What's left over at the end of one batch starts the next, so only the last row can stop short. */
function run(all: Shape[], pick: number[], room: number, s: Sizes, kind: 'pics' | 'ink', other: number[] = []): Line[] {
  const out: Line[] = []
  let left: number[] = [], at = 0
  while (at < pick.length || left.length) {
    const end = pick.length - at <= AT_ONCE * 1.5 ? pick.length : at + AT_ONCE, batch = [...left, ...pick.slice(at, end)]
    const got = rows(batch.map((i) => all[i]), room, s, kind, other).map((r) => renumber(r, (i) => batch[i]))
    left = []; at = end
    // Only from the end. A short row further up keeps its place, or it would come out under something older.
    if (at < pick.length) while (got.length && !got[got.length - 1].full) left.unshift(...got.pop()!.cells.map((c) => c.i))
    out.push(...got)
    if (at >= pick.length) break
  }
  return out
}
/** Where a row belongs in time: its newest year. So the first print of each row is never newer than the one above it. Those without a year come last. */
const when = (all: Shape[], r: Line) => Math.max(...r.cells.map((c) => all[c.i].year ?? -Infinity))

/** Wide pictures in stretches of time, with more than a generation of nothing between one stretch and the next. */
function spells(all: Shape[], wide: number[]): number[][] {
  const out: number[][] = []
  for (const i of wide) { const last = out.at(-1), y = last && all[last.at(-1)!].year; if (last && (y ?? null) === null === ((all[i].year ?? null) === null) && Math.abs((y ?? 0) - (all[i].year ?? 0)) <= 25) last.push(i); else out.push([i]) }
  return out
}

/** What hangs first. A gravestone never opens a wall, and on an upright phone the newest photo of somebody has a row to itself. */
function opening(all: Shape[], room: number, s: Sizes): Line[] {
  const own = (i: number) => lay([{ ...all[i], lead: undefined }], room, s).map((r) => renumber(r, () => i))
  const leads = all.map((_, i) => i).filter((i) => all[i].lead).sort((a, b) => all[a].lead!.n - all[b].lead!.n)
  if (leads.length) return leads.flatMap((i) => { const { part } = all[i].lead!, w = Math.min(room - 2 * EDGE, all[i].cap), h = w / all[i].shape; return part ? [{ kind: 'pics', full: true, cells: [{ i, w, h, room, part: [part[0] * h, part[1] * h] }] }] : own(i) })
  if (all[0]?.stone) { const i = all.findIndex((x) => !x.stone); return i < 0 ? [] : own(i) }
  const x = all[0], w = room - 2 * EDGE
  return x?.face && !x.strip && room < PHONE_ROOM && x.shape >= ALONE && x.cap >= w ? [{ kind: 'pics', full: true, cells: [{ i: 0, w, h: w / x.shape, room }] }] : []
}

/** A phone's whole wall: what it opens on, then everything else, newest first. */
export function layPhone(all: Shape[], room: number, s = sizesFor(room)): Row[] {
  const first = opening(all, room, s), used = new Set(first.flatMap((r) => r.cells.map((c) => c.i))), rest = all.map((_, i) => i).filter((i) => !used.has(i))
  return [...first, ...lay(rest.map((i) => all[i]), room, s).map((r) => renumber(r, (i) => rest[i]))].map((r) => { const y = when(all, r); return { cols: r.cells.map((c) => [c]), full: r.full, year: y === -Infinity ? null : y, ...(r.kind === 'slide' && { slide: true }) } })
}
/** Newest first: rows of pictures and rows of writing, each in its place in time. */
function lay(all: Shape[], room: number, s: Sizes): Line[] {
  const slide = room < PHONE_ROOM
  // A row of writing keeps to its own time. Wide pictures too few to fill one there hang with the rest, and so do one or two in a small collection.
  const wide = all.map((_, i) => i).filter((i) => all[i].strip), few = wide.length < 4 && wide.length < all.length / 4 && wide.every((i) => all[i].shape < 5)
  const fills = (g: number[]) => g.reduce((n, i) => n + Math.min(all[i].shape * s.ink.most, all[i].cap) + 2 * EDGE + s.gap, -s.gap) >= room
  const lines = slide || few ? [] : spells(all, wide).filter(fills), inLines = new Set(slide ? wide : lines.flat())
  const pick = all.map((_, i) => i).filter((i) => !inLines.has(i))
  const yearsOf = (g: number[]) => [...new Set(g.map((i) => all[i].year).filter((y): y is number => typeof y === 'number'))]
  const ink: Line[] = slide ? wide.map((i) => ({ kind: 'slide', cells: [slideCell(all[i], i, room, windowTall(all[i], room, s))], full: true })) : lines.flatMap((g) => run(all, g, room, s, 'ink', yearsOf(pick)))
  return [...run(all, pick, room, s, 'pics', yearsOf(slide ? wide : lines.flat())), ...ink].map((r) => ({ r, y: when(all, r) })).sort((a, b) => b.y - a.y || 0).map(({ r }) => r)
}
/** How tall a strip stands on a phone. One that nearly fits shows whole, a little lower, since a window that hides only its end would cut its last words in half. */
function windowTall(x: Shape, room: number, s: Sizes) {
  const w = room - 2 * EDGE, whole = w / x.shape, tall = Math.max(THIN, Math.min(SLIDE, (4 * room) / x.shape))
  return whole >= s.ink.least || 1 - w / Math.min(tall * x.shape, x.cap) < HIDES ? whole : tall
}
/** A window as wide as the row onto a strip that's tall enough to read. `w` is the whole strip's width, and `room` the window's. */
function slideCell(x: Shape, i: number, room: number, tall: number): Cell { const w = Math.min(Math.max(tall * x.shape, room - 2 * EDGE), x.cap); return { i, w, h: w / x.shape, room: Math.min(room, w + 2 * EDGE) } }
