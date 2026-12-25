// The bare branches: everybody older than the last row of names, packed so no line ever crosses another. Only their shape shows.
import type { Slot } from './kin.ts'
import { look } from './look.ts'

export interface Leaf { slot: Slot; x: number; y: number; many: number }
export interface Branch { root: Slot; leaves: Leaf[]; /** how far it reaches to each side of the name it's over */ lo: number; hi: number; top: number }

const NONE = 1e9
export const ups = (s: Slot) => [s.left, s.right].filter((p): p is Slot => !!p)
/** How many people are up there, each counted once. */
export function countUp(s: Slot) { const seen = new Set<string>(), go = (x: Slot) => { for (const p of ups(x)) { seen.add(p.person.id); go(p) } }; go(s); return seen.size }
export const deep = (s: Slot): number => Math.max(0, ...ups(s).map((p) => 1 + deep(p)))

/**
 * Heights go by the year somebody was born, so a line that goes back farther stands taller. Nobody is ever level with their own child.
 * `height` is what there is, and everything is squeezed to fit it.
 */
export function heights(roots: Slot[], height: number, floors: ReadonlyMap<Slot, number> = new Map()): Map<Slot, number> {
  const year = new Map<Slot, number>()
  const walk = (s: Slot, was: number) => {
    const b = s.person.born?.year, older = ups(s).flatMap((p) => p.person.born?.year ?? [])
    const mine = b ?? (older.length ? Math.round((was + Math.max(...older)) / 2) : was - 30)
    year.set(s, mine); for (const p of ups(s)) walk(p, mine)
  }
  for (const r of roots) for (const p of ups(r)) walk(p, r.person.born?.year ?? 1880)
  if (!year.size) return new Map()
  const last = Math.max(...year.values()), first = Math.min(...year.values())
  const most = Math.max(...roots.map(deep)), foot = Math.min(40, height * 0.24); let least = Math.min(look.twigUp, (height - foot) / Math.max(1, most - 1))
  const place = (k: number) => {
    const y = new Map<Slot, number>()
    const put = (s: Slot, under: number) => { const v = Math.max(under + least, foot + (last - year.get(s)!) * k, under + (floors.get(s) ?? 0)); y.set(s, v); for (const p of ups(s)) put(p, v) }
    for (const r of roots) for (const p of ups(r)) put(p, Math.min(foot - least, floors.has(p) ? 0 : Infinity))
    return { y, top: Math.max(...y.values()) }
  }
  // Somebody who has to go higher takes it from the steps over them, a little from each
  while (floors.size && least > look.twigLeast && place(0).top > height) least -= 0.25
  let lo = 0, hi = Math.min(1.1, height / Math.max(1, last - first))
  if (place(hi).top > height) for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (place(m).top > height) hi = m; else lo = m } else lo = hi
  return place(lo).y
}

/** How far over their child some parents have to be, because the way across to them is so wide. A couple goes up together. */
export function steep(all: Branch[], y: Map<Slot, number>, floors: Map<Slot, number>): boolean {
  let more = false
  for (const b of all) { const x = new Map(b.leaves.map((l) => [l.slot, l.x])); for (const l of b.leaves) { const c = l.slot.child!, w = Math.abs(l.x - (x.get(c) ?? 0)), up = w * look.joinRise; if (w > look.joinWide && l.y - (y.get(c) ?? 0) < up - 0.5) { for (const p of ups(c)) floors.set(p, Math.max(floors.get(p) ?? 0, up)); more = true } } }
  return more
}

/** The curve from somebody up to one parent, as points: straight up out of the child, and straight up into the parent. */
export function curve(x0: number, y0: number, x1: number, y1: number, n = 14): [number, number][] {
  const h = (y1 - y0) * look.bend, out: [number, number][] = []
  for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; out.push([s * s * s * x0 + 3 * s * s * t * x0 + 3 * s * t * t * x1 + t * t * t * x1, s * s * s * y0 + 3 * s * s * t * (y0 + h) + 3 * s * t * t * (y1 - h) + t * t * t * y1]) }
  return out
}

