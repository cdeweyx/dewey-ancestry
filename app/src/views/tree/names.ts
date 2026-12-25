// How close you have to come before each name in the forest has room. Coming closer only ever adds names: none is dropped, and none is ever on top of anything.
import { look, nameSize } from './look.ts'
import { strokes, type Spot } from './lines.ts'
import type { Label, Node, Scene } from './scene.ts'

export interface Box { x0: number; y0: number; x1: number; y1: number }
/** A dot grows a little as you come closer, and a face as much as everything else. Both in the drawing's own units. */
export const markSize = (n: Node, r: number, zoom: number) => (n.forest && n.kind === 'face' && zoom >= n.from ? look.forestFace / zoom : n.forest || n.kind === 'dot' ? (r * Math.max(1, zoom) ** 0.45) / Math.max(zoom, 0.01) : r)
/** Where a name sits, in the drawing's own units, at some closeness. */
export function nameBox(n: Node, l: Label, x: number, y: number, r: number, zoom: number): Box {
  const k = nameSize(l.size, zoom, n.forest) / l.size / zoom, w = l.w * k, h = l.h * k, m = n.forest && n.kind === 'face' ? look.forestFace / zoom : markSize(n, r, zoom)
  if (l.at === 'row') { const top = y - (l.size * look.lead * k) / 2; return { x0: x - w / 2, x1: x + w / 2, y0: top, y1: top + h } }
  if (l.at === 'under') { const top = y + m + look.underFace / zoom ** 0.55; return { x0: x - w / 2, x1: x + w / 2, y0: top, y1: top + h } }
  const gap = (n.forest ? 6 : 12) / zoom
  return l.at === 'left' ? { x0: x - m - gap - w, x1: x - m - gap, y0: y - h / 2, y1: y + h / 2 } : { x0: x + m + gap, x1: x + m + gap + w, y0: y - h / 2, y1: y + h / 2 }
}
export const LEVELS = [1, 1.3, 1.6, 2, 2.5, 3.2, 4, 5, 6.3, 8, 10, 12.5, 16, 20, 25, 32, 40]

/** Gives everybody in the forest the closeness their name needs, and returns how close anyone ever has to come. */
export function nameForest(s: Scene): number {
  const forest = s.nodes.filter((n) => n.forest && n.label)
  if (!forest.length) return 2.5
  const by = new Map<string, Spot>(s.nodes.map((n) => [n.key, { x: n.x, y: n.y, r: n.r, node: n }])), CELL = 12
  // everything a name mustn't touch: lines and dots, by where they are
  const segs = new Map<number, number[][]>(), dots = new Map<number, Node[]>(), names = new Map<number, Box[]>()
  const put = <T,>(m: Map<number, T[]>, b: Box, v: T) => { for (let x = Math.floor(b.x0 / CELL); x <= Math.floor(b.x1 / CELL); x++) for (let y = Math.floor(b.y0 / CELL); y <= Math.floor(b.y1 / CELL); y++) { const k = x * 4096 + y + 2048, l = m.get(k); if (l) l.push(v); else m.set(k, [v]) } }
  const near = <T,>(m: Map<number, T[]>, b: Box, hit: (v: T) => boolean) => { for (let x = Math.floor(b.x0 / CELL); x <= Math.floor(b.x1 / CELL); x++) for (let y = Math.floor(b.y0 / CELL); y <= Math.floor(b.y1 / CELL); y++) { const l = m.get(x * 4096 + y + 2048); if (l) for (const v of l) if (hit(v)) return true } return false }
  for (const l of s.links) if (l.is === 'curve' || l.is === 'again' || l.is === 'neck') for (const { pts } of strokes(l, (k) => by.get(k))) for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]]; put(segs, { x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), y0: Math.min(a[1], b[1]), y1: Math.max(a[1], b[1]) }, [a[0], a[1], b[0], b[1]]) }
  for (const n of forest) put(dots, { x0: n.x - n.r, x1: n.x + n.r, y0: n.y - n.r, y1: n.y + n.r }, n)
  // From where you start, only the faces and the one who goes back farthest on each line are named. The rest wait until there's room for everybody around them.
  const farthest = new Map<string, Node>()
  for (const n of forest) { let s = n.slot; while (s?.child && by.get(s.child.key)?.node.forest) s = s.child; const k = s?.child?.key ?? '', m = farthest.get(k); if (!m || n.y < m.y) farthest.set(k, n) }
  const first = new Set([...farthest.values(), ...forest.filter((n) => n.kind === 'face')])
  const order = [...forest].sort((a, b) => Number(b.kind === 'face') - Number(a.kind === 'face') || (a.slot?.back ?? 0) - (b.slot?.back ?? 0))
  let left = order, most = 1
  for (const z of LEVELS) {
    const still: Node[] = []
    names.clear()
    for (const n of order) if (n.from < z) put(names, nameBox(n, n.label!, n.x, n.y, n.r, z), nameBox(n, n.label!, n.x, n.y, n.r, z))
    for (const n of left) {
      const pad = 1.5 / z
      const free = (at: Label['at']) => {
        const b = nameBox(n, { ...n.label!, at }, n.x, n.y, n.r, z), f = n.kind === 'face' ? look.forestFace / z : 0, p = { x0: at === 'right' ? n.x + (f ? -f : n.r) : b.x0 - pad, x1: at === 'left' ? n.x - (f ? -f : n.r) : b.x1 + pad, y0: b.y0 - pad, y1: b.y1 + pad }
        if (z === 1 && (!first.has(n) || b.x0 < 60 || b.x1 > s.width - 8)) return null
        if (near(dots, p, (d) => d !== n && p.x0 < d.x + d.r && p.x1 > d.x - d.r && p.y0 < d.y + d.r && p.y1 > d.y - d.r)) return null
        if (near(names, p, (o) => p.x0 < o.x1 && p.x1 > o.x0 && p.y0 < o.y1 && p.y1 > o.y0)) return null
        const q = f ? (at === 'right' ? { ...p, x0: n.x + f } : { ...p, x1: n.x - f }) : p
        if (near(segs, q, (g) => cuts(g[0], g[1], g[2], g[3], q))) return null
        return b
      }
      const other = n.label!.at === 'left' ? 'right' : 'left', b = free(n.label!.at) ?? (z >= 2 && free(other))
      if (!b) { still.push(n); continue }
      if (!free(n.label!.at)) n.label = { ...n.label!, at: other }
      n.from = z; most = z; put(names, b, b)
    }
    left = still
    if (!left.length) break
  }
  for (const n of left) n.from = Infinity // no room at any closeness, so the name only shows when they're pressed
  return Math.max(2.5, most * 1.15)
}
/** Whether a straight piece of line goes through a box. */
export function cuts(x0: number, y0: number, x1: number, y1: number, b: Box): boolean {
  let t0 = 0, t1 = 1; const dx = x1 - x0, dy = y1 - y0
  for (const [p, q] of [[-dx, x0 - b.x0], [dx, b.x1 - x0], [-dy, y0 - b.y0], [dy, b.y1 - y0]]) { if (Math.abs(p) < 1e-9) { if (q < 0) return false } else { const r = q / p; if (p < 0) { if (r > t1) return false; t0 = Math.max(t0, r) } else { if (r < t0) return false; t1 = Math.min(t1, r) } } }
  return t0 <= t1
}
