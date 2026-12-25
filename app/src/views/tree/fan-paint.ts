// The colored pieces of the fan. Names and faces are people, and the stage has those.
import type { FanNode, FanScene } from './fan.ts'
import { look } from './look.ts'

export interface FanLight { /** 0 to 1: how far it's opened */ open: number; zoom: number; /** everybody on the lit way down to Conor */ way: ReadonlySet<string>; /** who's pointed at */ over: string | null; /** the piece the card is about */ dot: string | null; /** who a search is looking for, and how far the rest have faded back */ lit: ReadonlySet<string> | null; seek: number }
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), WALL = rgb(look.wall), INK = rgb(look.ink)
const mix = (a: number[], b: number[], t: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(' ')})`
const tints = new Map<string, number[]>(), tint = (h: string) => { let c = tints.get(h); if (!c) tints.set(h, (c = rgb(h))); return c }

/** Red bands across the way to Conor, from the inner edge of a piece to its outer one. */
function stripes(g: CanvasRenderingContext2D, cx: number, cy: number, r0: number, r1: number, a0: number, a1: number, w: number) {
  g.fillStyle = look.red
  for (let r = r0; r < r1; r += w * 2) { const out = Math.min(r1, r + w); g.beginPath(); g.arc(cx, cy, out, a0, a1); g.arc(cx, cy, r, a1, a0, true); g.closePath(); g.fill() }
}

export function drawFan(g: CanvasRenderingContext2D, s: FanScene, l: FanLight) {
  const { cx, cy } = s; let dot: FanNode | null = null
  g.save(); g.lineWidth = look.gap / l.zoom; g.strokeStyle = look.wall; g.globalAlpha = Math.min(1, l.open * 1.6)
  for (const n of s.nodes as FanNode[]) {
    if (!n.slot?.back) continue
    // the rings open one after the other, from Conor outward
    const t = Math.min(1, Math.max(0, l.open * 1.7 - (n.slot.back / s.last) * 0.7)); if (t <= 0) continue
    const { a0, a1, r0, r1 } = n.wedge, on = l.way.has(n.key), out = r0 + (r1 - r0) * t, back = Math.min(0.5, (n.slot.back - 1) * 0.034), faded = l.lit && !(n.id && l.lit.has(n.id)) ? l.seek * 0.62 : 0
    g.fillStyle = on && !n.story ? look.red : l.over === n.key ? mix(tint(n.tint), INK, 0.1) : mix(tint(n.tint), WALL, Math.max(back, faded))
    const piece = () => { g.beginPath(); g.arc(cx, cy, out, a0 + Math.PI, a1 + Math.PI); g.arc(cx, cy, r0, a1 + Math.PI, a0 + Math.PI, true); g.closePath() }
    piece(); g.fill()
    if (on && n.story) { stripes(g, cx, cy, r0, out, a0 + Math.PI, a1 + Math.PI, look.stripe / l.zoom); piece() }
    g.stroke()
    if (n.key === l.dot) dot = n
  }
  if (dot) { const a = (dot.wedge.a0 + dot.wedge.a1) / 2, r = (dot.wedge.r0 + dot.wedge.r1) / 2; g.beginPath(); g.arc(cx - Math.cos(a) * r, cy - Math.sin(a) * r, 6.5 / l.zoom, 0, 7); g.fillStyle = look.dot; g.fill(); g.strokeStyle = look.rim; g.lineWidth = 1.25 / l.zoom; g.stroke() }
  g.restore()
}