/** One branch, from the name it's over and up. `gap` is how much room each line gets. */
export function grow(root: Slot, y: Map<Slot, number>, height: number, gap: number): Branch {
  const bins = Math.ceil(height) + 4
  type Part = { lo: Float64Array; hi: Float64Array; items: Leaf[]; /** the lowest and highest row with anything in it */ y0: number; y1: number }
  const empty = (): Part => ({ lo: new Float64Array(bins).fill(NONE), hi: new Float64Array(bins).fill(-NONE), items: [], y0: bins, y1: -1 })
  const mark = (p: Part, x0: number, x1: number, y0: number, y1: number) => { const from = Math.max(0, Math.floor(Math.min(y0, y1))), to = Math.min(bins - 1, Math.ceil(Math.max(y0, y1))); if (from < p.y0) p.y0 = from; if (to > p.y1) p.y1 = to; for (let i = from; i <= to; i++) { if (x0 < p.lo[i]) p.lo[i] = x0; if (x1 > p.hi[i]) p.hi[i] = x1 } }
  const line = (p: Part, pts: [number, number][]) => { for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]]; const n = Math.max(1, Math.ceil(Math.abs(b[1] - a[1]))); for (let j = 0; j <= n; j++) { const t = j / n, x = a[0] + (b[0] - a[0]) * t, v = a[1] + (b[1] - a[1]) * t; mark(p, x, x, v, v) } } }
  const clear = (p: Part, pts: [number, number][], side: 1 | -1) => { let need = 0; for (const [x, v] of pts) for (const i of [Math.floor(v), Math.ceil(v)]) { if (i < 0 || i >= bins) continue; const e = side > 0 ? p.hi[i] : p.lo[i]; if (Math.abs(e) < NONE) need = Math.max(need, side > 0 ? e + gap * 0.5 - x : x - (e - gap * 0.5)) } return need }
  const shift = (p: Part, d: number) => { for (let i = p.y0; i <= p.y1; i++) { if (p.lo[i] < NONE) p.lo[i] += d; if (p.hi[i] > -NONE) p.hi[i] += d } for (const l of p.items) l.x += d; return p }

  /** Everything above somebody, with them at 0. `foot` is how high they are. */
  const above = (s: Slot, foot: number): Part => {
    const here = ups(s); if (!here.length) return empty()
    const parts = here.map((p) => { const v = y.get(p)!, part = above(p, v); mark(part, 0, 0, v, v); part.items.push({ slot: p, x: 0, y: v, many: 1 + part.items.length }); return part })
    if (parts.length === 1) { const p = parts[0]; line(p, curve(0, foot, 0, y.get(here[0])!)); return p }
    const [a, b] = parts, ya = y.get(here[0])!, yb = y.get(here[1])!
    // Each parent's own column is kept clear all the way down, so there's always a way through.
    const aa = { ...a, lo: a.lo.slice(), hi: a.hi.slice() }, bb = { ...b, lo: b.lo.slice(), hi: b.hi.slice() }
    mark(aa, 0, 0, foot, ya); mark(bb, 0, 0, foot, yb)
    let d = gap; for (let i = Math.max(aa.y0, bb.y0); i <= Math.min(aa.y1, bb.y1); i++) if (aa.hi[i] > -NONE && bb.lo[i] < NONE) d = Math.max(d, aa.hi[i] - bb.lo[i] + gap)
    let c = d / 2
    for (let n = 0; n < 40; n++) {
      // a stands at 0, b at d, and their child at c
      const needB = clear(a, curve(c, foot, d, yb), 1), needA = clear(b, curve(c, foot, 0, ya).map(([x, v]) => [x - d, v]), -1)
      if (needB < 0.01 && needA < 0.01) break
      if (needB > 0.01 && needA > 0.01) { d += Math.max(needA, needB); c = d / 2 } else if (needB > 0.01) c = Math.min(d, c + needB + 0.2); else c = Math.max(0, c - needA - 0.2)
    }
    // The name goes under the middle of its own branches when there's a way through to both sides, so a big side doesn't lean over the next name
    if (s === root) {
      let lo = 0, hi = d; for (let i = Math.min(a.y0, b.y0); i <= Math.max(a.y1, b.y1); i++) { if (a.lo[i] < NONE) lo = Math.min(lo, a.lo[i]); if (b.hi[i] > -NONE) hi = Math.max(hi, b.hi[i] + d) }
      for (let n = 0; n < 16; n++) { const m = (lo + hi) / 2 + ((c - (lo + hi) / 2) * n) / 16; if (clear(a, curve(m, foot, d, yb, 28), 1) < 0.01 && clear(b, curve(m, foot, 0, ya, 28).map(([x, v]) => [x - d, v]), -1) < 0.01) { c = m; break } }
    }
    shift(a, -c); shift(b, d - c)
    const out = a
    out.y0 = Math.min(a.y0, b.y0); out.y1 = Math.max(a.y1, b.y1)
    for (let i = b.y0; i <= b.y1; i++) { out.lo[i] = Math.min(a.lo[i], b.lo[i]); out.hi[i] = Math.max(a.hi[i], b.hi[i]) }
    out.items = [...a.items, ...b.items]
    line(out, curve(0, foot, -c, ya)); line(out, curve(0, foot, d - c, yb))
    return out
  }
  const p = above(root, 0)
  let lo = 0, hi = 0; for (let i = p.y0; i <= p.y1; i++) { if (p.lo[i] < NONE) lo = Math.min(lo, p.lo[i]); if (p.hi[i] > -NONE) hi = Math.max(hi, p.hi[i]) }
  return { root, leaves: p.items, lo, hi, top: Math.max(0, ...p.items.map((l) => l.y)) }
}
