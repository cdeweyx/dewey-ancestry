// The fan: only the people Conor comes from, one ring for each generation, with a color for each grandparent's side.
import type { Kin, Slot } from './kin.ts'
import { faceSize, isStory, type Room } from './layout.ts'
import { look, nameSize, twoLines, wide } from './look.ts'
import type { Label, Node, Scene, Wedge } from './scene.ts'

export interface FanNode extends Node { wedge: Wedge; /** its color before it pales */ tint: string; /** all we have for this step is a family story */ story: boolean }
export interface FanScene extends Scene { cx: number; cy: number; /** the whole circle, with no names in it */ wheel: boolean; far: number; last: number }

/** Half a circle on a computer, so every name stays the right way up. The whole wheel on a phone, where a thumb finds the names. */
export function fanLayout(kin: Kin, room: Room, wheel = false): FanScene {
  const turn = wheel ? Math.PI * 2 - 0.03 : Math.PI, kids = (s: Slot) => [s.left, s.right].filter((x): x is Slot => !!x)
  // Room goes by the square root of how many lines end out there. A side we know a lot about is bigger, and one we don't is still somebody.
  const ends = new Map<Slot, number>(), count = (s: Slot): number => { const n = kids(s).reduce((a, k) => a + count(k), 0) || 1; ends.set(s, n); return n }
  count(kin.you)
  const last = kin.slots.at(-1)!.back, thick = (n: number) => look.rings[Math.min(n, look.rings.length) - 1] * (wheel ? 1.1 - 0.5 * Math.min(1, n / 9) : 1), hole = wheel ? look.hole * 1.15 : look.hole
  let far = hole; for (let n = 1; n <= last; n++) far += thick(n)
  const W = (room.width - room.side * 2) / 2, H = room.height - room.top - room.bottom, low = hole * 0.62
  const k = wheel ? Math.min(W, H / 2) / far : Math.min(W, H - low) / far, cx = room.width / 2, cy = wheel ? room.top + H / 2 : room.height - room.bottom - low * Math.min(1, k * 1.1)
  const edge = [hole * k]; for (let n = 1; n <= last; n++) edge.push(edge[n - 1] + thick(n) * k)

  // One color for each grandparent we know. A parent with two of them gets the one in between, and with one gets that one's.
  const known = [...new Set(kin.slots.flatMap((s) => (s.branch === null ? [] : [s.branch])))].sort((a, b) => a - b), tintOf = (s: Slot): string => {
    if (s.branch !== null) return look.sides[known.indexOf(s.branch) % look.sides.length]
    const on = [...new Set(kids(s).map(tintOf))]; return on.length === 1 ? on[0] : on.length ? look.both : look.sides[3]
  }

  const nodes: FanNode[] = []
  const put = (s: Slot, a0: number, a1: number) => {
    const p = s.person, w: Wedge = s.back ? { a0, a1, r0: edge[s.back - 1], r1: edge[s.back] } : { a0, a1, r0: 0, r1: edge[0] }
    const a = (a0 + a1) / 2, mid = (w.r0 + w.r1) / 2, deep = w.r1 - w.r0, arc = (a1 - a0) * mid, spot = (r: number, a: number): [number, number] => [cx - Math.cos(a) * r, cy - Math.sin(a) * r]
    let label: Label | null = null, from = 1, r = 0, fr = mid, fa = a
    if (s.back && !wheel) {
      const name = kin.name(p), plain = !p.name.known, size = s.back <= 2 ? 19 : s.back <= 4 ? 17 : 15, tw = (t: string) => wide(t, size, plain ? 'plain' : 'name')
      let ring = [w.r0, w.r1], swing = arc
      if (s.back <= 2 && (r = faceSize(p, Math.min(deep * 0.27, arc * 0.3, 34)))) { fr = w.r0 + r + deep * 0.06; ring = [fr + r, w.r1] }
      else if (s.back <= 4) { const need = Math.max(...twoLines(name).map(tw)) + 14, f = faceSize(p, deep * 0.3); if (f && arc > need + f * 2 + 10) { r = f; swing = arc - r * 2 - 8; fa = a0 + (r + (arc - need - r * 2) / 2) / mid } }
      const lie = (along: boolean, lines: string[]) => {
        const long = Math.max(...lines.map(tw)) + 4, high = lines.length * size * 1.02, r1 = (ring[0] + ring[1]) / 2, a1x = r && s.back > 2 ? fa + (r + 8 + (swing - 8) / 2) / mid : a
        // A straight name in a curved piece loses a little at both ends
        const sag = along ? long ** 2 / (8 * r1) : 0, [room, across] = along ? [Math.min(swing, (a1 - a0) * ring[0] - (arc - swing)) - 8, ring[1] - ring[0] - 5] : [ring[1] - ring[0] - 8, (a1 - a0) * w.r0 - 3]
        let z = 1; while (z < 400 && (long * nameSize(1, z) > room * z || high * nameSize(1, z) + (sag * nameSize(1, z) ** 2) / z > across * z)) z *= 1.08
        return { z, along, lines, long, high, r: r1, a: a1x }
      }
      const two = twoLines(name), tries = s.back <= 2 ? [lie(true, [name]), lie(true, two)] : [lie(true, two), lie(true, [name]), lie(false, two), lie(false, [name])], best = tries.reduce((x, y) => (y.z < x.z * 0.98 ? y : x))
      from = best.z <= 1.01 ? 1 : best.z
      if (from < 60) { const [lx, ly] = spot(best.r, best.a), [x, y] = spot(fr, fa); label = { lines: best.lines, face: plain ? 'plain' : 'name', size, at: 'piece', w: best.long, h: best.high, turn: best.along ? best.a - Math.PI / 2 : best.a < Math.PI / 2 ? best.a : best.a - Math.PI, dx: lx - x, dy: ly - y } }
    } else if (!s.back) { r = faceSize(p, wheel ? edge[0] * 0.92 : Math.min(edge[0] * 0.47, 44)); fr = 0 }
    const [x, y] = spot(fr, fa)
    nodes.push({ key: s.key, id: p.id, kind: r ? 'face' : 'twig', x, y, r, slot: s, branch: s.branch, label, from, out: s.child?.key ?? null, wedge: w, tint: s.back ? tintOf(s) : look.wall, story: isStory(s) })
    const ks = kids(s), sum = ks.reduce((n, x) => n + Math.sqrt(ends.get(x)!), 0)
    let at = a0; for (const x of ks) { const next = at + (a1 - a0) * (Math.sqrt(ends.get(x)!) / sum); put(x, at, next); at = next }
  }
  put(kin.you, wheel ? -Math.PI / 2 + 0.015 : 0, wheel ? -Math.PI / 2 + 0.015 + turn : turn)
  // Conor stands in the middle, on a computer with a sister or brother beside
  const you = nodes[0], brood = kin.siblings(kin.you.person), beside = !wheel && brood.length === 1 ? brood[0] : null, under = (t: string): Label => ({ lines: [t], face: 'name', size: 19, at: 'under', w: wide(t, 19), h: 19 * look.lead })
  Object.assign(you, { kind: you.r ? 'face' : 'name', x: cx - (beside ? you.r * 1.08 : 0), y: cy, label: wheel ? null : under(kin.name(kin.you.person)) })
  if (beside) { const r = faceSize(beside, you.r); nodes.push({ ...you, key: beside.id, id: beside.id, slot: null, kind: r ? 'face' : 'name', r, x: cx + you.r * 1.08, label: under(kin.name(beside).split(' ')[0]), out: 'you' }) }
  const zoom = wheel ? 1 : Math.max(3, ...nodes.filter((n) => n.label).map((n) => n.from)) * 1.1
  return { mode: 'fan', focus: kin.you.key, nodes, links: [], over: [], width: room.width, height: room.height, zoom, fits: true, cx, cy, wheel, far: far * k, last }
}

/** Whose piece a point is in. `near` also takes the closest one, for a thumb just past the edge. */
export function pieceAt(s: FanScene, x: number, y: number, near = false): FanNode | null {
  const dx = x - s.cx, dy = y - s.cy, r = Math.hypot(dx, dy); let a = Math.atan2(-dy, -dx); if (s.wheel && a < -Math.PI / 2) a += Math.PI * 2
  let best: FanNode | null = null
  for (const n of s.nodes as FanNode[]) { if (!n.slot?.back || a < n.wedge.a0 || a >= n.wedge.a1) continue; if (r >= n.wedge.r0 && r < n.wedge.r1) return n; if (near && r >= n.wedge.r1 && (!best || n.wedge.r1 > best.wedge.r1)) best = n }
  return best
}
