/**
 * How things move here, in one place. The styles have the same numbers in motion.css.
 * Three lengths, one curve for arriving and one for leaving, and one spring for whatever a finger moves. Nothing bounces.
 */
export const QUICK = 140, CALM = 260, STILL = 120
/** Glass, like a panel or the search field, opening from what was pressed and going back to it. The styles have the same three in system.css. */
export const OPEN = 460, SHUT = 260, GLASS = 'cubic-bezier(.22, 1, .36, 1)'
export const ARRIVE = 'cubic-bezier(.22, .68, .2, 1)', LEAVE = 'cubic-bezier(.4, 0, .5, 1)'
/** How stiff the spring is. At 17 it covers nine tenths of the way in about 230 ms, and it never passes its mark. */
export const SPRING = 17

/** Set from the system's setting or the site's own switch: short fades, and nothing moves by itself. */
export const isStill = () => document.documentElement.dataset.still === 'true'

/** A critically damped spring, solved exactly, so it lands the same at any frame rate. Gives how far off it still is, and its speed. */
export const spring = (off: number, speed: number, t: number, k = SPRING): [number, number] => { const b = speed + k * off, e = Math.exp(-k * t); return [(off + b * t) * e, (speed - k * b * t) * e] }
/** A flick faster than this would carry it past the mark and back, so it arrives at the fastest speed that doesn't. */
export const tame = (off: number, speed: number, k = SPRING) => (off * speed < 0 && Math.abs(speed) > k * Math.abs(off) ? -k * off : speed)

export interface Moving { now(): { x: number[]; v: number[] }; stop(): { x: number[]; v: number[] } }
/**
 * Lets go of something and sends it to `to` with the speed it already has, in pixels. The whole path is worked out up front and
 * handed to the browser, so it stays smooth while the flight keeps the page busy, and it can be caught anywhere on the way.
 * Put the thing where it ends up first: this only plays on top of that.
 */
export function settle(el: Element, from: number[], to: number[], speed: number[], draw: (x: number[]) => Keyframe, end?: () => void, k = SPRING): Moving {
  const off = from.map((x, i) => x - to[i]), v = off.map((o, i) => tame(o, speed[i] ?? 0, k))
  const at = (t: number) => { const s = off.map((o, i) => spring(o, v[i], t, k)); return { x: s.map((a, i) => to[i] + a[0]), v: s.map((a) => a[1]) } }
  const frames: Keyframe[] = []
  let n = 0
  for (; n < 60; n++) { const s = at(n / 60); frames.push(draw(s.x)); if (n > 1 && s.x.every((x, i) => Math.abs(x - to[i]) < 0.4 && Math.abs(s.v[i]) < 12)) break }
  frames.push(draw(to))
  const long = (frames.length - 1) / 60, a = el.animate(frames, { duration: long * 1000 })
  if (end) a.onfinish = end
  const now = () => at(Math.min(long, Number(a.currentTime ?? 0) / 1000))
  return { now, stop: () => { const s = now(); a.onfinish = null; a.cancel(); return s } }
}

/** Past an end it still follows the finger, less and less, and never farther than `room`. */
export const resist = (d: number, room: number) => (1 - 1 / ((d * 0.5) / room + 1)) * room

/** How fast a finger is going, in pixels a second, from its last tenth of a second. Holding still before letting go counts as no speed. */
export class Pace {
  private was: [number, number, number][] = []
  add(e: PointerEvent) { this.was.push([e.timeStamp, e.clientX, e.clientY]); while (this.was.length > 2 && e.timeStamp - this.was[0][0] > 100) this.was.shift() }
  speed(e: PointerEvent): [number, number] {
    const a = this.was[0], b = this.was[this.was.length - 1]
    if (!a || a === b || e.timeStamp - b[0] > 80) return [0, 0]
    const t = Math.max(8, b[0] - a[0]) / 1000
    return [(b[1] - a[1]) / t, (b[2] - a[2]) / t]
  }
}
