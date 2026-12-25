import type { Cell, Row, Shape } from './layout.ts'
import { COLUMNS, EDGE, STANDS } from './look.ts'

/** The sizes of the wall that's being laid out right now. */
let C: typeof COLUMNS = COLUMNS

/** A picture on its way into the wall: what `Shape` says, with the numbers this asks for over and over worked out once. */
interface Item { i: number; x: Shape; cap: number; per: number; strip: boolean; stacks: boolean; words(w: number): number }
type Col = Item[]
interface Try { cols: Col[]; ws: number[]; h: number; full: boolean; sum: number; k: number }

const WHITE = 2 * EDGE
/** How tall a column is this wide. Between two in a column are the first one's words. */
function tall(c: Col, w: number): number {
  let h = WHITE
  for (let i = 0; i < c.length; i++) { const x = c[i], inside = w - WHITE; h += inside <= x.cap ? inside * x.per : x.cap * x.per + inside - x.cap; if (i < c.length - 1) h += x.words(w) + WHITE }
  return h
}
/** How wide a column is when it stands `h` tall. */
function wide(c: Col, h: number, most: number): number {
  if (c.length === 1) { const { cap, per } = c[0], in1 = h - WHITE; return Math.max(C.narrow, Math.min(most, (in1 <= cap * per ? in1 / per : cap + in1 - cap * per) + WHITE)) }
  if (tall(c, most) <= h) return most
  let a = C.narrow, b = most
  if (tall(c, a) >= h) return a
  // The pictures grow evenly with the width and the words shrink a line at a time, so a straight guess lands in two or three.
  for (let n = 0; n < 12 && b - a > 0.05; n++) {
    let per = 0; const m = (a + b) / 2, t = tall(c, m); for (const x of c) per += m - WHITE < x.cap ? x.per : 1
    if (t > h) b = m; else a = m
    const g = m + (h - t) / (per || 1); if (g <= a || g >= b) continue
    if (tall(c, g) > h) b = g; else a = g
    const near = g + (b === g ? -0.03 : 0.03); if (near > a && near < b) { if (tall(c, near) > h) b = near; else a = near }
  }
  return a
}
/** The one height at which these columns fill the row. Null when they're too wide even at the least. `limit` is the cost it has to beat, and one that can't is given up early. */
function solve(cols: Col[], room: number, limit: number): Try | null {
  const gaps = C.gap * (cols.length - 1), free = room - gaps, most = cols.map(() => free), sum = (h: number) => { let n = 0; for (let i = 0; i < cols.length; i++) n += wide(cols[i], h, most[i]); return n }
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
  t.k = cost(t, room)
  // One alone may stop short of the edge instead, when it would need too much white to get there.
  if (cols.length === 1 && cols[0].length === 1) { const { cap, per } = cols[0][0], w = Math.max(C.narrow, Math.min(cap, C.want / per) + WHITE); if (w < free) { const own: Try = { cols, ws: [w], h: tall(cols[0], w), full: false, sum: w, k: 0 }; own.k = cost(own, room); if (own.k < t.k) return own } }
  return t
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
    const miss = (top - hs[i]) / top; if (miss > 0.015) k += 3 + 90 * miss * miss + (miss * top * ws[i] > 20000 ? 6 : 0)
    for (const { x, cap, per, strip } of c) {
      const inside = ws[i] - WHITE, w = Math.min(inside, cap), h = w * per, mat = (inside - w) / 2
      // A little more white around a small one looks meant. A lot of it is a hole with a border.
      if (mat > 1) k += 0.1 + (mat / 26) ** 2 + Math.min(C.pale, (Math.max(0, mat - C.white) / 4) ** 2) + 16 * (1 - (w * h) / ((w + 2 * mat) * (h + 2 * mat))) ** 2
      if (strip) { const least = Math.min(C.thin, cap * per, (room - WHITE) * per); if (h < least - 0.5) k += 25 + 4 * (least - h); else if (h < 72) k += (72 - h) * 0.06; if (w / cap < 0.33 && h < 80) k += 0.3 }
      else { const least = Math.min(C.small, cap * per * 0.98); if (h < least) k += 2 + ((least - h) / 20) ** 2; if (x.face && h < C.face && cap * per > C.face) k += 1.5 }
      if (typeof x.year === 'number') { newest = Math.max(newest, x.year); oldest = Math.min(oldest, x.year) }
    }
  })
  return k + (Math.max(0, newest - oldest - 20) / 30) ** 2
}
/** Every way to put n pictures in 1 to 6 columns of 1 to 3, by how many go in each. */
const SPLITS = Array.from({ length: COLUMNS.most + 1 }, (_, n) => {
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
/** Every way to put these among those, with each of the two in its own order. */
const mixed = <T,>(a: T[], b: T[]): T[][] => (!a.length || !b.length ? [[...a, ...b]] : [...mixed(a.slice(1), b).map((p) => [a[0], ...p]), ...mixed(a, b.slice(1)).map((p) => [b[0], ...p])])
/** The first row is what everybody sees first, so it's the best one the newest few can make. With a face among them it's a face first, and stones and records last. Null when none of them makes a good one. */
function opening(all: Item[], room: number): { t: Try; n: number } | null {
  let b: { t: Try; n: number; k: number } | null = null
  const faces = all.some(({ x }) => x.face), one = ({ x }: Item) => (faces ? !!x.face : x.shape < C.stacks)
  for (let n = 2; n <= Math.min(faces ? 5 : 7, all.length); n++) for (const p of mixed(all.slice(0, n).filter(one), all.slice(0, n).filter((x) => !one(x)))) {
    if (faces && !p[0].x.face) continue
    const extra = !faces ? 0 : p.reduce((s, { x }, i) => s + (x.face ? i * 0.15 : 0) - (x.stone ? i * 0.1 : 0), 0) + (p.filter(({ x }) => x.face).length < 2 ? 1 : 0)
    const t = best(p, room, b ? b.k - extra : faces ? Infinity : C.short); if (!t?.full) continue
    const k = t.k + extra + Math.abs(Math.log(t.h / C.first)) * 2; if (!b || k < b.k) b = { t, n, k }
  }
  return b
}

/** The cheapest rows for these, in this order. Null when they cost `most` or more. */
function rowsOf(all: Item[], ask: (x: Item[], limit: number) => Try | null, most = Infinity): { rows: Try[]; k: number } | null {
  const n = all.length, sum = [0, ...Array<number>(n).fill(Infinity)], cut: number[] = [], got: Try[] = []
  for (let i = 0; i < n; i++) for (let j = i + 1; j <= Math.min(n, i + C.most); j++) { const t = ask(all.slice(i, j), Math.min(most, sum[j]) - sum[i]); if (t && sum[i] + t.k < Math.min(most, sum[j])) { sum[j] = sum[i] + t.k; cut[j] = i; got[j] = t } }
  if (sum[n] === Infinity) return null
  const rows: Try[] = []; for (let j = n; j > 0; j = cut[j]) rows.unshift(got[j])
  return { rows, k: sum[n] }
}
/** Whether the years still run down the wall. In one row they may stand in any order, and a row may hold something a few years older than what's in the next. */
function runs(rows: Try[]): boolean {
  let least = Infinity
  for (const t of rows) {
    let low = Infinity, high = -Infinity; for (const c of t.cols) for (const { x } of c) if (typeof x.year === 'number') { low = Math.min(low, x.year); high = Math.max(high, x.year) }
    if (high > least + C.trade) return false
    least = Math.min(least, low)
  }
  return true
}
/** Rows where a few pictures from nearly the same time have traded places, when that leaves less white and evener rows. */
function trade(all: Item[], room: number): Try[] {
  // The same few are asked for again and again, so a row is worked out once. So is how much it costs at least, when it cost too much.
  const had = new Map<string, Try | number>(), ask = (x: Item[], limit: number) => {
    let key = ''; for (const y of x) key += `${y.i} `
    const was = had.get(key); if (typeof was === 'object') return was
    if (was !== undefined && was >= limit) return null
    const t = best(x, room, limit); had.set(key, t ?? limit); return t
  }
  let { rows } = rowsOf(all, ask)!
  const keyOf = (all: Try[]) => all.flatMap((t) => t.cols.flat().map((x) => x.i)).join(), tried = new Set<string>()
  for (let left = C.tries; left > 0;) {
    // The worst row that hasn't been tried with these neighbors. A really bad one is tried again with two rows on each side.
    const around = (i: number, by: number) => rows.slice(Math.max(0, i - by), i + by + 1), known = (i: number, by: number) => tried.has(`${i} ${by} ${keyOf(around(i, by))}`)
    let at = -1, by = 1; rows.forEach((t, i) => { if (t.k > C.fine && (at < 0 || t.k > rows[at].k)) for (const n of t.k > C.awful ? [1, 2] : [1]) if (!known(i, n)) { at = i; by = n; break } }); if (at < 0) break
    const now = around(at, by), from = Math.max(0, at - by), to = from + now.length, list = now.flatMap((t) => t.cols.flat()), k = now.reduce((n, t) => n + t.k, 0); tried.add(`${at} ${by} ${keyOf(now)}`)
    let win: { rows: Try[]; k: number } | null = null
    for (let a = 0; a < list.length && left > 0; a++) for (let b = Math.max(0, a - C.reach); b < Math.min(list.length, a + C.reach + 1) && left > 0; b++) {
      if (a === b || a === b + 1) continue
      const next = [...list], [x] = next.splice(a, 1); next.splice(b, 0, x)
      left--; const t = rowsOf(next, ask, (win?.k ?? k) - 0.2); if (t && runs(t.rows)) win = t
    }
    if (win) rows = [...rows.slice(0, from), ...win.rows, ...rows.slice(to)]
  }
  return rows
}

/** The wall on a computer: one kind of row, from the left edge to the right edge, all the way down. Newest first, read left to right, and top to
 *  bottom in a column. All the rows are chosen together, since a good one here can leave a bad one under it. */
export function layColumns(shapes: Shape[], room: number, sizes = COLUMNS): Row[] {
  C = sizes
  const items = shapes.map((x, i): Item => ({ i, x, cap: x.cap, per: 1 / x.shape, strip: x.strip, stacks: x.shape >= C.stacks || x.cap / x.shape < STANDS + 1, words: x.words ?? (() => C.words) }))
  const first = opening(items, room), rest = first ? items.slice(first.n) : items, out = trade(rest, room)
  if (first) out.unshift(first.t)
  const rows = out.map(({ cols, ws, full }): Row => {
    // A column can't be narrower than its words, so a tall print in one can stand above its row. It comes down to it, with a little wall beside it.
    const hs = cols.map((c, n) => tall(c, ws[n])), slim = (n: number) => cols[n].length === 1 && ws[n] <= C.narrow + 0.01, rest = Math.max(0, ...hs.filter((_, n) => !slim(n)))
    const down = (n: number, w: number, per: number) => (slim(n) && hs[n] > rest && rest > hs[n] * 0.8 ? Math.min(w, (rest - WHITE) / per) : w)
    const years = cols.flat().map(({ x }) => x.year).filter((y): y is number => typeof y === 'number')
    return { full, year: years.length ? Math.max(...years) : null, cols: cols.map((c, n) => c.map(({ i, cap, per, words }): Cell => { const at = Math.min(ws[n] - WHITE, cap), mat = (ws[n] - WHITE - at) / 2, w = down(n, at, per); return { i, w, h: w * per, room: ws[n], words: words(ws[n]), ...(mat > 0.5 && { mat }) } })) }
  })
  // A row can hold something a few years newer than the row above, so a row counts from the newest thing in it or under it, and the list of years stays in order.
  for (let n = rows.length - 2; n >= 0; n--) { const under = rows[n + 1].year; if (typeof under === 'number') rows[n].year = Math.max(rows[n].year ?? under, under) }
  return rows
}
