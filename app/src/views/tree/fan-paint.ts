// The colored pieces of the fan. Names and faces are people, and the stage has those.
import type { FanNode, FanScene } from './fan.ts'
import { look } from './look.ts'

export interface FanLight { /** 0 to 1: how far it's opened */ open: number; zoom: number; /** everybody on the lit way down to Conor */ way: ReadonlySet<string>; /** how far everybody else has faded back */ pick: number; /** the piece the card is about */ dot: string | null; /** who a search is looking for, and how far the rest have faded back */ lit: ReadonlySet<string> | null; seek: number }
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), WALL = rgb(look.wall)
const mix = (a: number[], b: number[], t: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(' ')})`
const tints = new Map<string, number[]>(), tint = (h: string) => { let c = tints.get(h); if (!c) tints.set(h, (c = rgb(h))); return c }

/** Red bands across the way to Conor, from the inner edge of a piece to its outer one. */
function stripes(g: CanvasRenderingContext2D, cx: number, cy: number, r0: number, r1: number, a0: number, a1: number, w: number) {
  g.fillStyle = look.red
  for (let r = r0; r < r1; r += w * 2) { const out = Math.min(r1, r + w); g.beginPath(); g.arc(cx, cy, out, a0, a1); g.arc(cx, cy, r, a1, a0, true); g.closePath(); g.fill() }
}

export function drawFan(g: CanvasRenderingContext2D, s: FanScene, l: FanLight) {
  const { cx, cy } = s; let dot: FanNode | null = null; const path: { n: FanNode; out: number }[] = []
  g.save(); g.lineWidth = look.gap / l.zoom; g.strokeStyle = look.wall; g.globalAlpha = Math.min(1, l.open * 1.6)
  for (const n of s.nodes as FanNode[]) {
    if (!n.slot?.back) continue
    // the rings open one after the other, from Conor outward
    const t = Math.min(1, Math.max(0, l.open * 1.7 - (n.slot.back / s.last) * 0.7)); if (t <= 0) continue
    const { a0, a1, r0, r1 } = n.wedge, on = l.way.has(n.key), out = r0 + (r1 - r0) * t, back = Math.min(0.5, (n.slot.back - 1) * 0.034), faded = l.lit && !(n.id && l.lit.has(n.id)) ? l.seek * 0.62 : 0
    if (on) path.push({ n, out })
    g.fillStyle = mix(tint(n.tint), WALL, Math.max(on && !s.wheel ? 0 : back, faded, on || s.wheel ? 0 : l.pick * look.faded))
    if (s.wheel && on) { if (n.key === l.dot) dot = n; continue }
    g.beginPath(); g.arc(cx, cy, out, a0 + Math.PI, a1 + Math.PI); g.arc(cx, cy, r0, a1 + Math.PI, a0 + Math.PI, true); g.closePath(); g.fill()
    // the space between two pieces gets thinner as they do, so the smallest ones can still be seen
    g.lineWidth = Math.min(look.gap / l.zoom, (a1 - a0) * r0 * 0.4); g.stroke()
    if (n.key === l.dot) dot = n
  }
  if (!s.wheel) around(g, cx, cy, path, l.zoom)
  // On a phone the way is filled in, and never so thin that a thumb loses it
  else for (const { n, out } of path) {
    const { r0 } = n.wedge, mid = (n.wedge.a0 + n.wedge.a1) / 2, half = Math.max((n.wedge.a1 - n.wedge.a0) / 2, 1.6 / r0), a0 = mid - half + Math.PI, a1 = mid + half + Math.PI
    if (n.story) { g.fillStyle = mix(tint(n.tint), WALL, 0); g.beginPath(); g.arc(cx, cy, out, a0, a1); g.arc(cx, cy, r0, a1, a0, true); g.closePath(); g.fill(); stripes(g, cx, cy, r0, out, a0, a1, Math.min(look.stripe, (out - r0) * 0.55)) }
    else { g.fillStyle = look.red; g.beginPath(); g.arc(cx, cy, out, a0, a1); g.arc(cx, cy, r0, a1, a0, true); g.closePath(); g.fill(); g.lineWidth = Math.min(look.gap, half * r0 * 0.8); g.stroke() }
  }
  // at the very end of the way, or in the middle when there's more beyond. A name that's showing says it by itself
  if (dot && (s.wheel || dot.from > l.zoom)) { const { a0, a1, r0, r1 } = dot.wedge, a = (a0 + a1) / 2, r = dot.slot!.left || dot.slot!.right ? (r0 + r1) / 2 : r1; g.beginPath(); g.arc(cx - Math.cos(a) * r, cy - Math.sin(a) * r, 6 / l.zoom, 0, 7); g.fillStyle = look.dot; g.fill(); g.strokeStyle = look.rim; g.lineWidth = 1.25 / l.zoom; g.stroke() }
  g.restore()
}

/** One red line around the whole way to Conor, broken around the pieces we only have a family story for. */
function around(g: CanvasRenderingContext2D, cx: number, cy: number, path: { n: FanNode; out: number }[], zoom: number) {
  g.strokeStyle = look.red; g.lineWidth = look.markWidth / zoom; const P = Math.PI
  for (const story of [false, true]) {
    g.beginPath()
    path.forEach(({ n, out }, i) => {
      if (n.story !== story) return
      const { a0, a1, r0 } = n.wedge, next = path[i + 1]?.n.wedge, put = (r: number, a: number) => g.moveTo(cx - Math.cos(a) * r, cy - Math.sin(a) * r), to = (r: number, a: number) => g.lineTo(cx - Math.cos(a) * r, cy - Math.sin(a) * r)
      if (!i) { put(r0, a0); g.arc(cx, cy, r0, a0 + P, a1 + P) }
      put(r0, a0); to(out, a0); if (next) { g.arc(cx, cy, out, a0 + P, next.a0 + P) } else g.arc(cx, cy, out, a0 + P, a1 + P)
      put(r0, a1); to(out, a1); if (next) g.arc(cx, cy, out, a1 + P, next.a1 + P, true)
    })
    g.lineCap = story ? 'butt' : 'round'; g.setLineDash(story ? look.broken.map((x) => x / zoom) : []); g.stroke()
  }
  g.setLineDash([])
}
