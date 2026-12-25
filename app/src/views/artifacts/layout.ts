import { AT_ONCE, EDGE, PHONE, PHONE_ROOM, SLIDE, THIN, WIDE, type Sizes } from './look.ts'

/** What the layout needs to know about a picture, and nothing else. `cap` is the widest it may be. */
export interface Shape { shape: number; strip: boolean; cap: number; year?: number | null; /** A gravestone, which never opens a wall */ stone?: boolean; /** A photo of somebody, which opens one when there is one */ face?: boolean }
/** The picture itself is `w` by `h`. `room` is the width its print and its words take together. */
export interface Cell { i: number; w: number; h: number; room: number }
export interface Row { kind: 'pics' | 'ink' | 'slide'; cells: Cell[]; /** from edge to edge */ full: boolean; /** its newest year */ year?: number | null }

export const sizesFor = (room: number): Sizes => (room < PHONE_ROOM ? PHONE : WIDE)

const cellAt = (x: Shape, i: number, h: number, words: number): Cell => { const w = Math.min(x.shape * h, x.cap); return { i, w, h: w / x.shape, room: Math.max(w + 2 * EDGE, words) } }
export const total = (cells: Cell[], gap: number) => cells.reduce((n, c) => n + c.room, 0) + gap * (cells.length - 1)

/** The height at which these fill the row exactly. Null when they're too wide even at the least, and `full` is false when they can't reach the edge. */
function fill(all: Shape[], from: number, to: number, room: number, s: Sizes, least: number, most: number): { cells: Cell[]; h: number; full: boolean; slide?: boolean } | null {
  const at = (h: number) => { const c: Cell[] = []; for (let i = from; i < to; i++) c.push(cellAt(all[i], i, h, s.words)); return c }
  if (total(at(least), s.gap) > room + 0.01) return null
  if (total(at(most), s.gap) < room - 0.01) return { cells: at(most), h: most, full: false }
  let a = least, b = most
  for (let n = 0; n < 30; n++) { const m = (a + b) / 2; if (total(at(m), s.gap) > room) b = m; else a = m }
  return { cells: at(a), h: a, full: true }
}
/** Small scans stand lower than the rest of their row. A little is fine, and a lot looks like a missing tooth, a bit less so at the end. */
const uneven = (c: Cell[], h: number) => c.reduce((n, x, i) => n + (1 - Math.min(1, x.h / h)) ** 2 * (i && i === c.length - 1 ? 0.8 : 1), 0)

/** A notice from 1922 has no business beside a gravestone from 2011, even when it fills the row. */
const apart = (all: Shape[], from: number, to: number) => { let a = Infinity, b = -Infinity; for (let i = from; i < to; i++) { const y = all[i].year; if (typeof y === 'number') { a = Math.min(a, y); b = Math.max(b, y) } } return (Math.max(0, b - a - 20) / 30) ** 2 }

/** How far this row reaches past rows of the other kind, in years. Whatever it reaches past comes under it, so a reader would see the years go back up. */
const across = (all: Shape[], from: number, to: number, other: number[]) => { const a = all[from].year, b = all[to - 1].year; return typeof a === 'number' && typeof b === 'number' ? other.reduce((n, y) => n + (y < a && y > b ? y - b : 0), 0) : 0 }

