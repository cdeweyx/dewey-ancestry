// The lines themselves, as corners or points, from wherever everybody happens to be. The drawing uses it on people in motion, and the checks on people at rest.
import { look, wide } from './look.ts'
import type { Link, Node } from './scene.ts'

export type Pt = [number, number]
/** The room somebody takes, as far as a line cares: up to where it stops over them, to each side of the word it points at, to the side of the widest one, and down to under their name. */
export interface Shape { up: number; side: number; reach: number; foot: number }
export interface Spot extends Shape { key: string; x: number; y: number }
/** `round` lines turn with a small corner. `kid` or `parent` is whose piece it is, when it's one person's. */
export interface Stroke { pts: Pt[]; round: boolean; kid?: string; parent?: string }

export function shape(n: Node): Shape {
  const l = n.label
  if (!l) return { up: n.r, side: n.r, reach: n.r, foot: n.r }
  if (l.at === 'right' || l.at === 'piece') return { up: n.r, side: n.r, reach: n.r, foot: n.r }
  if (l.at === 'row') { const reach = l.w / 2 + look.off; return { up: l.size * 0.5 + look.off - 2, side: wide(l.lines[0], l.size, l.face) / 2 + look.off, reach, foot: l.h - l.size * look.lead * 0.5 } }
  const gap = n.kind === 'face' ? look.off : 0
  return { up: n.r + gap, side: n.r + gap, reach: Math.max(n.r + gap, l.w / 2), foot: n.r + look.underFace + l.h }
}
export const spotOf = (n: Node): Spot => ({ key: n.key, x: n.x, y: n.y, ...shape(n) })

export const smooth = (a: Pt, b: Pt, n: number): Pt[] => {
  const h = (b[1] - a[1]) * look.bend, out: Pt[] = []
  for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; out.push([s * s * s * a[0] + 3 * s * s * t * a[0] + 3 * s * t * t * b[0] + t * t * t * b[0], s * s * s * a[1] + 3 * s * s * t * (a[1] + h) + 3 * s * t * t * (b[1] - h) + t * t * t * b[1]]) }
  return out
}
/** The drop between a couple is in the middle of the space between their names. */
const dropX = (ps: Spot[]) => { if (ps.length === 1) return ps[0].x; const [a, b] = ps[0].x < ps[1].x ? ps : [ps[1], ps[0]]; return (a.x + a.reach + b.x - b.reach) / 2 }
const edge = (s: Spot, to: number): Pt => [s.x + (to > s.x ? 1 : -1) * s.side, s.y]
type At = (key: string) => Spot | undefined
const barOf = (l: { under?: number }, kids: Spot[]) => kids[0].y - Math.max(...kids.map((k) => k.up)) - (l.under ?? look.under)

export function strokes(l: Link, at: At): Stroke[] {
  if (l.is === 'pair') { const [a, b] = l.parents.map(at); return a && b ? [{ pts: [edge(a, b.x), edge(b, a.x)], round: true }] : [] }
  if (l.is === 'spine') { const a = at(l.from), b = at(l.to); return a && b ? [{ pts: [[a.x, a.y + a.foot + (l.first ? 6 : 0)], [b.x, b.y - b.up]], round: true }] : [] }
  if (l.is === 'twig') { const k = at(l.kid), p = at(l.parent); return k && p ? [{ pts: smooth([k.x, k.y - k.up], [p.x, p.y], look.pieces), round: false }] : [] }
  const ps = l.parents.map(at).filter((x) => !!x), kids = l.kids.map(at).filter((x) => !!x)
  if (!ps.length || !kids.length) return []
  const x = dropX(ps), two = ps.length === 2, y0 = two ? (ps[0].y + ps[1].y) / 2 : ps[0].y + ps[0].foot + 3, bar = barOf(l, kids), out: Stroke[] = []
  // Where only one parent's line is followed, it leaves the couple in one piece and turns with a corner. The other parent's comes up to where it's straight, and the other children's start under it.
  const main = two && l.thin?.length === 1 && l.line ? ps.find((p) => !l.thin!.includes(p.key)) : undefined, pts = main && route(l, main.key, l.line!, at)
  if (main && pts) {
    const o = ps.find((p) => p !== main)!; out.push({ pts: [edge(o, x), [x + (main.x > x ? 1 : -1) * look.corner, o.y]], round: true, parent: o.key })
    for (const k of kids) if (k.key !== l.line) out.push({ pts: [[x, y0 + look.corner], [x, bar], [k.x, bar], [k.x, k.y - k.up]], round: true, kid: k.key })
    return [...out, { pts, round: true, parent: main.key, kid: l.line! }]
  }
  if (two) for (const p of ps) out.push({ pts: [edge(p, x), [x, p.y]], round: true, parent: p.key })
  for (const k of kids) out.push({ pts: Math.abs(k.x - x) < 0.7 ? [[x, y0], [k.x, k.y - k.up]] : [[x, y0], [x, bar], [k.x, bar], [k.x, k.y - k.up]], round: true, kid: k.key })
  return out
}

