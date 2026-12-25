// A hand on the opening before the map is ready. The picture moves the way the map will: the spot under the finger stays under it.
// The ground is flat from up here, so one picture of it can be shown from any nearby place exactly, and the map can carry on from there.
import type { Pose, Spot } from './scene.ts'

export interface Eye { x: number; z: number; d: number }
/** How high the map's ground is, where it's flat. */
export const GROUND = 0.08
const FOV = Math.tan((18 * Math.PI) / 180), Y = GROUND
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const ss = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
/** The map's own tilt: less steeply down as it comes closer, and on a phone a little steeper on the way from the opening's height. */
const tiltAt = (p: Pose, d: number) => p.pitch - 17 * (ss(24, 66, p.d) - ss(24, 66, d)) + 11 * (ss(96, 168, p.d) - ss(96, 168, d))
/** How far a hand can take the picture before the map is there. The map allows all of it, so nothing jumps back. */
export const within = (p: Pose, e: Eye): Eye => ({ x: clamp(e.x, p.x - 16, p.x + 16), z: clamp(e.z, p.z - 20, p.z + 20), d: clamp(e.d, p.d * 0.55, p.d) })

type M3 = number[]
/** From a spot on the ground to the screen, before dividing by how far away it is. */
function eyeOf(p: Pose, e: Eye, W: number, H: number): M3 {
  const a = (tiltAt(p, e.d) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), k = H / 2 / FOV
  const dy = Y - 0.35 - s * e.d, back = c * e.d - e.z, far = c * back - s * dy, up = s * back + c * dy, mid = H / 2 - p.up * H
  return [k, (W / 2) * c, (W / 2) * far - k * e.x, 0, mid * c - k * s, mid * far - k * up, 0, c, far]
}
const inv = (m: M3): M3 => {
  const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = a * A + b * B + c * C
  return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map((v) => v / D)
}
const mul = (a: M3, b: M3): M3 => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * b[c] + a[r * 3 + 1] * b[c + 3] + a[r * 3 + 2] * b[c + 6]))
const put = (m: M3, x: number, y: number) => { const w = m[6] * x + m[7] * y + m[8]; return { x: (m[0] * x + m[1] * y + m[2]) / w, y: (m[3] * x + m[4] * y + m[5]) / w, w } }

/** The spot on the ground under a finger. */
export const under = (p: Pose, e: Eye, W: number, H: number, at: Spot) => { const g = put(inv(eyeOf(p, e, W, H)), at.x, at.y); return { x: g.x, z: g.y } }
/** Move so that a spot on the ground is under the finger again. */
export function hold(p: Pose, e: Eye, W: number, H: number, spot: { x: number; z: number }, at: Spot): Eye { const g = under(p, e, W, H, at); return within(p, { x: e.x + spot.x - g.x, z: e.z + spot.z - g.z, d: e.d }) }
/** A wheel or two fingers: closer or farther, keeping what's under the hand where it is. */
export function closer(p: Pose, e: Eye, W: number, H: number, by: number, at: Spot): Eye { return hold(p, within(p, { ...e, d: e.d * by }), W, H, under(p, e, W, H, at), at) }

/** Where everything in the picture goes when it's seen from somewhere else: a style for the flat parts, and a spot and a size for a face.
 * `slip` is how far down the screen the map has slid its picture, which it does on the way to where it lands. */
export function seenFrom(p: Pose, e: Eye, W: number, H: number, slip = 0) {
  const back = inv(eyeOf(p, p, W, H)), raw = mul(eyeOf({ ...p, up: p.up - slip / H }, e, W, H), back), m = raw.map((v) => v / raw[8]), size = Math.sqrt(p.d / e.d)
  return {
    flat: `matrix3d(${[m[0], m[3], 0, m[6], m[1], m[4], 0, m[7], 0, 0, 1, 0, m[2], m[5], 0, 1].map((v) => +v.toPrecision(9)).join()})`,
    spot: (s: Spot) => { const q = put(m, s.x, s.y); return { x: q.x, y: q.y } }, size,
    /** And back: where something has to be in the picture to be seen at this spot. */
    from: (s: Spot) => { const q = put(inv(m), s.x, s.y); return { x: q.x, y: q.y } },
  }
}