/** Breaks a list into rows the way a good typesetter breaks a paragraph: by looking at all of them, not one row at a time. */
function breakUp(all: Shape[], room: number, s: Sizes, kind: 'pics' | 'ink', other: number[]): { cost: number; rows: Row[] } {
  const n = all.length; if (!n) return { cost: 0, rows: [] }
  const { want, least, most } = kind === 'ink' ? s.ink : s.pic
  const best = [0, ...Array<number>(n).fill(Infinity)], cut = Array<number>(n + 1).fill(0), made = Array<Row | null>(n + 1).fill(null)
  for (let i = 0; i < n; i++) {
    if (best[i] === Infinity) continue
    for (let j = i + 1; j <= n; j++) {
      let r = fill(all, i, j, room, s, least, most)
      // One that's too wide even alone still gets its row, at the full width. A very long one would be a thread there, so it's a window onto it.
      if (!r && j === i + 1) { const x = all[i], w = Math.min(room - 2 * EDGE, x.cap); r = { cells: [{ i, w, h: w / x.shape, room }], h: w / x.shape, full: true, slide: x.strip && w / x.shape < s.ink.least && x.cap > w * (w / x.shape < THIN ? 1 : 1.02) } }
      if (!r) break
      if (!r.full) { const h = Math.min(want * 1.12, most); r = { ...r, cells: r.cells.map((c) => cellAt(all[c.i], c.i, h, s.words)), h } }
      const off = Math.log(r.h / want), empty = r.full ? 0 : 1 - Math.min(1, total(r.cells, s.gap) / room)
      const cost = best[i] + 0.1 + off * off * 4 + 3 * uneven(r.cells, r.h) + (r.full ? 0 : 2) + empty * empty * 8 + apart(all, i, j) + Math.min(12, across(all, i, j, other) / s.across)
      if (cost < best[j]) { best[j] = cost; cut[j] = i; made[j] = r.slide ? { kind: 'slide', cells: [slideCell(all[i], i, room, s.ink.least)], full: true } : { kind, cells: r.cells, full: r.full } }
    }
  }
  const out: Row[] = []
  for (let j = n; j > 0; j = cut[j]) out.unshift(made[j]!)
  return { cost: best[n], rows: out }
}
/** Newest first. Only two from the same year may trade places, when the rows come out fuller for it. */
function rows(all: Shape[], room: number, s: Sizes, kind: 'pics' | 'ink', other: number[]): Row[] {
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
  return got.rows.map((r) => ({ ...r, cells: r.cells.map((c) => ({ ...c, i: order[c.i] })) }))
}
/** One kind of picture, a few at a time. What's left over at the end of one batch starts the next, so only the last row can stop short. */
function run(all: Shape[], pick: number[], room: number, s: Sizes, kind: 'pics' | 'ink', other: number[] = []): Row[] {
  const out: Row[] = []
  let left: number[] = [], at = 0
  while (at < pick.length || left.length) {
    const end = pick.length - at <= AT_ONCE * 1.5 ? pick.length : at + AT_ONCE, batch = [...left, ...pick.slice(at, end)]
    left = []; at = end
    const got = rows(batch.map((i) => all[i]), room, s, kind, other).map((r) => ({ ...r, cells: r.cells.map((c) => ({ ...c, i: batch[c.i] })) }))
    // Only from the end. A short row further up keeps its place, or it would come out under something older.
    if (at < pick.length) while (got.length && !got[got.length - 1].full) left.unshift(...got.pop()!.cells.map((c) => c.i))
    out.push(...got)
    if (at >= pick.length) break
  }
  return out
}
/** Where a row belongs in time: its newest year. So the first print of each row is never newer than the one above it. Those without a year come last. */
const when = (all: Shape[], r: Row) => Math.max(...r.cells.map((c) => all[c.i].year ?? -Infinity))

/** Wide pictures in stretches of time, with more than a generation of nothing between one stretch and the next. */
function spells(all: Shape[], wide: number[]): number[][] {
  const out: number[][] = []
  for (const i of wide) { const last = out.at(-1), y = last && all[last.at(-1)!].year; if (last && (y ?? null) === null === ((all[i].year ?? null) === null) && Math.abs((y ?? 0) - (all[i].year ?? 0)) <= 25) last.push(i); else out.push([i]) }
  return out
}

/** What hangs in the first row. The wall opens on faces, the newest ones, or with none on the newest record that isn't a gravestone, and on a
 *  computer they fill the row. A phone only steps in when a gravestone would be first. */
