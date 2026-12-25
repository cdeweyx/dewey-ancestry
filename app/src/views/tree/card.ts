// Where the card goes for whoever's pointed at in the fan: close by, and never over a name, a picture or the red edge.
import type { Box } from './box.ts'
import { skyOver, type FanNode, type FanScene } from './fan.ts'
import { look } from './look.ts'

type Pt = [number, number]
export interface Hang {
  /** the dot, or their name and picture. `beside` puts it right next to their picture, level with it */
  by: Box; beside: boolean
  w: number; h: number
  /** where the whole card has to stay */
  room: Box
  /** every name and picture there is */
  names: Box[]
  /** points along the red edge */
  red: Pt[]
  /** whether there's a slice there */
  slice(x: number, y: number): boolean
  /** where it hangs now, from the middle of `by`. It stays there as long as it can */
  was: Pt | null
}
const far = (a: Box, l: number, t: number, w: number, h: number) => Math.hypot(Math.max(l - a.x1, 0, a.x0 - l - w), Math.max(t - a.y1, 0, a.y0 - t - h))

export function cardSpot({ by, beside, w, h, room, names, red, slice, was }: Hang): Pt {
  const fit = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v)), mx = (by.x0 + by.x1) / 2, my = (by.y0 + by.y1) / 2, [near, most] = look.card.off
  const clear = (l: number, t: number, pad: number) => l >= room.x0 && t >= room.y0 && l + w <= room.x1 && t + h <= room.y1
    && !names.some((b) => b.x0 < l + w + pad && b.x1 > l - pad && b.y0 < t + h + pad && b.y1 > t - pad) && !red.some(([x, y]) => x > l - pad && x < l + w + pad && y > t - pad && y < t + h + pad)
  if (beside) for (const l of [by.x1 + look.card.beside, by.x0 - look.card.beside - w]) { const t = fit(my - h / 2, room.y0, room.y1 - h); if (clear(l, t, 3)) return [l, t] }
  if (was) { const l = mx + was[0], t = my + was[1], d = far(by, l, t, w, h); if (d >= near - 1 && d <= most + 1 && clear(l, t, 3)) return [l, t] }
  // Open sky is best, then a pale slice nobody's named in
  for (const [pad, out] of [[8, most], [3, most], [3, 160], [3, 400]]) {
    let best: Pt | null = null, least = Infinity
    for (let t = Math.max(room.y0, by.y0 - h - out); t <= Math.min(room.y1 - h, by.y1 + out); t += 8) for (let l = Math.max(room.x0, by.x0 - w - out); l <= Math.min(room.x1 - w, by.x1 + out); l += 8) {
      const d = far(by, l, t, w, h); if (d < near || d > out || d >= least || !clear(l, t, pad)) continue
      let on = 0; for (const i of [0, 0.25, 0.5, 0.75, 1]) for (const j of [0, 0.5, 1]) if (slice(l + w * i, t + h * j)) on++
      const score = d + on * 3; if (score < least) { least = score; best = [l, t] }
    }
    if (best) return best
  }
  return [fit(mx - w / 2, room.x0, room.x1 - w), fit(by.y0 - near - h < room.y0 ? by.y1 + near : by.y0 - near - h, room.y0, room.y1 - h)]
}

const skies = new WeakMap<FanScene, (a: number) => number>()
export const sliceAt = (s: FanScene, x: number, y: number) => { let sky = skies.get(s); if (!sky) skies.set(s, (sky = skyOver(s))); return Math.hypot(x - s.cx, y - s.cy) < sky(Math.atan2(s.cy - y, s.cx - x)) }
/** The red edge, as points close enough together that a card can't slip between them. */
export function redOf(s: FanScene, way: ReadonlySet<string>, z: number): Pt[] {
  const out: Pt[] = [], put = (r: number, a: number) => out.push([s.cx - Math.cos(a) * r, s.cy - Math.sin(a) * r]), lit = (s.nodes as FanNode[]).filter((n) => n.slot?.back && way.has(n.key))
  for (const n of lit) {
    const { a0, a1, r0, r1 } = n.wedge, next = lit.find((q) => q.slot!.child === n.slot)?.wedge, up = Math.max(1, Math.ceil(((r1 - r0) * z) / 24)), over = Math.max(1, Math.ceil(((a1 - a0) * r1 * z) / 24))
    for (let i = 0; i <= up; i++) for (const a of [a0, a1]) put(r0 + ((r1 - r0) * i) / up, a)
    for (let j = 0; j <= over; j++) { const a = a0 + ((a1 - a0) * j) / over; if (!next || a <= next.a0 || a >= next.a1) put(r1, a); if (n.slot!.back === 1) put(r0, a) }
  }
  return out
}
