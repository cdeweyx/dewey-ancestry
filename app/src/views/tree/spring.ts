// Springs that can be caught and turned around at any point. Each is solved exactly for the time that's gone by, so a slow frame lands in the same place.
/** How long it takes to answer, in seconds, and how much it holds back. 1 never passes its mark. */
export type Feel = readonly [number, number]
/** What one frame does to every spring with the same feel. Worked out once a frame, however many people are moving. */
export interface Tick { a: number; b: number; c: number; d: number }
export function tick([answer, hold]: Feel, t: number): Tick {
  const w = (Math.PI * 2) / answer
  if (hold >= 1) { const e = Math.exp(-w * t); return { a: (1 + w * t) * e, b: t * e, c: -w * w * t * e, d: (1 - w * t) * e } }
  const z = hold * w, q = w * Math.sqrt(1 - hold * hold), e = Math.exp(-z * t), cos = Math.cos(q * t), sin = Math.sin(q * t)
  return { a: e * (cos + (z / q) * sin), b: (e * sin) / q, c: (-e * w * w * sin) / q, d: e * (cos - (z / q) * sin) }
}
/** One number on its way somewhere. */
export class Spring {
  x: number; v = 0; to: number
  constructor(x: number) { this.x = this.to = x }
  /** Whether it's still on its way. `near` is close enough. */
  step(k: Tick, near = 0.002): boolean {
    const o = this.x - this.to; if (o === 0 && this.v === 0) return false
    this.x = this.to + o * k.a + this.v * k.b; this.v = o * k.c + this.v * k.d
    if (Math.abs(this.x - this.to) < near && Math.abs(this.v) < near * 12) { this.x = this.to; this.v = 0; return false }
    return true
  }
  set(x: number) { this.x = this.to = x; this.v = 0 }
}