function opening(all: Shape[], room: number, s: Sizes): Row | null {
  const phone = room < PHONE_ROOM, faces = all.some((x) => x.face), may = all.map((_, i) => i).filter((i) => (faces ? all[i].face && !all[i].strip : !all[i].stone))
  if (!may.length || phone && !all[0].stone) return null
  const strip = all[may[0]].strip, from = may.filter((i) => all[i].strip === strip).slice(0, 8), shapes = from.map((i) => all[i]), size = strip ? s.ink : s.pic
  if (phone) return lay([shapes[0]], room, s).map((r) => ({ ...r, cells: r.cells.map((c) => ({ ...c, i: from[0] })) }))[0]
  let best: Row | null = null, least = Infinity
  for (let n = 1; n <= from.length; n++) {
    const r = fill(shapes, 0, n, room, s, strip ? size.least : size.least * 0.8, size.most); if (!r) break
    const cost = (r.full ? 0 : 10 + 100 * (1 - total(r.cells, s.gap) / room)) + Math.log(r.h / size.want) ** 2 * 4 + 3 * uneven(r.cells, r.h)
    if (cost < least) { least = cost; best = { kind: strip ? 'ink' : 'pics', cells: r.cells.map((c) => ({ ...c, i: from[c.i] })), full: r.full, year: all[from[0]].year ?? null } }
  }
  return best
}

/** The whole wall: the row it opens on, then everything else, newest first. */
export function layWall(all: Shape[], room: number, s = sizesFor(room)): Row[] {
  const first = opening(all, room, s); if (!first) return lay(all, room, s)
  const used = new Set(first.cells.map((c) => c.i)), rest = all.map((_, i) => i).filter((i) => !used.has(i))
  return [first, ...lay(rest.map((i) => all[i]), room, s).map((r) => ({ ...r, cells: r.cells.map((c) => ({ ...c, i: rest[c.i] })) }))]
}
/** Newest first: rows of pictures and rows of writing, each in its place in time. */
function lay(all: Shape[], room: number, s: Sizes): Row[] {
  const slide = room < PHONE_ROOM
  // A row of writing keeps to its own time. Wide pictures too few to fill one there hang with the rest, and so do one or two in a small collection.
  const wide = all.map((_, i) => i).filter((i) => all[i].strip), few = wide.length < 4 && wide.length < all.length / 4 && wide.every((i) => all[i].shape < 5)
  const fills = (g: number[]) => g.reduce((n, i) => n + Math.min(all[i].shape * s.ink.most, all[i].cap) + 2 * EDGE + s.gap, -s.gap) >= room
  const lines = slide ? [] : few ? [] : spells(all, wide).filter(fills), inLines = new Set(slide ? wide : lines.flat())
  const pick = all.map((_, i) => i).filter((i) => !inLines.has(i))
  const yearsOf = (g: number[]) => [...new Set(g.map((i) => all[i].year).filter((y): y is number => typeof y === 'number'))]
  const ink: Row[] = slide ? wide.map((i) => ({ kind: 'slide', cells: [slideCell(all[i], i, room, windowTall(all[i], room, s))], full: true })) : lines.flatMap((g) => run(all, g, room, s, 'ink', yearsOf(pick)))
  return [...run(all, pick, room, s, 'pics', yearsOf(slide ? wide : lines.flat())), ...ink].map((r) => ({ r, y: when(all, r) })).sort((a, b) => b.y - a.y || 0).map(({ r, y }) => ({ ...r, year: y === -Infinity ? null : y }))
}
/** How tall a strip stands on a phone. One that nearly fits shows whole, a little lower, since a window onto it would start or end inside a word. */
const windowTall = (x: Shape, room: number, s: Sizes) => { const whole = (room - 2 * EDGE) / x.shape; return whole >= s.ink.least ? whole : Math.max(THIN, Math.min(SLIDE, (4 * room) / x.shape)) }
/** A window as wide as the row onto a strip that's tall enough to read. `w` is the whole strip's width, and `room` the window's. */
function slideCell(x: Shape, i: number, room: number, tall: number): Cell { const w = Math.min(Math.max(tall * x.shape, room - 2 * EDGE), x.cap); return { i, w, h: w / x.shape, room: Math.min(room, w + 2 * EDGE) } }
