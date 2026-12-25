import type { Land } from './files.ts'
import { PAPER } from './plane.ts'

/** Where the paper sits on the screen: a spot on it lands at `x + spot * k`. */
export interface Cam { k: number; x: number; y: number }
/** Left, top, right, bottom */
export type Box = [number, number, number, number]
type Sheet = Pick<Land, 'x' | 'y' | 'w' | 'h'>
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

/** The names don't shrink with the map, so any smaller than this and they'd run into each other. */
export const LEAST = 0.8
/** The whole map: all of the paper that matters fits, and the picture runs off every edge of the window. A short window loses a little of the top and bottom instead of getting a tiny map. */
export function whole(W: number, H: number, map: Sheet): Cam {
  const k = Math.max(Math.min(W / PAPER.w, H / PAPER.h, 1.5), Math.min(W / PAPER.w, LEAST), W / map.w, H / map.h)
  // A short window can't show it all. It keeps the north, where the names are, and gives up open water.
  const low = Math.min(14, Math.max(0, PAPER.h * k - H))
  return { k, x: clamp(W / 2 - (PAPER.w / 2) * k, W - (map.x + map.w) * k, -map.x * k), y: clamp(H / 2 - (PAPER.h / 2) * k + low, H - (map.y + map.h) * k, -map.y * k) }
}
/** A close picture's edges are soft, so this much of it can't be on the screen. */
export const SOFT = 0.04
/** In close, with the place in the middle of the room its page leaves, and no edge of the picture showing. */
export function close(W: number, H: number, pic: Sheet & { focus: Box }, room: Box): Cam {
  const [fx, fy, fw, fh] = pic.focus, x = (room[0] + room[2]) / 2, y = (room[1] + room[3]) / 2, sx = pic.w * SOFT, sy = pic.h * SOFT
  const fit = Math.min((room[2] - room[0]) / fw, (room[3] - room[1]) / fh), full = Math.max(x / (fx - pic.x - sx), (W - x) / (pic.x + pic.w - sx - fx), y / (fy - pic.y - sy), (H - y) / (pic.y + pic.h - sy - fy))
  const k = Math.max(fit, full)
  return { k, x: x - fx * k, y: y - fy * k }
}
/** Partway from one to the other. It zooms about the one spot that stays put, so it goes straight there. */
export function between(a: Cam, b: Cam, t: number): Cam {
  if (Math.abs(a.k - b.k) < a.k * 0.001) return { k: b.k, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
  const k = a.k * (b.k / a.k) ** t, u = (k - a.k) / (b.k - a.k)
  return { k, x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }
}

/** Which side of its mark a name goes. A round picture with `none` has no room, so its name shows when it's pointed at. A smaller place that's `under` waits, and Tab and a screen reader still find it. */
export type Side = 'r' | 'l' | 'b' | 't' | 'none' | 'under'
export interface Dot {
  id: string
  /** has a round picture, and goes before any that don't */
  lead: boolean
  /** how many people */
  n: number
  x: number; y: number
  /** how much of the map it covers */
  r: number
  /** the room its name takes, with how much of that is the narrower line of people under it */
  w: number; h: number; under?: { w: number; h: number }
  /** where the name goes when it can, and how far a name above or below sits off center */
  side?: Side; lean?: number
  /** a soft patch, which can sit against a town's dot */
  soft?: boolean
}
export const GAP = 6
export const roomFor = (q: Pick<Dot, 'x' | 'y' | 'r' | 'w' | 'h' | 'lean'>, side: Side): Box => {
  const { x, y, w, h } = q, g = q.r + GAP, m = x + (q.lean ?? 0)
  return side === 'r' ? [x + g, y - h / 2, x + g + w, y + h / 2] : side === 'l' ? [x - g - w, y - h / 2, x - g, y + h / 2] : side === 'b' ? [m - w / 2, y + g, m + w / 2, y + g + h] : [m - w / 2, y - g - h, m + w / 2, y - g]
}
/** The same room as two boxes, since the number of people is a short line and a dot can sit beside it. */
export const linesOf = (q: Dot, side: Side): Box[] => {
  const [x0, y0, x1, y1] = roomFor(q, side), u = q.under; if (!u) return [[x0, y0, x1, y1]]
  const a = side === 'r' ? x0 : side === 'l' ? x1 - u.w : (x0 + x1 - u.w) / 2
  return [[x0, y0, x1, y1 - u.h], [a, y1 - u.h, a + u.w, y1]]
}
/** A spot on the paper that has to show, and the screen it needs on every side of it. */
export interface Own { x: number; y: number; /** left, top, right, bottom */ needs: Box }
/** The far north is under this much solid haze, so the picture's top can come down that far and nobody sees an edge. */
const HAZE = 36
/** Where the map goes so a page beside it covers none of somebody's own places. It moves only as far as it has to, and zooms out only when moving isn't enough. The picture keeps covering the window's left, top and bottom. Its right side ends in the same haze as the wall. */
export function fitFor(own: Own[], room: Box, home: Cam, H: number, map: Sheet): Cam {
  if (!own.length) return home
  const least = Math.min(home.k, (H - HAZE) / map.h), axis = (q: Own, i: 0 | 1) => (i ? q.y : q.x)
  let k = home.k
  for (const i of [0, 1] as const) for (const a of own) for (const b of own) { const far = axis(a, i) - axis(b, i); if (far > 0) k = Math.min(k, (room[i + 2] - room[i] - a.needs[i + 2] - b.needs[i]) / far) }
  k = Math.max(least, k)
  // It zooms about the middle of the room, then moves just enough. When even that can't show them all, the ones to the west and north stay.
  const put = (i: 0 | 1) => { const was = i ? home.y : home.x, mid = (room[i] + room[i + 2]) / 2, rest = mid - ((mid - was) / home.k) * k; return Math.max(Math.min(rest, ...own.map((q) => room[i + 2] - q.needs[i + 2] - axis(q, i) * k)), ...own.map((q) => room[i] + q.needs[i] - axis(q, i) * k)) }
  return { k, x: Math.min(put(0), -map.x * k), y: clamp(put(1), H - (map.y + map.h) * k, HAZE - map.y * k) }
}
/** How tall a place past the window's edge is to press. */
export const TALL = 44
/** How far down the window's left edge each place past it goes: level with where it is, or the nearest free spot to that. `w` is how far in its name reaches. */
export function edgeSpots(past: { id: string; y: number; w: number }[], H: number, taken: Box[]): Map<string, number> {
  const out = new Map<string, number>(), full = [...taken], h = TALL / 2
  for (const q of [...past].sort((a, b) => a.y - b.y)) {
    const room = (y: number): Box => [0, y - h, q.w, y + h], want = clamp(q.y, h, H - h)
    let y = want
    for (let by = 0; by < H; by += 2) { const free = [want - by, want + by].find((t) => t >= h && t <= H - h && !full.some((b) => cross(room(t), b))); if (free !== undefined) { y = free; break } }
    out.set(q.id, y); full.push(room(y))
  }
  return out
}
export const LEAN = 24
/** How far a name under its picture leans, when a small step to the left is all it takes to clear a control, or a small step to the right to start `edge` from the window's. */
export const leanFor = (q: Pick<Dot, 'x' | 'y' | 'r' | 'w' | 'h' | 'lean'>, blocked: Box[], edge = 0): number => {
  const room = roomFor(q, 'b'), over = Math.max(0, ...blocked.filter((b) => cross(room, b)).map((b) => room[2] - b[0]))
  if (!over && room[0] < edge && edge - room[0] <= LEAN) return (q.lean ?? 0) + edge - room[0]
  return (q.lean ?? 0) - (over && over <= LEAN ? over + 1 : 0)
}
/** The least space between two names on the same line, and between a name and somebody else's picture. */
const AIR = 10
/** Two dots closer than this would touch, so the smaller one waits. */
const APART = 6
const airy = (b: Box): Box => [b[0] - AIR, b[1], b[2] + AIR, b[3]]
export const cross = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]
/** A round picture is only in the way inside its circle, so a name can sit close by its shoulder. */
export const roundOf = (q: Pick<Dot, 'x' | 'y' | 'r'>): Box[] => [[q.x - q.r, q.y - q.r * 0.6, q.x + q.r, q.y + q.r * 0.6], [q.x - q.r * 0.7, q.y - q.r, q.x + q.r * 0.7, q.y + q.r]]
/** Decides where each name goes, so that no two touch and none runs off the screen or under a control. The places that lead go first, then the bigger ones, and a smaller place that would touch one of those waits. `lines` are words already on the map, which only the smaller names keep off. */
export function lay(dots: Dot[], W: number, H: number, blocked: Box[], lines: Box[] = []): Map<string, Side> {
  const out = new Map<string, Side>(), taken = [...blocked], names: Box[] = [], marks: Box[] = [], big = (a: Dot, b: Dot) => b.n - a.n, pics = dots.filter((q) => q.lead).sort(big)
  const clear = (all: Box[]) => all.every((b) => b[0] >= 6 && b[2] <= W - 6 && b[1] >= 6 && b[3] <= H - 6 && !taken.some((t) => cross(b, t)) && !names.some((t) => cross(airy(b), t)))
  const off = (q: Dot, all: Box[]) => all.every((b) => !pics.some((p) => p !== q && Math.hypot(p.x - clamp(p.x, b[0], b[2]), p.y - clamp(p.y, b[1], b[3])) < p.r + AIR))
  const name = (q: Dot) => {
    const side = [...new Set<Side>([q.side ?? (q.lead ? 'b' : 'r'), ...(q.lead ? ['b', 't', 'l', 'r'] as const : ['r', 'l', 'b', 't'] as const)])].find((s) => clear(linesOf(q, s)) && (q.lead || off(q, linesOf(q, s))))
    if (side) { taken.push(...linesOf(q, side)); names.push(...linesOf(q, side)) } out.set(q.id, side ?? (q.lead ? 'none' : 'under')); return side
  }
  for (const q of pics) taken.push(...roundOf(q))
  for (const q of pics) name(q)
  const kept = taken.length; taken.push(...lines)
  for (const q of dots.filter((d) => !d.lead).sort(big)) {
    const mark: Box = [q.x - q.r, q.y - q.r, q.x + q.r, q.y + q.r]
    // Right after somebody else's name it would look like that place's dot, and right against a bigger dot it would look like part of it.
    if ((!q.soft && marks.some((t) => cross([mark[0] - APART, mark[1] - APART, mark[2] + APART, mark[3] + APART], t))) || names.some((t) => cross(airy(mark), t)) || taken.some((t, i) => (i < kept || i >= kept + lines.length) && cross(mark, t))) out.set(q.id, 'under'); else if (name(q)) { taken.push(mark); if (!q.soft) marks.push(mark) }
  }
  return out
}

