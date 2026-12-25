// The lines themselves, as corners or points, from wherever everybody happens to be. The drawing uses it on people in motion, and the checks on people at rest.
import { look } from './look.ts'
import type { Link, Node } from './scene.ts'

export type Pt = [number, number]
export interface Spot { x: number; y: number; r: number; node: Node }
/** `round` lines turn with a small corner. The rest are smooth already. */
export interface Stroke { pts: Pt[]; round: boolean }

export const topOf = (s: Spot) => (s.node.kind === 'name' || s.node.kind === 'more' ? s.y - s.node.label!.size * 0.5 - look.off + 2 : s.y - s.r - (s.node.kind === 'face' && !s.node.forest ? look.off : 0))
const wideOf = (n: Node, r: number) => (n.kind === 'name' || n.kind === 'more' ? n.label!.w / 2 + look.off : n.kind === 'face' ? r + look.off : 0)
const edge = (s: Spot, side: 1 | -1) => s.x + side * wideOf(s.node, s.r)
/** Where somebody's own two lines part, just above them. */
export const partAt = (s: Spot, stem: number) => s.y - s.r - stem

const smooth = (a: Pt, b: Pt, n = 12): Pt[] => {
  const h = (b[1] - a[1]) * 0.55, out: Pt[] = []
  for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; out.push([s * s * s * a[0] + 3 * s * s * t * a[0] + 3 * s * t * t * b[0] + t * t * t * b[0], s * s * s * a[1] + 3 * s * s * t * (a[1] + h) + 3 * s * t * t * (b[1] - h) + t * t * t * b[1]]) }
  return out
}
/** How far somebody reaches on each side, name included. The drop between a couple is in the middle of what's left. */
export const reach = (n: Node, r: number) => Math.max(wideOf(n, r), n.label && n.label.at === 'under' ? n.label.w / 2 : 0)
const dropX = (ps: Spot[]) => { if (ps.length === 1) return ps[0].x; const [a, b] = ps[0].x < ps[1].x ? ps : [ps[1], ps[0]]; return (a.x + reach(a.node, a.r) + b.x - reach(b.node, b.r)) / 2 }

export function strokes(l: Link, at: (key: string) => Spot | undefined): Stroke[] {
  if (l.is === 'pair') { const [a, b] = l.parents.map(at); if (!a || !b) return []; const s = a.x < b.x ? 1 : -1; return [{ pts: [[edge(a, s), a.y], [edge(b, -s as 1 | -1), b.y]], round: true }] }
  if (l.is === 'family') {
    const ps = l.parents.map(at).filter((x) => !!x), kids = l.kids.map(at).filter((x) => !!x)
    if (!ps.length || !kids.length) return []
    const x = dropX(ps), y0 = ps.length === 1 ? ps[0].y + l.foot : (ps[0].y + ps[1].y) / 2, bus = kids[0].y - l.bus, out: Stroke[] = []
    if (ps.length === 2) { const s = ps[0].x < ps[1].x ? 1 : -1; out.push({ pts: [[edge(ps[0], s), ps[0].y], [edge(ps[1], -s as 1 | -1), ps[1].y]], round: true }) }
    for (const k of kids) out.push({ pts: [[x, y0], [x, bus], [k.x, bus], [k.x, topOf(k)]], round: true })
    return out
  }
  const k = at(l.kid), p = at(l.parent); if (!k || !p) return []
  if (l.is === 'neck') return [{ pts: [[k.x, topOf(k)], ...smooth([k.x, k.y - l.stem], [p.x, p.y])], round: false }]
  const foot: Pt = [k.x, partAt(k, l.stem)], pts = smooth(foot, [p.x, p.y + p.r * 0.6])
  return [{ pts: l.stem ? [[k.x, k.y - k.r], ...pts] : pts, round: false }]
}

/** The way from one person to the next through a line that's drawn, for the red line. Always the same number of points, so it can straighten. */
export const WAY = 14
export function route(l: Link, from: string, to: string, at: (key: string) => Spot | undefined): Pt[] | null {
  const a = at(from), b = at(to); if (!a || !b) return null
  if (l.is === 'pair') return [[a.x, a.y], [b.x, b.y]]
  if (l.is === 'family') {
    const ps = l.parents.map(at).filter((x) => !!x), bus = at(l.kids[0])!.y - l.bus, up = l.parents.includes(from), down = l.parents.includes(to)
    if (!up && !down) return [[a.x, a.y], [a.x, bus], [b.x, bus], [b.x, b.y]] // brothers and sisters, along the bar they hang from
    const [p, k] = up ? [a, b] : [b, a], x = dropX(ps)
    const way: Pt[] = ps.length === 1 ? [[p.x, p.y + l.foot], [p.x, bus], [k.x, bus], [k.x, k.y]] : [[p.x, p.y], [x, p.y], [x, bus], [k.x, bus], [k.x, k.y]]
    return up ? way : way.reverse()
  }
  const pts = strokes(l, at)[0]?.pts; if (!pts) return null
  const [first] = l.is === 'neck' || l.parent !== from ? [false] : [true]
  return first ? [...pts].reverse() : pts
}
