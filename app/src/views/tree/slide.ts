// Where the drawing goes when somebody's page opens beside it.
import { pressBox, type Box } from './box.ts'
import type { FanNode, FanScene } from './fan.ts'
import { look } from './look.ts'
import type { Scene } from './scene.ts'

export interface Ways { /** everybody on the lit way down to Conor, or whoever a search has found */ way: ReadonlySet<string>; /** whose page it is. Null when it's only a search */ picked: string | null }
/** The whole lit shape, including unnamed pieces. An arc reaches its extremes
 * at its ends or at a quarter turn between them, even on a rotated wheel. */
export function fanPath(s: FanScene, way: ReadonlySet<string>): Box {
  const b = { x0: s.cx, x1: s.cx, y0: s.cy, y1: s.cy }
  for (const n of s.nodes as FanNode[]) {
    if (!way.has(n.key)) continue
    if (n.from <= 1) {
      const q = pressBox(n, 0)
      b.x0 = Math.min(b.x0, q.x0); b.x1 = Math.max(b.x1, q.x1)
      b.y0 = Math.min(b.y0, q.y0); b.y1 = Math.max(b.y1, q.y1)
    }
    if (!n.slot?.back) continue
    const { a0, a1, r1 } = n.wedge, turn = Math.PI / 2
    const include = (a: number) => {
      const x = s.cx - r1 * Math.cos(a), y = s.cy - r1 * Math.sin(a)
      b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x)
      b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y)
    }
    include(a0); include(a1)
    for (let i = Math.ceil(a0 / turn); i * turn < a1; i++) include(i * turn)
  }
  return b
}

// Leave room for the stroke and the dot even when the usual margins won't fit.
export function fanBeside(path: Box, room: Box) {
  const edge = 9, width = room.x1 - room.x0, height = room.y1 - room.y0
  const max = Math.min(Math.max(1, width - 2 * edge) / (path.x1 - path.x0), Math.max(1, height - 2 * edge) / (path.y1 - path.y0))
  const bounds = (z: number) => ({
    x0: room.x0 + edge - path.x0 * z, x1: room.x1 - edge - path.x1 * z,
    y0: room.y0 + edge - path.y0 * z, y1: room.y1 - edge - path.y1 * z,
  })
  const fit = (at: { x: number; y: number; z: number }) => {
    const z = Math.min(at.z, max), b = bounds(z), spare = (b.x1 - b.x0) / 2
    const left = b.x0 + Math.min(look.fromLeft - edge, spare), right = b.x1 - Math.min(look.clearOfPage - edge, spare)
    const x = Math.max(left, Math.min(right, at.x))
    const y = Math.max(b.y0, Math.min(b.y1, at.y + (path.y0 + path.y1) * (at.z - z) / 2))
    return { x, y, z }
  }
  return { max, bounds, fit }
}

/** `rest` is where the drawing stands with nothing beside it, `free` how much of the screen the page leaves, and `z` how big it's drawn. */
export function slideFor(s: Scene, { way, picked }: Ways, rest: number, free: number, z: number): number {
  const names = s.nodes.filter((n) => n.label?.lines.length), fan = s.mode === 'fan' && !(s as FanScene).wheel ? (s as FanScene) : null, you = names.find((n) => n.slot?.back === 0), home = !!you && s.focus === you.key
  const wheel = s.mode === 'fan' && !fan, close = !!picked && (fan ? names.filter((n) => n.slot!.back <= 2) : home && s.mode === 'tree' ? names.filter((n) => n.slot?.back === 1 || (!n.slot && Math.abs(n.y - you!.y) < 1)) : [])
  const must = [...names.filter((n) => way.has(n.key) || n.id === picked), ...(close || [])]; if (!must.length) return rest
  const lo = (l: typeof names) => Math.min(...l.map((n) => pressBox(n, 0).x0)) * z, hi = (l: typeof names) => Math.max(...l.map((n) => pressBox(n, 0).x1)) * z
  const slices = fan ? (fan.nodes as FanNode[]).filter((n) => n.slot?.back) : []
  const lit = fan && !picked ? fanPath(fan, way).x1 * z : 0
  let x = Math.min(rest, free - look.clearOfPage - Math.max(hi(must), lit))
  // A line wider than what's left: whoever was pressed comes first
  const me = [must.find((n) => n.id === picked) ?? must[0]], keep = (l: typeof names) => { if (lo(l) + x < look.fromLeft) x = Math.min(rest, Math.max(x, Math.min(look.fromLeft - lo(l), free - look.clearOfPage - hi(me)))) }
  if (wheel || !picked) keep(must)
  else {
    const first = fan ? Math.min(...slices.map((n) => fan.cx - Math.cos(n.wedge.a0) * n.wedge.r1)) * z : lo(names)
    x = Math.min(x, Math.max(look.fromLeft - first, free - look.clearOfPage - hi(names)))
    // Moved up to somebody, with more names than there's room for: they stand in the middle of what's left
    if (!fan && !home && lo(names) + x < look.fromLeft) x = Math.min(x, free / 2 - me[0].x * z)
    keep(me)
  }
  return x
}