/** A smooth line through every point, as the pieces of a curve. */
export type Bend = [number, number][]
export function bends(p: [number, number][]): Bend[] {
  return p.slice(0, -1).map((b, i) => { const a = p[Math.max(0, i - 1)], d = p[i + 1], e = p[Math.min(p.length - 1, i + 2)]; return [b, [b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6], [d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6], d] })
}
/** How far along the whole line each small step is, so a line made of long and short pieces is still measured evenly. */
const lengths = new WeakMap<Bend[], { at: [number, number][]; far: number[] }>()
const STEPS = 16
export function lengthOf(all: Bend[]): number { return measure(all).far.at(-1)! }
function measure(all: Bend[]) {
  let m = lengths.get(all)
  if (!m) {
    const at: [number, number][] = [all[0][0]], far = [0]
    for (const g of all) for (let k = 1; k <= STEPS; k++) {
      const u = k / STEPS, f = (i: 0 | 1) => (1 - u) ** 3 * g[0][i] + 3 * u * (1 - u) ** 2 * g[1][i] + 3 * u * u * (1 - u) * g[2][i] + u ** 3 * g[3][i], p: [number, number] = [f(0), f(1)], q = at.at(-1)!
      far.push(far.at(-1)! + Math.hypot(p[0] - q[0], p[1] - q[1])); at.push(p)
    }
    lengths.set(all, m = { at, far })
  }
  return m
}
/** The spot this much of the way along a line, by its length. */
export function along(all: Bend[], t: number): [number, number] {
  const { at, far } = measure(all), want = clamp(t, 0, 1) * far.at(-1)!, i = Math.max(1, far.findIndex((d) => d >= want)), u = far[i] > far[i - 1] ? (want - far[i - 1]) / (far[i] - far[i - 1]) : 0
  return [at[i - 1][0] + (at[i][0] - at[i - 1][0]) * u, at[i - 1][1] + (at[i][1] - at[i - 1][1]) * u]
}
