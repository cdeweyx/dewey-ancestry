// The fan: only the people you come from, one ring for each generation, with a color for each grandparent's side.
import type { Kin, Slot } from './kin.ts'
import { hasFace, type Room } from './layout.ts'
import { look, nameSize, twoLines, wide } from './look.ts'
import type { Label, Node, Scene, Wedge } from './scene.ts'

/** How a name lies in its piece: along the ring, or outward from the middle. */
export interface Lay { along: boolean; lines: string[]; size: number; /** middle of the name: how far out, and which way */ r: number; a: number }
export interface FanNode extends Node { wedge: Wedge; lay: Lay | null }
export interface FanScene extends Scene { cx: number; cy: number; nodes: Node[] }

export const FAN_ZOOM = 26

/** `turn` is how much of a circle it fills, in radians. A computer gets half of one, so every name stays the right way up. */
export function fanLayout(kin: Kin, room: Room, turn = Math.PI): FanScene {
  const kids = (s: Slot) => [s.left, s.right].filter((x): x is Slot => !!x)
  // Room goes by the square root of how many lines end out there. A side we know a lot about is bigger, and one we don't is still somebody.
  const ends = new Map<Slot, number>()
  const count = (s: Slot): number => { const n = kids(s).reduce((a, k) => a + count(k), 0) || 1; ends.set(s, n); return n }
  count(kin.you)
  const last = kin.slots.at(-1)!.back, thick = (n: number) => look.rings[Math.min(n, look.rings.length) - 1]
  let far = look.hole; for (let n = 1; n <= last; n++) far += thick(n)
  const spread = Math.min(1, turn / Math.PI), wideR = spread < 1 ? Math.sin(turn / 2) : 1
  const half = (room.width - room.side * 2) / 2, high = room.height - room.top - room.bottom, low = look.hole * 0.62
  const k = Math.min(half / wideR, high - low) / far, cx = room.width / 2, cy = room.height - room.bottom - low * Math.min(1, k * 1.1)
  const edge = [look.hole * k]; for (let n = 1; n <= last; n++) edge.push(edge[n - 1] + thick(n) * k)

  const nodes: FanNode[] = []
  const put = (s: Slot, a0: number, a1: number) => {
    const p = s.person, w: Wedge = s.back ? { a0, a1, r0: edge[s.back - 1], r1: edge[s.back] } : { a0, a1, r0: 0, r1: edge[0] }
    const a = (a0 + a1) / 2, face = !!p && hasFace(p), mid = (w.r0 + w.r1) / 2, deep = w.r1 - w.r0, arc = (a1 - a0) * mid
    let lay: Lay | null = null, from = 0, r = 0, fr = mid, fa = a
    if (s.back) {
      const name = p ? kin.name(p) : s.word, plain = !p || !p.name.known, size = s.back <= 2 ? 18 : s.back <= 4 ? 16 : 15, tw = (t: string) => wide(t, size, plain ? 'plain' : 'name')
      let ring = [w.r0, w.r1], swing = arc
      if (face && s.back <= 2) { r = Math.min(deep * 0.31, arc * 0.3, 34); fr = w.r0 + r + deep * 0.1; ring = [fr + r, w.r1] } else if (face) { const need = Math.max(...twoLines(name).map(tw)) + 14; if (arc > need + deep * 0.62) { r = deep * 0.3; swing = arc - r * 2 - 8; fa = a0 + (r + (arc - need - r * 2) / 2) / mid } }
      const lie = (along: boolean, lines: string[]) => {
        const long = Math.max(...lines.map(tw)), high = lines.length * size * 1.16, [room, across] = along ? [swing - 8, ring[1] - ring[0] - 5] : [ring[1] - ring[0] - 8, (a1 - a0) * w.r0 - 3]
        // near enough that both ways fit, with letters that grow a little on the way
        let z = 1; while (z < 400 && (long * nameSize(1, z, true) > room * z || high * nameSize(1, z, true) > across * z)) z *= 1.08
        return { z, lay: { along, lines, size, r: (ring[0] + ring[1]) / 2, a: r && s.back > 2 ? fa + (r + 8 + (swing - 8) / 2) / mid : a } }
      }
      const two = twoLines(name), tries = [lie(true, two), lie(true, [name]), lie(false, two), lie(false, [name])]
      if (s.back <= 2) [tries[0], tries[1]] = [tries[1], tries[0]]
      const best = tries.reduce((x, y) => (y.z < x.z * 0.98 ? y : x))
      lay = best.lay; from = best.z <= 1.01 ? 0 : best.z
    } else { r = Math.min(edge[0] * 0.47, 44); fr = 0 }
    const label: Label | null = lay && { lines: lay.lines, face: p?.name.known ? 'name' : 'plain', size: lay.size, at: 'on', w: 0, h: 0 }
    nodes.push({ key: s.key, id: p?.id ?? null, kind: !p ? 'word' : r ? 'face' : 'dot', x: cx - Math.cos(fa) * fr, y: cy - Math.sin(fa) * fr, r, forest: s.back > look.namedRows, slot: s, branch: s.branch, label, from, out: s.child?.key ?? null, wedge: w, lay })
    const ks = kids(s), sum = ks.reduce((n, x) => n + Math.sqrt(ends.get(x)!), 0)
    let at = a0; for (const x of ks) { const next = at + (a1 - a0) * (Math.sqrt(ends.get(x)!) / sum); put(x, at, next); at = next }
  }
  put(kin.you, (Math.PI - turn) / 2, (Math.PI + turn) / 2)
  // Conor stands in the middle, with a sister or brother beside
  const you = nodes[0], brood = kin.siblings(kin.you.person!), beside = brood.length === 1 ? brood[0] : null
  const small = { ...you, r: hasFace(kin.you.person!) ? you.r : 6 }
  Object.assign(you, small, { kind: hasFace(kin.you.person!) ? 'face' : 'dot', x: cx - (beside ? you.r * 1.08 : 0), y: cy, label: under(kin.name(kin.you.person!)) })
  if (beside) nodes.push({ ...you, key: beside.id, id: beside.id, slot: null, kind: hasFace(beside) ? 'face' : 'dot', r: hasFace(beside) ? you.r : 6, x: cx + you.r * 1.08, label: under(kin.name(beside).split(' ')[0]), out: 'you' })
  const zoom = Math.min(FAN_ZOOM, Math.max(3, ...nodes.map((n) => n.from)) * 1.1)
  return { mode: 'fan', focus: kin.you.key, picked: null, nodes, links: [], width: room.width, height: room.height, zoom, years: [], cx, cy }
}
const under = (t: string): Label => ({ lines: [t], face: 'name', size: 18, at: 'under', w: wide(t, 18), h: 18 * look.lead })

/** Whose piece a point is in. */
export function pieceAt(s: FanScene, x: number, y: number): FanNode | null {
  const dx = x - s.cx, dy = y - s.cy, r = Math.hypot(dx, dy), a = Math.atan2(-dy, -dx)
  return (s.nodes as FanNode[]).find((n) => n.slot && n.slot.back > 0 && r >= n.wedge.r0 && r < n.wedge.r1 && a >= n.wedge.a0 && a < n.wedge.a1) ?? null
}
