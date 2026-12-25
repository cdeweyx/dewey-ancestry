// Where the drawing goes when somebody's page opens beside it. It keeps its size and slides left: far enough that the people who matter are clear of the page, and then on, for as many names as there's room for.
import { pressBox } from './box.ts'
import type { FanNode, FanScene } from './fan.ts'
import { look } from './look.ts'
import type { Scene } from './scene.ts'

export interface Ways { /** everybody on the lit way down to Conor, or whoever a search has found */ way: ReadonlySet<string>; /** whose page it is. Null when it's only a search */ picked: string | null }
/** How far right a piece of the fan goes, and how far left. */
const ends = ({ cx }: FanScene, { a0, a1, r0, r1 }: FanNode['wedge']): [number, number] => { let lo = Infinity, hi = -Infinity; for (let i = 0; i <= 8; i++) for (const r of [r0, r1]) { const x = cx - Math.cos(a0 + ((a1 - a0) * i) / 8) * r; lo = Math.min(lo, x); hi = Math.max(hi, x) } return [lo, hi] }

/** `rest` is where the drawing stands with nothing beside it, `free` how much of the screen the page leaves, and `z` how big it's drawn. */
export function slideFor(s: Scene, { way, picked }: Ways, rest: number, free: number, z: number): number {
  const names = s.nodes.filter((n) => n.label?.lines.length), fan = s.mode === 'fan' && !(s as FanScene).wheel ? (s as FanScene) : null, you = names.find((n) => n.slot?.back === 0), home = !!you && s.focus === you.key
  const wheel = s.mode === 'fan' && !fan, close = !!picked && (fan ? names.filter((n) => n.slot!.back <= 2) : home && s.mode === 'tree' ? names.filter((n) => n.slot?.back === 1 || (!n.slot && Math.abs(n.y - you!.y) < 1)) : [])
  const must = [...names.filter((n) => way.has(n.key) || n.id === picked), ...(close || [])]; if (!must.length) return rest
  const lo = (l: typeof names) => Math.min(...l.map((n) => pressBox(n, 0).x0)) * z, hi = (l: typeof names) => Math.max(...l.map((n) => pressBox(n, 0).x1)) * z
  const slices = fan ? (fan.nodes as FanNode[]).filter((n) => n.slot?.back) : [], lit = slices.filter((n) => way.has(n.key))
  let x = Math.min(rest, free - look.clearOfPage - Math.max(hi(must), ...lit.map((n) => ends(fan!, n.wedge)[1] * z)))
  // A line wider than what's left: whoever was pressed comes first
  const me = [must.find((n) => n.id === picked) ?? must[0]], keep = (l: typeof names) => { if (lo(l) + x < look.fromLeft) x = Math.min(rest, Math.max(x, Math.min(look.fromLeft - lo(l), free - look.clearOfPage - hi(me)))) }
  if (wheel || !picked) keep(must)
  else {
    const first = fan ? Math.min(...slices.map((n) => ends(fan, n.wedge)[0])) * z : lo(names)
    x = Math.min(x, Math.max(look.fromLeft - first, free - look.clearOfPage - hi(names)))
    // Moved up to somebody, with more names than there's room for: they stand in the middle of what's left
    if (!fan && !home && lo(names) + x < look.fromLeft) x = Math.min(x, free / 2 - me[0].x * z)
    keep(me)
  }
  return x
}
