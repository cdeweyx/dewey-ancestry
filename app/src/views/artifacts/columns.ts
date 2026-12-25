import type { Cell, Row, Shape } from './layout.ts'
import { COLUMNS as C, EDGE } from './look.ts'

/** A picture on its way into the wall: what `Shape` says, with the numbers this asks for over and over worked out once. */
interface Item { i: number; x: Shape; cap: number; per: number; strip: boolean; stacks: boolean; words(w: number): number }
type Col = Item[]
interface Try { cols: Col[]; ws: number[]; h: number; full: boolean; sum: number; k: number }

const WHITE = 2 * EDGE
/** How tall a column is this wide. Between two in a column are the first one's words. */
function tall(c: Col, w: number): number {
  let h = WHITE
  for (let i = 0; i < c.length; i++) { h += Math.min(w - WHITE, c[i].cap) * c[i].per; if (i < c.length - 1) h += c[i].words(w) + WHITE }
  return h
}
const widest = (c: Col) => { let w = C.narrow; for (const x of c) w = Math.max(w, x.cap + WHITE); return w }
/** How wide a column is when it stands `h` tall. */
function wide(c: Col, h: number, most: number): number {
  if (c.length === 1) return Math.max(C.narrow, Math.min(most, (h - WHITE) / c[0].per + WHITE))
  if (tall(c, most) <= h) return most
  let a = C.narrow, b = most
  if (tall(c, a) >= h) return a
  // The pictures grow evenly with the width and the words shrink a line at a time, so a straight guess lands in two or three.
  for (let n = 0; n < 12 && b - a > 0.05; n++) {
    let per = 0; const m = (a + b) / 2, t = tall(c, m); for (const x of c) if (m - WHITE < x.cap) per += x.per
    if (t > h) b = m; else a = m
    const g = m + (h - t) / (per || 1); if (g <= a || g >= b) continue
    if (tall(c, g) > h) b = g; else a = g
    const near = g + (b === g ? -0.03 : 0.03); if (near > a && near < b) { if (tall(c, near) > h) b = near; else a = near }
  }
  return a
}
/** The one height at which these columns fill the row. Null when they're too wide even at the least. `limit` is the cost it has to beat, and one that can't is given up early. */
function solve(cols: Col[], room: number, limit: number): Try | null {
  const gaps = C.gap * (cols.length - 1), free = room - gaps, most = cols.map(widest), sum = (h: number) => { let n = 0; for (let i = 0; i < cols.length; i++) n += wide(cols[i], h, most[i]); return n }
  // The height alone already costs something, so a height too far from the best one can't win.
  const { want, k } = likes(cols), far = Math.exp(Math.sqrt(Math.max(0, limit - 0.1) / k)), low = Math.max(C.low, want / far - 6), high = Math.min(C.high, want * far + 1)
  if (low >= high) return null
  // One that's too wide for the row even at its lowest is as wide as the row.
  if (cols.length === 1 && wide(cols[0], C.low, most[0]) > room) { const t: Try = { cols, ws: [room], h: tall(cols[0], room), full: true, sum: room, k: 0 }; t.k = cost(t, room); return t }
  let a = low, b = high, fa = sum(a) - free, fb = sum(b) - free, full = true
  if (fa > 0.01) return null
  if (fb < 0) { if (high < C.high || limit < C.short) return null; a = b; full = false }
  else for (let i = 0; i < 24 && b - a > 0.001 && fa < -0.05; i++) { const m = i % 3 === 2 ? (a + b) / 2 : Math.min(b - 0.0004, Math.max(a + 0.0004, a - (fa * (b - a)) / (fb - fa || 1))), f = sum(m) - free; if (f > 0) { b = m; fb = f } else { a = m; fa = f } }
  const ws = cols.map((c, i) => wide(c, a, most[i])); let all = ws.reduce((x, y) => x + y, 0) + gaps
  // A title that turns a line sooner can make a column jump past the edge. It takes a width between, and stands a few pixels off the others.
  if (full && room - all > 0.3) { const up = cols.map((c, i) => wide(c, b, most[i])), more = up.reduce((x, y) => x + y, 0) + gaps - all; if (more > 0) { const part = Math.min(1, (room - all) / more); ws.forEach((w, i) => { ws[i] = w + (up[i] - w) * part }); all += more * part } }
  const t: Try = { cols, ws, h: a, full, sum: all, k: 0 }
  t.k = cost(t, room); return t
}
/** The height a row aims for, and how much it minds missing it. A row of strips side by side is a low one. */
const likes = (cols: Col[]) => (cols.every((c) => c.length === 1 && c[0].strip) ? { want: C.strips, k: 2.5 } : { want: C.want, k: 4 })
/** What a row costs. Lower is better, and stopping short of the edge costs the most. */
function cost({ cols, ws, full, sum }: Try, room: number): number {
  const { want, k: minds } = likes(cols), hs = cols.map((c, i) => tall(c, ws[i])), top = Math.max(...hs)
  let k = 0.1 + Math.log(top / want) ** 2 * minds, newest = -Infinity, oldest = Infinity
  if (!full) k += C.short + 60 * (1 - sum / room)
  cols.forEach((c, i) => {
    // A small one that can't come up to the rest of its row.
    const miss = (top - hs[i]) / top; if (miss > 0.04) k += 1.5 + 20 * miss * miss + (miss * top * ws[i] > 20000 ? 6 : 0)
    for (const { x, cap, per, strip } of c) {
      const w = Math.min(ws[i] - WHITE, cap), h = w * per, share = w / (ws[i] - WHITE)
      if (share < 0.97) k += c.length > 1 ? 0.5 + 4 * (1 - share) : ws[i] <= C.narrow + 1 ? 0.1 : 2 * (1 - share)
      if (strip) { const least = Math.min(C.thin, (room - WHITE) * per); if (h < least - 0.5) k += 25 + 4 * (least - h); else if (h < 72) k += (72 - h) * 0.06; if (w / cap < 0.33 && h < 80) k += 0.3 }
      else { const least = Math.min(C.small, cap * per * 0.98); if (h < least) k += 2 + ((least - h) / 20) ** 2; if (x.face && h < C.face && cap * per > C.face) k += 1.5 }
      if (typeof x.year === 'number') { newest = Math.max(newest, x.year); oldest = Math.min(oldest, x.year) }
    }
  })
  return k + (Math.max(0, newest - oldest - 20) / 30) ** 2
}
/** Every way to put n pictures in 1 to 6 columns of 1 to 3, by how many go in each. */
const SPLITS = Array.from({ length: C.most + 1 }, (_, n) => {
  const out: number[][] = [], add = (left: number, had: number[]) => { if (!left) out.push(had); else if (had.length < 6) for (let k = 1; k <= Math.min(3, left); k++) add(left - k, [...had, k]) }
  if (n) add(n, []); return out
})
/** The best row these make, in this order, when it costs less than `limit`. */
function best(all: Item[], room: number, limit: number): Try | null {
  let b: Try | null = null
  next: for (const split of SPLITS[all.length]) {
    const cols: Col[] = []; let at = 0
    for (const n of split) { const c = all.slice(at, at += n); if (n > 1 && !c.every((x) => x.stacks)) continue next; cols.push(c) }
    const t = solve(cols, room, b?.k ?? limit); if (t && t.k < (b?.k ?? limit)) b = t
  }
  return b
}
const orders = <T,>(a: T[]): T[][] => (a.length < 2 ? [a] : a.flatMap((x, i) => orders([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])))
/** The first row is the newest two to five with a face first, and its stones and records last. Null when there's no face among them. */
function opening(all: Item[], room: number): { t: Try; n: number } | null {
  let b: { t: Try; n: number; k: number } | null = null
  for (let n = 2; n <= Math.min(5, all.length); n++) for (const p of orders(all.slice(0, n))) {
    if (!p[0].x.face) continue
    const extra = p.reduce((s, { x }, i) => s + (x.face ? i * 0.15 : 0) - (x.stone ? i * 0.1 : 0), 0) + (p.filter(({ x }) => x.face).length < 2 ? 1 : 0)
    const t = best(p, room, b ? b.k - extra : Infinity); if (!t?.full) continue
    const k = t.k + extra + Math.abs(Math.log(t.h / 330)) * 2; if (!b || k < b.k) b = { t, n, k }
  }
  return b
}

