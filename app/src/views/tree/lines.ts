// The lines themselves, as corners or points, from wherever everybody happens to be. The drawing uses it on people in motion, and the checks on people at rest.
import { look } from './look.ts'
import type { Link, Node } from './scene.ts'

export type Pt = [number, number]
export interface Spot { x: number; y: number; r: number; node: Node }
/** `round` lines turn with a small corner. The rest are smooth already. `kid` is whose line it is, when it's one child's. */
export interface Stroke { pts: Pt[]; round: boolean; kid?: string }

const words = (n: Node) => n.kind === 'name' || n.kind === 'more'
export const topOf = (s: Spot) => (words(s.node) ? s.y - s.node.label!.size * 0.5 - look.off + 2 : s.y - s.r - (s.node.kind === 'face' ? look.off : 0))
const wideOf = (n: Node, r: number) => (words(n) ? n.label!.w / 2 + look.off : n.kind === 'face' ? r + look.off : 0)
const edge = (s: Spot, side: 1 | -1) => s.x + side * wideOf(s.node, s.r)

const smooth = (a: Pt, b: Pt, n: number): Pt[] => {
  const h = (b[1] - a[1]) * look.bend, out: Pt[] = []
  for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; out.push([s * s * s * a[0] + 3 * s * s * t * a[0] + 3 * s * t * t * b[0] + t * t * t * b[0], s * s * s * a[1] + 3 * s * s * t * (a[1] + h) + 3 * s * t * t * (b[1] - h) + t * t * t * b[1]]) }
  return out
}
/** How far somebody reaches on each side, name included. The drop between a couple is in the middle of what's left. */
export const reach = (n: Node, r: number) => Math.max(wideOf(n, r), n.label && n.label.at === 'under' ? n.label.w / 2 : 0)
const dropX = (ps: Spot[]) => { if (ps.length === 1) return ps[0].x; const [a, b] = ps[0].x < ps[1].x ? ps : [ps[1], ps[0]]; return (a.x + reach(a.node, a.r) + b.x - reach(b.node, b.r)) / 2 }

export function strokes(l: Link, at: (key: string) => Spot | undefined): Stroke[] {
  if (l.is === 'pair') { const [a, b] = l.parents.map(at); if (!a || !b) return []; const s = a.x < b.x ? 1 : -1; return [{ pts: [[edge(a, s), a.y], [edge(b, -s as 1 | -1), b.y]], round: true }] }
  if (l.is === 'spine') { const a = at(l.from), b = at(l.to); return a && b ? [{ pts: [[a.x, spineFrom(a)], [b.x, b.y - b.r]], round: true }] : [] }
  if (l.is === 'twig') { const k = at(l.kid), p = at(l.parent); return k && p ? [{ pts: smooth([k.x, k.node.kind === 'twig' ? k.y : topOf(k)], [p.x, p.y], look.pieces), round: false }] : [] }
  const ps = l.parents.map(at).filter((x) => !!x), kids = l.kids.map(at).filter((x) => !!x)
  if (!ps.length || !kids.length) return []
  const x = dropX(ps), y0 = ps.length === 1 ? ps[0].y + l.foot : (ps[0].y + ps[1].y) / 2, bus = kids[0].y - l.bus, out: Stroke[] = []
  if (ps.length === 2) { const s = ps[0].x < ps[1].x ? 1 : -1; out.push({ pts: [[edge(ps[0], s), ps[0].y], [edge(ps[1], -s as 1 | -1), ps[1].y]], round: true }) }
  for (const k of kids) out.push({ pts: [[x, y0], [x, bus], [k.x, bus], [k.x, topOf(k)]], round: true, kid: k.node.key })
  return out
}
/** The line down starts under somebody's name when the name is under them or in their place. */
function spineFrom(s: Spot) {
  const l = s.node.label; if (!l || l.at === 'right') return s.y + s.r
  return (l.at === 'under' ? s.y + s.r + look.underFace + l.h : s.y - (l.size * look.lead) / 2 + l.h) + 6
}

/** The way from one person to the next through a line that's drawn, for the red line. */
export function route(l: Link, from: string, to: string, at: (key: string) => Spot | undefined): Pt[] | null {
  const a = at(from), b = at(to); if (!a || !b) return null
  if (l.is === 'pair') { const s = strokes(l, at)[0].pts; return l.parents[0] === from ? s : [...s].reverse() }
  if (l.is === 'family') {
    const ps = l.parents.map(at).filter((x) => !!x), first = at(l.kids[0]); if (!first) return null
    const bus = first.y - l.bus, up = l.parents.includes(from), down = l.parents.includes(to)
    if (up && down) { const s = a.x < b.x ? 1 : -1; return [[edge(a, s), a.y], [edge(b, -s as 1 | -1), b.y]] }
    if (!up && !down) return [[a.x, topOf(a)], [a.x, bus], [b.x, bus], [b.x, topOf(b)]] // brothers and sisters, along the bar they hang from
    const [p, k] = up ? [a, b] : [b, a], x = dropX(ps)
    const way: Pt[] = ps.length === 1 ? [[p.x, p.y + l.foot], [p.x, bus], [k.x, bus], [k.x, topOf(k)]] : [[edge(p, p.x < x ? 1 : -1), p.y], [x, p.y], [x, bus], [k.x, bus], [k.x, topOf(k)]]
    return up ? way : way.reverse()
  }
  const s = strokes(l, at)[0]?.pts; if (!s) return null
  return (l.is === 'spine' ? l.from : l.kid) === from ? s : [...s].reverse()
}
/** Everybody between somebody and Conor in this drawing, and the lines to follow. The fewest steps win. */
export function wayDown(links: Link[], from: string, to: string): { from: string; to: string; link: Link }[] {
  const next = new Map<string, { to: string; link: Link }[]>(), put = (a: string, b: string, link: Link) => { const l = next.get(a); if (l) l.push({ to: b, link }); else next.set(a, [{ to: b, link }]) }
  for (const l of links) { const all = l.is === 'family' ? [...l.parents, ...l.kids] : l.is === 'pair' ? l.parents : l.is === 'spine' ? [l.from, l.to] : []; for (const a of all) for (const b of all) if (a !== b) put(a, b, l) }
  const was = new Map<string, { from: string; to: string; link: Link } | null>([[from, null]])
  for (let level = [from]; level.length && !was.has(to);) { const n: string[] = []; for (const a of level) for (const s of next.get(a) ?? []) if (!was.has(s.to)) { was.set(s.to, { from: a, ...s }); n.push(s.to) } level = n }
  const out: { from: string; to: string; link: Link }[] = []
  for (let s = was.get(to); s; s = was.get(s.from)) out.unshift(s)
  return out
}
