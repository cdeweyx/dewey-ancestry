import { spring } from '../../motion.ts'
import type { Bar } from './lives.ts'

/** Where one line goes: its middle, its thickness, and how strongly it's drawn. 0 is pale, 1 is alive at the same time, 2 is picked. `open` is 1 when an end with no plain year shows its dots. `show` is how much of it can be seen: nothing at all behind a close family. */
export interface Spot { y: number; h: number; shade: 0 | 1 | 2; open: 0 | 1; show: number }
interface Now { y: number; vy: number; h: number; dark: number; open: number; show: number }
const there = (s: Spot): Now => ({ y: s.y, vy: 0, h: s.h, dark: s.shade, open: s.open, show: s.show })

/** Draws everybody's line, and moves them up and down. It never moves one sideways, and it draws nothing while nothing moves. */
export class Crowd {
  private ctx: CanvasRenderingContext2D
  private bars: Bar[] = []; private to: Spot[] = []; private from: Now[] = []
  private began = 0; private frame = 0; private dpr = 1; private wide = 0; private tall = 0
  constructor(private el: HTMLCanvasElement, private dots: number, private least: number) { this.ctx = el.getContext('2d')! }

  size(w: number, h: number) {
    const dpr = Math.min(3, devicePixelRatio || 1)
    if (w === this.wide && h === this.tall && dpr === this.dpr) return
    this.wide = w; this.tall = h; this.dpr = dpr
    this.el.width = Math.round(w * dpr); this.el.height = Math.round(h * dpr)
  }
  /** Sends every line to its place. With the same lines as before it starts from wherever they are now, at the speed they have. */
  go(bars: Bar[], to: Spot[], move: boolean, t = performance.now()) {
    const same = bars === this.bars && this.to.length === to.length
    this.from = same && move ? this.at(t) : to.map(there)
    this.bars = bars; this.to = to; this.began = t
    cancelAnimationFrame(this.frame)
    if (same && move) this.frame = requestAnimationFrame(this.tick); else this.draw(this.from)
  }
  stop() { cancelAnimationFrame(this.frame) }

  private at(t: number): Now[] {
    const s = Math.max(0, t - this.began) / 1000, [left] = spring(1, 0, s)
    return this.to.map((to, i) => { const a = this.from[i], [off, vy] = spring(a.y - to.y, a.vy, s); return { y: to.y + off, vy, h: to.h + (a.h - to.h) * left, dark: to.shade + (a.dark - to.shade) * left, open: to.open + (a.open - to.open) * left, show: to.show + (a.show - to.show) * left } })
  }
  private tick = (t: number) => {
    const now = this.at(t), rest = t - this.began > 700
    this.draw(rest ? this.to.map(there) : now)
    if (rest) { this.from = this.to.map(there); this.began = -1e9 } else this.frame = requestAnimationFrame(this.tick)
  }
  private draw(now: Now[]) {
    const { ctx, dpr } = this, css = getComputedStyle(this.el), px = (v: number) => Math.round(v * dpr) / dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, this.wide, this.tall)
    // Pale lines first, then the dark ones over them, then whoever is picked.
    const pass = (color: string, how: (d: number) => number) => {
      ctx.fillStyle = color
      for (let i = 0; i < now.length; i++) {
        const n = now[i], a = Math.min(1, how(n.dark)) * n.show; if (a <= 0.01) continue
        const b = this.bars[i], h = Math.max(1 / dpr, px(n.h)), y = px(n.y - h / 2), x0 = px(b.x0), x1 = px(b.x1)
        const speck = speckOf(b, this.least) // a life this short, with both ends unsure, is all dots, or the line would be a lump between them
        ctx.globalAlpha = speck ? a * (1 - Math.min(1, n.open)) : a
        if (x1 > x0) ctx.fillRect(x0, y, x1 - x0, h)
        if (n.open <= 0.01) continue
        ctx.globalAlpha = a * Math.min(1, n.open)
        const d = Math.min(h, this.dots > 8 ? 2.5 : 1.5), step = this.dots / 3
        if (speck) { for (let k = 0; k < 6; k++) ctx.fillRect(b.a + ((b.z - b.a) / 6) * (k + 0.5) - d / 2, n.y - d / 2, d, d); continue }
        for (let k = 0; k < 3; k++) {
          if (b.life.start === 'dots' && !b.life.guess) ctx.fillRect(b.x0 - step * (k + 1) + (step - d) / 2, n.y - d / 2, d, d)
          if (b.life.end === 'dots') ctx.fillRect(b.x1 + step * k + (step - d) / 2 + (x1 > x0 ? 0.5 : 0), n.y - d / 2, d, d)
        }
      }
    }
    pass(css.borderTopColor, (d) => 1 - d); pass(css.outlineColor, (d) => (d < 1 ? d : 2 - d)); pass(css.color, (d) => d - 1)
    ctx.globalAlpha = 1
  }
}

const speckOf = (b: Bar, least: number) => b.life.start === 'dots' && b.life.end === 'dots' && !b.life.guess && b.x1 - b.x0 <= least + 0.5

/** The line nearest a point that can be seen, no farther than `reach`. A line right under the point always wins over one beside it. */
export function nearest(bars: Bar[], spots: Spot[], x: number, y: number, reach: number): number {
  let best = -1, least = reach
  for (let i = 0; i < bars.length; i++) {
    if (!spots[i].show) continue
    const b = bars[i], dx = Math.max(b.a - x, 0, x - b.z), dy = Math.abs(spots[i].y - y), d = Math.hypot(dx, dy)
    if (d < least) { least = d; best = i }
  }
  return best
}
