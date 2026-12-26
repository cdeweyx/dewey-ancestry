// The places the family comes from, between two of their steps. A place on both slides from one spot to the other. A new one comes from the side of the place before it and goes west,
// since that's the way they went. Before the three names come, each family's last place goes to where its name will stand, and becomes the small line under it.

export interface Spot { x: number; y: number; /** its size, as a share of the size it's drawn at */ k: number; wide: number; color: number[] }
export interface Trip {
  from: Spot; to: Spot
  /** Where it stops on the way: at the size of the name that's about to stand there */ by?: Spot
  /** How far out to the side it swings on the way there, on a phone held sideways, where the names stand close */ swing?: number
  /** It rises before it goes over, on a phone, where the arrow is beside it */ rises?: boolean
  /** The share of the way it starts and ends at */ at: [number, number]
  /** It's new here, so it comes clear as it goes */ fresh?: true
}
const part = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a))), soft = (t: number) => t * t * (3 - 2 * t), mix = (a: number, b: number, t: number) => a + (b - a) * t
/** Goes from one spot to another by the edge that's nearer to the side of the page it ends at. It shrinks early and grows late, so it's small while it passes the others. `round` goes over to its side first and up or down after, around whatever stands between: the higher it is, the later. One that `rises` does it the other way. */
function slide(a: Spot, b: Spot, t: number, page: number, round = 0, rises = false) {
  const grow = b.k > a.k ? t ** (round ? 8 : 4) : 1 - (1 - t) ** 2
  const right = b.x + b.wide / 2 > page / 2 ? 1 : 0, k = mix(a.k, b.k, grow), wide = mix(a.wide, b.wide, grow)
  const over = rises ? soft(Math.min(1, t * 1.25)) : round ? 1 - (1 - t) ** 2 : t, down = round && !rises ? t ** round : t
  return { x: mix(a.x + right * a.wide, b.x + right * b.wide, over) - right * wide, y: mix(a.y, b.y, down), k, wide }
}
/** Where a place is a share `t` of the way between two steps, and how clear. */
export function travel({ from, to, by, at, fresh, swing = 0, rises }: Trip, t: number, page: number) {
  if (by) {
    const a = soft(part(t, ...at)), b = soft(part(t, .55, .71)), p = b ? slide(by, to, b, page) : slide(from, by, a, page, swing ? 1 : 2, rises)
    return { ...p, x: p.x + swing * Math.sin(Math.PI * a), clear: 1 - part(t, .71, .78), color: from.color.map((c, i) => mix(c, to.color[i], b)) }
  }
  const e = fresh ? 1 - (1 - part(t, ...at)) ** 3 : soft(part(t, ...at)) * .55 + part(t, ...at) * .45
  return { ...slide(from, to, e, page), clear: fresh ? part(t, at[0], mix(at[0], at[1], .6)) : 1, color: from.color.map((c, i) => mix(c, to.color[i], e)) }
}
/** A new place starts part of the way back to the one before it, and each a little after the last. */
export const comes = (before: Spot, to: Spot, k: number, of: number, still: boolean): Trip => {
  const start = of < 2 ? still ? .65 : .56 : .4 + (k - 1) * .32 / (of - 1), back = still ? 0 : of < 2 ? .5 : .35
  return { from: { ...to, x: mix(to.x, before.x, back), k: to.k * .86, wide: to.wide * .86 }, to, at: [start, of < 2 ? 1 : start + .28], fresh: true }
}