/** A family's lines where the red one is on its way through: nothing's drawn under the red, and the other parent's line and the other children's meet it where it's straight. */
export function besides(l: Link, from: string, to: string, at: At): Stroke[] {
  if (l.is !== 'family') return strokes(l, at)
  const [p, k] = l.parents.includes(from) ? [from, to] : [to, from]; if (!l.parents.includes(p) || !l.kids.includes(k)) return strokes(l, at)
  return strokes({ ...l, line: k, thin: l.parents.filter((q) => q !== p) }, at).filter((q) => q.kid !== k && q.parent !== p)
}
/** How much of a line is left when some of the people it joins have faded. A line that leads to nobody goes too. `on` is 1 for somebody who's there. */
export function leads(l: Link, { kid, parent }: Stroke, on: (key: string) => number): number {
  const most = (ks: string[]) => Math.max(0, ...ks.map(on))
  if (l.is === 'pair') return Math.min(...l.parents.map(on)); if (l.is === 'spine') return Math.min(on(l.from), on(l.to)); if (l.is === 'twig') return on(l.root)
  return Math.min(kid ? on(kid) : most([...l.kids, ...l.parents.filter((p) => p !== parent)]), parent ? on(parent) : most(l.parents))
}
/** A couple that waits off the top: what comes in with them, what stays of the line up from their child, and how that goes on up meanwhile. */
export function parted({ pts, parent, kid }: Stroke, two: boolean): { comes: Pt[] | null; stays: Pt[] | null; on: Pt[] | null } {
  if (!kid) return { comes: pts, stays: null, on: null }
  const c = look.corner, one = !!parent && two, [x, y] = one ? pts[1] : pts[0], from: Pt = one ? [x, y + c] : [x, y]
  return { comes: one ? [pts[0], pts[1], from] : null, stays: one ? [from, ...pts.slice(2)] : pts, on: [from, [x, y - 90]] }
}
/** The way from one person to the next through a line that's drawn, for the red line. */
export function route(l: Link, from: string, to: string, at: At): Pt[] | null {
  const a = at(from), b = at(to); if (!a || !b) return null
  if (l.is === 'family') {
    const ps = l.parents.map(at).filter((x) => !!x), kids = l.kids.map(at).filter((x) => !!x); if (!kids.length || !ps.length) return null
    const bar = barOf(l, kids), up = l.parents.includes(from), down = l.parents.includes(to)
    if (up && down) return [edge(a, b.x), edge(b, a.x)]
    if (!up && !down) return [[a.x, a.y - a.up], [a.x, bar], [b.x, bar], [b.x, b.y - b.up]] // brothers and sisters, along the bar they hang from
    const [p, k] = up ? [a, b] : [b, a], x = dropX(ps), turn: Pt[] = Math.abs(k.x - x) < 0.7 ? [] : [[x, bar], [k.x, bar]]
    const way: Pt[] = [...(ps.length === 1 ? [[p.x, p.y + p.foot + 3] as Pt] : [edge(p, x), [x, p.y] as Pt]), ...turn, [k.x, k.y - k.up]]
    return up ? way : way.reverse()
  }
  const s = strokes(l, at)[0]?.pts; if (!s) return null
  return (l.is === 'spine' ? l.from : l.is === 'pair' ? l.parents[0] : l.kid) === from ? s : [...s].reverse()
}
export interface Leg { from: string; to: string; link: Link }
/** Everybody between somebody and Conor in this drawing, and the lines to follow. The fewest steps win. */
export function wayDown(links: Link[], from: string, to: string): Leg[] {
  const next = new Map<string, { to: string; link: Link }[]>(), put = (a: string, b: string, link: Link) => { const l = next.get(a); if (l) l.push({ to: b, link }); else next.set(a, [{ to: b, link }]) }
  for (const l of links) { const all = l.is === 'family' ? [...l.parents, ...l.kids] : l.is === 'pair' ? l.parents : l.is === 'spine' ? [l.from, l.to] : []; for (const a of all) for (const b of all) if (a !== b) put(a, b, l) }
  const was = new Map<string, Leg | null>([[from, null]])
  for (let level = [from]; level.length && !was.has(to);) { const n: string[] = []; for (const a of level) for (const s of next.get(a) ?? []) if (!was.has(s.to)) { was.set(s.to, { from: a, ...s }); n.push(s.to) } level = n }
  const out: Leg[] = []
  for (let s = was.get(to); s; s = was.get(s.from)) out.unshift(s)
  return out
}