/** The wall on a computer: one kind of row, from the left edge to the right edge, all the way down. Newest first, read left to right, and top to
 *  bottom in a column. All the rows are chosen together, since a good one here can leave a bad one under it. */
export function layColumns(shapes: Shape[], room: number): Row[] {
  const items = shapes.map((x, i): Item => ({ i, x, cap: x.cap, per: 1 / x.shape, strip: x.strip, stacks: x.shape >= C.stacks, words: x.words ?? (() => C.words) }))
  const first = opening(items, room), rest = first ? items.slice(first.n) : items, n = rest.length
  const sum = [0, ...Array<number>(n).fill(Infinity)], cut: number[] = [], got: Try[] = []
  for (let i = 0; i < n; i++) for (let j = i + 1; j <= Math.min(n, i + C.most); j++) { const t = best(rest.slice(i, j), room, sum[j] - sum[i]); if (t) { sum[j] = sum[i] + t.k; cut[j] = i; got[j] = t } }
  const out: Try[] = []; for (let j = n; j > 0; j = cut[j]) out.unshift(got[j])
  if (first) out.unshift(first.t)
  return out.map(({ cols, ws, full }): Row => {
    const years = cols.flat().map(({ x }) => x.year).filter((y): y is number => typeof y === 'number')
    return { full, year: years.length ? Math.max(...years) : null, cols: cols.map((c, n) => c.map(({ i, cap, per, words }): Cell => { const w = Math.min(ws[n] - WHITE, cap); return { i, w, h: w * per, room: ws[n], words: words(ws[n]) } })) }
  })
}
