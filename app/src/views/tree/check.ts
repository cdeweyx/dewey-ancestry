// Looks at a finished layout the way a careful person would, but at everybody in it: crossed lines, names on top of things, people too close together.
import { strokes, type Pt, type Spot } from './lines.ts'
import { look, wide } from './look.ts'
import type { Node, Scene } from './scene.ts'

export interface Box { x0: number; y0: number; x1: number; y1: number }
/** Where a name sits, with everything that goes with it. */
export function nameBox(n: Node): Box {
  const l = n.label!, first = l.lines[0] ? l.size : 0
  if (l.at === 'right') return { x0: n.x + n.r + 8, x1: n.x + n.r + 10 + l.w, y0: n.y - l.size / 2, y1: n.y + l.size / 2 }
  const y0 = l.at === 'under' ? n.y + n.r + look.underFace : n.y - first / 2
  return { x0: n.x - l.w / 2, x1: n.x + l.w / 2 + (l.then ? 12 + wide(l.then, look.relation, 'plain') : 0), y0, y1: y0 + l.h - 2 }
}
export function faults(s: Scene): string[] {
  const out: string[] = [], by = new Map<string, Spot>()
  for (const n of s.nodes) { if (by.has(n.key)) out.push(`${n.key} is in it twice`); by.set(n.key, { x: n.x, y: n.y, r: n.r, node: n }); if (![n.x, n.y, n.r].every(Number.isFinite)) out.push(`${n.key} has no place`) }
  const segs: { k: string; ends: string[]; a: Pt; b: Pt }[] = []
  for (const l of s.links) {
    const ends = l.is === 'family' ? [...l.parents, ...l.kids] : l.is === 'pair' ? [...l.parents] : l.is === 'spine' ? [l.from, l.to] : [l.kid, l.parent]
    for (const e of ends) if (!by.has(e)) out.push(`${l.key} leads to ${e}, who isn't there`)
    for (const { pts } of strokes(l, (k) => by.get(k))) for (let i = 1; i < pts.length; i++) segs.push({ k: l.key, ends, a: pts[i - 1], b: pts[i] })
  }
  const grid = new Map<string, number[]>(), C = 40
  segs.forEach((g, i) => { for (let x = Math.floor(Math.min(g.a[0], g.b[0]) / C); x <= Math.floor(Math.max(g.a[0], g.b[0]) / C); x++) for (let y = Math.floor(Math.min(g.a[1], g.b[1]) / C); y <= Math.floor(Math.max(g.a[1], g.b[1]) / C); y++) { const k = `${x},${y}`; grid.set(k, [...(grid.get(k) ?? []), i]) } })
  const crossed = new Set<string>()
  for (const l of grid.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    const g = segs[l[i]], h = segs[l[j]]; if (g.k === h.k || crossed.has(g.k + '×' + h.k)) continue
    const p = meet(g.a, g.b, h.a, h.b); if (!p) continue
    const shared = g.ends.filter((e) => h.ends.includes(e)).map((e) => by.get(e)!)
    if (shared.some((c) => Math.hypot(p[0] - c.x, p[1] - c.y) < c.r + 14 || Math.abs(p[0] - c.x) < 0.6)) continue
    crossed.add(g.k + '×' + h.k); out.push(`lines cross: ${g.k} × ${h.k}`)
  }
  const faces = s.nodes.filter((n) => n.r > 0), names = s.nodes.filter((n) => n.label).map((n) => ({ n, b: nameBox(n) }))
  for (let i = 0; i < faces.length; i++) for (let j = i + 1; j < faces.length; j++) { const a = faces[i], b = faces[j]; if (Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + 3) out.push(`too close: ${a.key} and ${b.key}`) }
  for (const g of segs) for (const n of faces) if (!g.ends.includes(n.key) && cuts(g.a, g.b, { x0: n.x - n.r * 0.8, x1: n.x + n.r * 0.8, y0: n.y - n.r * 0.8, y1: n.y + n.r * 0.8 })) out.push(`${g.k} runs through ${n.key}`)
  names.forEach(({ n, b }, i) => {
    for (const o of names.slice(i + 1)) if (touch(b, o.b)) out.push(`${n.key}'s name is on ${o.n.key}'s`)
    for (const m of faces) if (m !== n && touch(b, { x0: m.x - m.r, x1: m.x + m.r, y0: m.y - m.r, y1: m.y + m.r })) out.push(`${n.key}'s name is on ${m.key}`)
    for (const k of new Set(segs.filter((g) => cuts(g.a, g.b, b)).map((g) => g.k))) out.push(`${k} runs through ${n.key}'s name`)
    if (b.x0 < 4 || b.x1 > s.width - 4 || b.y1 > s.height) out.push(`${n.key} is past the edge`)
  })
  // Branches stay over their own name, and nobody else's
  for (const o of s.over) for (const { n } of names) if (n.key !== o.root && Math.abs(n.y - by.get(o.root)!.y) < 2 && n.x > o.x0 && n.x < o.x1) out.push(`${o.root}'s branches lean over ${n.key}`)
  return out
}
const touch = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0
function meet(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], k = rx * sy - ry * sx
  if (Math.abs(k) < 1e-9) { // side by side: they only touch if they're on the same line
    if (Math.abs((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) > 0.05 * (Math.hypot(rx, ry) || 1)) return null
    const n = rx * rx + ry * ry || 1, t0 = ((c[0] - a[0]) * rx + (c[1] - a[1]) * ry) / n, t1 = ((d[0] - a[0]) * rx + (d[1] - a[1]) * ry) / n, lo = Math.max(0, Math.min(t0, t1)), hi = Math.min(1, Math.max(t0, t1))
    return hi - lo > 0.01 ? [a[0] + rx * (lo + hi) / 2, a[1] + ry * (lo + hi) / 2] : null
  }
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / k, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / k
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + rx * t, a[1] + ry * t] : null
}
/** Whether a straight piece of line goes through a box. */
function cuts([x0, y0]: Pt, [x1, y1]: Pt, b: Box): boolean {
  let t0 = 0, t1 = 1; const dx = x1 - x0, dy = y1 - y0
  for (const [p, q] of [[-dx, x0 - b.x0], [dx, b.x1 - x0], [-dy, y0 - b.y0], [dy, b.y1 - y0]]) { if (Math.abs(p) < 1e-9) { if (q < 0) return false } else { const r = q / p; if (p < 0) { if (r > t1) return false; t0 = Math.max(t0, r) } else { if (r < t0) return false; t1 = Math.min(t1, r) } } }
  return t0 <= t1
}
