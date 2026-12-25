// Looks at a finished layout the way a careful person would, but at everybody in it: crossed lines, names on top of things, people too close together.
import { hasFace } from './layout.ts'
import type { Kin } from './kin.ts'
import { strokes, type Pt, type Spot } from './lines.ts'
import { cuts, nameBox, type Box } from './names.ts'
import type { Node, Scene } from './scene.ts'

export function faults(s: Scene, zooms: number[]): string[] {
  const out: string[] = [], by = new Map<string, Spot>()
  for (const n of s.nodes) { if (by.has(n.key)) out.push(`${n.key} is in it twice`); by.set(n.key, { x: n.x, y: n.y, r: n.r, node: n }); if (![n.x, n.y, n.r].every(Number.isFinite)) out.push(`${n.key} has no place`) }
  const segs: { k: string; ends: string[]; a: Pt; b: Pt }[] = []
  for (const l of s.links) {
    const ends = l.is === 'family' ? [...l.parents, ...l.kids] : l.is === 'pair' ? [...l.parents] : [l.kid, l.parent]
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
    if (shared.some((c) => Math.hypot(p[0] - c.x, p[1] - c.y) < c.r + 8 || Math.abs(p[0] - c.x) < 0.6)) continue
    crossed.add(g.k + '×' + h.k); out.push(`lines cross: ${g.k} × ${h.k}`)
  }
  const marks = s.nodes.filter((n) => n.r > 0)
  for (let i = 0; i < marks.length; i++) for (let j = i + 1; j < marks.length; j++) { const a = marks[i], b = marks[j]; if (Math.abs(a.x - b.x) < 80 && Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + (a.forest ? 0.3 : 3)) out.push(`too close: ${a.key} and ${b.key}`) }
  for (const g of segs) for (const n of marks) if (!g.ends.includes(n.key) && !(g.ends.includes(`${n.key}^`)) && cuts(g.a[0], g.a[1], g.b[0], g.b[1], { x0: n.x - n.r * 0.7, x1: n.x + n.r * 0.7, y0: n.y - n.r * 0.7, y1: n.y + n.r * 0.7 })) out.push(`${g.k} runs through ${n.key}`)
  for (const z of zooms) {
    const shown = s.nodes.filter((n) => n.label && n.from <= z).map((n) => ({ n, b: nameBox(n, n.label!, n.x, n.y, n.r, z) }))
    const pack = new Map<string, typeof shown>()
    for (const q of shown) for (let x = Math.floor(q.b.x0 / 60); x <= Math.floor(q.b.x1 / 60); x++) for (let y = Math.floor(q.b.y0 / 60); y <= Math.floor(q.b.y1 / 60); y++) { const k = `${x},${y}`; pack.set(k, [...(pack.get(k) ?? []), q]) }
    const said = new Set<string>(), say = (t: string) => { if (!said.has(t)) { said.add(t); out.push(`at ${z}: ${t}`) } }
    for (const l of pack.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (touch(l[i].b, l[j].b)) say(`${l[i].n.key}'s name is on ${l[j].n.key}'s`)
    for (const { n, b } of shown) {
      const inner = { x0: b.x0 + 0.5 / z, x1: b.x1 - 0.5 / z, y0: b.y0 + 0.5 / z, y1: b.y1 - 0.5 / z }
      for (const m of marks) if (m !== n && touch(inner, { x0: m.x - m.r, x1: m.x + m.r, y0: m.y - m.r, y1: m.y + m.r })) say(`${n.key}'s name is on ${m.key}`)
      for (const g of segs) if (cuts(g.a[0], g.a[1], g.b[0], g.b[1], inner)) say(`${g.k} runs through ${n.key}'s name`)
    }
  }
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
/** Everybody who should be somewhere in this drawing, and isn't. */
export const missing = (kin: Kin, s: Scene): string[] => { const have = new Set(s.nodes.map((n: Node) => n.id)); return kin.slots.filter((x) => x.person && !x.again && !have.has(x.person.id)).map((x) => x.key) }
export { hasFace }
