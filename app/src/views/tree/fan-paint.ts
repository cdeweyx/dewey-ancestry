// The colored pieces of the fan. Names and faces are people, and the stage has those.
import type { FanNode, FanScene } from './fan.ts'
import { look } from './look.ts'

export interface FanLight { /** 0 to 1: how far it's opened */ open: number; zoom: number; /** everybody on the lit way down to Conor */ way: ReadonlySet<string>; /** how far everybody else has faded back */ pick: number; /** the piece the card is about */ dot: string | null; /** who a search is looking for, and how far the rest have faded back */ lit: ReadonlySet<string> | null; seek: number }
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), WALL = rgb(look.wall)
const mix = (a: number[], b: number[], t: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(' ')})`
const tints = new Map<string, number[]>(), tint = (h: string) => { let c = tints.get(h); if (!c) tints.set(h, (c = rgb(h))); return c }

export function drawFan(g: CanvasRenderingContext2D, s: FanScene, l: FanLight) {
  const { cx, cy } = s; let dot: FanNode | null = null; const path: { n: FanNode; out: number }[] = []
  g.save(); g.strokeStyle = look.wall; g.globalAlpha = Math.min(1, l.open * 1.6)
  for (const n of s.nodes as FanNode[]) {
    if (!n.slot?.back) continue
    // the rings open one after the other, from Conor outward
    const t = Math.min(1, Math.max(0, l.open * 1.7 - (n.slot.back / s.last) * 0.7)); if (t <= 0) continue
    const { a0, a1, r0, r1 } = n.wedge, on = l.way.has(n.key), out = r0 + (r1 - r0) * t, back = s.wheel ? Math.min(0.34, Math.max(0, n.slot.back - 2) * 0.028) : Math.min(0.5, Math.max(0, n.slot.back - 2) * 0.045), sought = l.lit && !(n.id && l.lit.has(n.id)) ? l.seek * 0.62 : 0
    if (on) path.push({ n, out })
    if (n.key === l.dot) dot = n
    g.fillStyle = mix(tint(n.tint), WALL, Math.max(on ? back * (1 - l.pick) : Math.min(0.75, back + l.pick * look.faded), sought))
    g.beginPath(); g.arc(cx, cy, out, a0 + Math.PI, a1 + Math.PI); g.arc(cx, cy, r0, a1 + Math.PI, a0 + Math.PI, true); g.closePath(); g.fill()
    // the space between two pieces gets thinner as they do, so the smallest ones can still be seen
    g.lineWidth = Math.min((n.slot.back < 4 && !s.wheel ? look.gap + 0.5 : look.gap) / l.zoom, (a1 - a0) * r0 * 0.2, (r1 - r0) * 0.15); g.stroke()
  }
  around(g, s, path, l.zoom)
  // A name that's showing says who it is by itself
  if (dot && (s.wheel ? !dot.label?.lines.length : dot.from > l.zoom)) { const { a0, a1, r0, r1 } = dot.wedge, a = (a0 + a1) / 2, r = (r0 + r1) / 2; g.beginPath(); g.arc(cx - Math.cos(a) * r, cy - Math.sin(a) * r, (s.wheel ? 7 : Math.max(4.5, Math.min(6, (r1 - r0) * 0.34 * l.zoom, (a1 - a0) * r * 0.34 * l.zoom))) / l.zoom, 0, 7); g.fillStyle = look.dot; g.fill(); g.strokeStyle = look.rim; g.lineWidth = 1.6 / l.zoom; g.stroke() }
  g.restore()
}

/** One red edge around the whole way to Conor. Where the pieces get thinner than their own edge it gives way to one line, out to the last of them. A step that's only a family story is broken. */
function around(g: CanvasRenderingContext2D, { cx, cy, wheel }: FanScene, path: { n: FanNode; out: number }[], zoom: number) {
  g.strokeStyle = look.red; g.lineWidth = look.markWidth / zoom; g.lineJoin = 'round'
  const P = Math.PI, slim = path.findIndex(({ n }) => (n.wedge.a1 - n.wedge.a0) * n.wedge.r0 * zoom < (n.slot!.back > look.sliver[wheel ? 1 : 0] ? 30 : 9))
  // A phone's dot is bigger than the pieces it's about, so the edge stops far enough short of it for the line to show.
  const last = path.at(-1)?.n.wedge, short = wheel && last && (slim >= 0 || last.r1 - last.r0 < 18) ? path.findIndex(({ n }) => n.wedge.r1 > (last.r0 + last.r1) / 2 - 14) : -1, thin = short > 1 && (slim < 0 || short < slim) ? short : slim, edge = thin < 0 ? path : path.slice(0, thin), tail = thin < 0 ? [] : path.slice(thin)
  for (const story of [false, true]) {
    g.beginPath(); const put = (r: number, a: number) => g.moveTo(cx - Math.cos(a) * r, cy - Math.sin(a) * r), to = (r: number, a: number) => g.lineTo(cx - Math.cos(a) * r, cy - Math.sin(a) * r)
    edge.forEach(({ n, out }, i) => {
      if (n.story !== story) return
      const { a0, a1, r0 } = n.wedge, next = edge[i + 1]?.n.wedge
      if (!i) { put(r0, a0); g.arc(cx, cy, r0, a0 + P, a1 + P) }
      put(r0, a0); to(out, a0); g.arc(cx, cy, out, a0 + P, (next ? next.a0 : a1) + P)
      put(r0, a1); to(out, a1); if (next) g.arc(cx, cy, out, a1 + P, next.a1 + P, true)
    })
    tail.forEach(({ n, out }, i) => {
      if (n.story !== story) return
      // on a phone it runs straight out to them. Everybody on the way is in line with it, since each piece stands over the one before
      const mid = (w: FanNode['wedge']) => { const { a0, a1 } = wheel ? last! : w; return (a0 + a1) / 2 }, before = i ? tail[i - 1] : edge.at(-1)
      if (before) put(i ? (before.n.wedge.r0 + before.out) / 2 : before.out, mid(i ? before.n.wedge : n.wedge)); else put(n.wedge.r0, mid(n.wedge))
      to((n.wedge.r0 + out) / 2, mid(n.wedge))
    })
    g.lineCap = story ? 'butt' : 'round'; g.setLineDash(story ? (!wheel ? look.broken : edge.some(({ n }) => n.story) ? look.wheelBroken : look.wheelFine).map((x) => x / zoom) : []); g.stroke()
  }
  g.setLineDash([])
}
