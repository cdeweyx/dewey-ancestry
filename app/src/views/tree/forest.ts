// The forest: everybody older than the last row of names, packed so no line ever crosses another.
import type { Slot } from './kin.ts'
import { look } from './look.ts'

export interface Leaf { slot: Slot; x: number; y: number; stem: number; many: number }
export interface Again { kid: Slot; parent: Slot; /** the brother or sister whose lines this one joins */ beside: Slot | null }
export interface Branch { root: Slot; leaves: Leaf[]; /** the left and right edge at each height, measured from the root */ lo: Float64Array; hi: Float64Array; again: Again[] }

const NONE = 1e9
/** How far above somebody their two lines part. */
export const STEM = 1.5
/** Everybody out here is a dot from afar. Whoever has a picture shows it once you're close enough for their name. */
export const markOf = (_: Slot) => look.forestDot
/** The parents this drawing goes on to. Somebody who's already in it isn't drawn twice. */
export const ups = (s: Slot) => [s.left, s.right].filter((p): p is Slot => !!p && !s.again && (!p.again || p.own))
export function countUp(s: Slot, seen = new Set<string>()): number { if (s.again) return 0; let n = 0; for (const p of [s.left, s.right]) if (p && !seen.has(p.person.id)) { seen.add(p.person.id); n += 1 + countUp(p, seen) } return n }

/**
 * Heights go by the year somebody was born, so a line that goes back farther stands taller. Nobody is ever level with their own child.
 * `top` is the height there is, and everything is squeezed to fit it.
 */
export function heights(roots: Slot[], height: number): { y: Map<Slot, number>; at(year: number): number; /** how much height a century gets. Under 16 there's no use in a scale */ century: number; first: number; last: number } {
  const all: Slot[] = [], year = new Map<Slot, number>()
  const walk = (s: Slot, was: number) => {
    const b = s.person.born?.year, kids = ups(s).flatMap((p) => p.person.born?.year ?? [])
    const mine = b ?? (kids.length ? Math.round((was + Math.max(...kids)) / 2) : was - 30)
    year.set(s, mine); all.push(s)
    for (const p of ups(s)) walk(p, mine)
  }
  for (const r of roots) for (const p of ups(r)) walk(p, r.person.born?.year ?? 1880)
  if (!all.length) return { y: new Map(), at: () => 0, century: 0, first: 0, last: 0 }
  const last = Math.max(...year.values()), first = Math.min(...year.values())
  const deep = (s: Slot): number => Math.max(0, ...ups(s).map((p) => 1 + deep(p)))
  const most = Math.max(...roots.map(deep)), least = Math.min(9, (height - 10) / Math.max(1, most - 1))
  const place = (k: number) => {
    const y = new Map<Slot, number>()
    const put = (s: Slot, under: number) => { const v = Math.max(under + least, 6 + (last - year.get(s)!) * k); y.set(s, v); for (const p of ups(s)) put(p, v) }
    for (const r of roots) for (const p of ups(r)) put(p, 6 - least)
    return { y, top: Math.max(...y.values()) }
  }
  let lo = 0, hi = Math.min(1.1, height / Math.max(1, last - first))
  if (place(hi).top > height) for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (place(m).top > height) hi = m; else lo = m } else lo = hi
  return { y: place(lo).y, at: (v) => 6 + (last - v) * lo, century: lo * 100, first, last }
}

/** The curve from somebody up to one parent, as points: straight up out of the child, and straight up into the parent. */
export function curve(x0: number, y0: number, x1: number, y1: number, n = 14): [number, number][] {
  const h = (y1 - y0) * 0.55, out: [number, number][] = []
  for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; out.push([s * s * s * x0 + 3 * s * s * t * x0 + 3 * s * t * t * x1 + t * t * t * x1, s * s * s * y0 + 3 * s * s * t * (y0 + h) + 3 * s * t * t * (y1 - h) + t * t * t * y1]) }
  return out
}

/** One branch, from its root up. `gap` is how much room each line gets. */
export function grow(root: Slot, y: Map<Slot, number>, height: number, gap: number): Branch {
  const bins = Math.ceil(height) + 4, leaves: Leaf[] = [], again: Again[] = []
  type Part = { lo: Float64Array; hi: Float64Array; items: Leaf[] }
  const empty = (): Part => ({ lo: new Float64Array(bins).fill(NONE), hi: new Float64Array(bins).fill(-NONE), items: [] })
  const mark = (p: Part, x0: number, x1: number, y0: number, y1: number) => { for (let i = Math.max(0, Math.floor(Math.min(y0, y1))); i <= Math.min(bins - 1, Math.ceil(Math.max(y0, y1))); i++) { p.lo[i] = Math.min(p.lo[i], x0); p.hi[i] = Math.max(p.hi[i], x1) } }
  const line = (p: Part, pts: [number, number][]) => { for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]]; const n = Math.max(1, Math.ceil(Math.abs(b[1] - a[1]))); for (let j = 0; j <= n; j++) { const t = j / n, x = a[0] + (b[0] - a[0]) * t, v = a[1] + (b[1] - a[1]) * t; mark(p, x, x, v, v) } } }
  const clear = (p: Part, pts: [number, number][], side: 1 | -1) => { let need = 0; for (const [x, v] of pts) for (const i of [Math.floor(v), Math.ceil(v)]) { if (i < 0 || i >= bins) continue; const e = side > 0 ? p.hi[i] : p.lo[i]; if (Math.abs(e) < NONE) need = Math.max(need, side > 0 ? e + gap * 0.5 - x : x - (e - gap * 0.5)) } return need }
  const shift = (p: Part, d: number) => { for (let i = 0; i < bins; i++) { if (p.lo[i] < NONE) p.lo[i] += d; if (p.hi[i] > -NONE) p.hi[i] += d } for (const l of p.items) l.x += d; return p }

  /** Everything above somebody, with them at 0. `foot` is where their two lines part. */
  const above = (s: Slot, foot: number): Part => {
    const both = [s.left, s.right].filter((p): p is Slot => !!p), here = ups(s)
    const twice = both.filter((p) => p.again && !p.own)
    if (twice.length && !s.again) {
      const kid = here.length ? null : twice[0].person
      if (kid) again.push({ kid: s, parent: twice[0], beside: null }); else for (const p of twice) again.push({ kid: s, parent: p, beside: null })
    }
    if (!here.length) return empty()
    const parts = here.map((p) => {
      const v = y.get(p)!, r = markOf(p), stem = STEM
      const part = above(p, v + r + stem)
      mark(part, -r, r, v - r, v + r); mark(part, 0, 0, v, v + r + stem)
      part.items.push({ slot: p, x: 0, y: v, stem, many: 1 + countUp(p) })
      return part
    })
    if (parts.length === 1) { const p = parts[0]; line(p, curve(0, foot, 0, y.get(here[0])!)); return p }
    const [a, b] = parts, ya = y.get(here[0])!, yb = y.get(here[1])!
    // Each parent's own column is kept clear all the way down, so there's always a way through.
    const aa = { ...a, lo: a.lo.slice(), hi: a.hi.slice() }, bb = { ...b, lo: b.lo.slice(), hi: b.hi.slice() }
    mark(aa, 0, 0, foot, ya); mark(bb, 0, 0, foot, yb)
    let d = gap; for (let i = 0; i < bins; i++) if (aa.hi[i] > -NONE && bb.lo[i] < NONE) d = Math.max(d, aa.hi[i] - bb.lo[i] + gap)
    let c = d / 2
    for (let n = 0; n < 40; n++) {
      // a stands at 0, b at d, and their child at c
      const needB = clear(a, curve(c, foot, d, yb), 1), needA = clear(b, curve(c, foot, 0, ya).map(([x, v]) => [x - d, v]), -1)
      if (needB < 0.01 && needA < 0.01) break
      if (needB > 0.01 && needA > 0.01) { d += Math.max(needA, needB); c = d / 2 } else if (needB > 0.01) c = Math.min(d, c + needB + 0.2); else c = Math.max(0, c - needA - 0.2)
    }
    shift(a, -c); shift(b, d - c)
    const out = empty()
    for (let i = 0; i < bins; i++) { out.lo[i] = Math.min(a.lo[i], b.lo[i]); out.hi[i] = Math.max(a.hi[i], b.hi[i]) }
    out.items = [...a.items, ...b.items]
    line(out, curve(0, foot, -c, ya)); line(out, curve(0, foot, d - c, yb))
    return out
  }
  const p = above(root, 0)
  leaves.push(...p.items)
  return { root, leaves, lo: p.lo, hi: p.hi, again }
}

/** How far apart two branches have to stand. */
export function between(a: Branch, b: Branch, gap: number) { let d = 0; for (let i = 0; i < a.hi.length; i++) if (a.hi[i] > -NONE && b.lo[i] < NONE) d = Math.max(d, a.hi[i] - b.lo[i] + gap); return d }
export const span = (b: Branch) => { let lo = 0, hi = 0; for (let i = 0; i < b.lo.length; i++) { if (b.lo[i] < NONE) lo = Math.min(lo, b.lo[i]); if (b.hi[i] > -NONE) hi = Math.max(hi, b.hi[i]) } return { lo, hi } }

/** How many times the lines that join somebody a second time would cross another line, or run through somebody. */
export function tangles(b: Branch): number {
  const at = new Map(b.leaves.filter((l) => !l.slot.again).map((l) => [l.slot.person.id, l])), foot = (s: Slot): [number, number] => { const l = s === b.root ? null : at.get(s.person.id)!; return l ? [l.x, l.y + markOf(s) + STEM] : [0, 0] }
  let n = 0
  for (const a of b.again) {
    const to = at.get(a.parent.person.id), from = foot(a.kid); if (!to) { n++; continue }
    const pts = curve(from[0], from[1], to.x, to.y), x0 = Math.min(from[0], to.x), x1 = Math.max(from[0], to.x), y0 = Math.min(from[1], to.y), y1 = Math.max(from[1], to.y)
    for (const l of b.leaves) {
      if (l !== to && l.slot !== a.kid && l.x > x0 - 3 && l.x < x1 + 3 && l.y > y0 - 3 && l.y < y1 + 3 && pts.some((p, i) => i && Math.abs(p[1] - l.y) < 4 && (p[0] - l.x) * (pts[i - 1][0] - l.x) <= 0)) n++
      const f = foot(l.slot.child!), kid = l.slot.child!
      if (l === to || kid === a.kid || Math.max(l.x, f[0]) < x0 || Math.min(l.x, f[0]) > x1 || Math.max(l.y, f[1]) < y0 || Math.min(l.y, f[1]) > y1) continue
      const c = curve(f[0], f[1], l.x, l.y)
      hit: for (let i = 1; i < pts.length; i++) for (let j = 1; j < c.length; j++) { const o = (p: number[], q: number[], r: number[]) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); if (o(pts[i - 1], pts[i], c[j - 1]) * o(pts[i - 1], pts[i], c[j]) < 0 && o(c[j - 1], c[j], pts[i - 1]) * o(c[j - 1], c[j], pts[i]) < 0) { n++; break hit } }
    }
  }
  return n
}
