/** What a mark on the map stands for: 0 a place that leads, 1 another place, 2 a town inside one, 3 a crossing. */
export type Level = 0 | 1 | 2 | 3
export interface Dot { id: string; area: string; level: Level; /** people in the years that are chosen */ n: number; /** it's meant to show this close in */ on: boolean; x: number; y: number; /** its size, and the width of its name */ r: number; w: number }
/** Where a mark's name goes. `none` has no room for it, so it shows on focus. `away` is off the screen or needs a closer look: it can't be seen,
 *  but Tab and a screen reader still find it, and the map goes to it. `off` is gone. */
export type Side = 'r' | 'l' | 'b' | 't' | 'c' | 'none' | 'away' | 'off'
/** Left, top, right, bottom */
export type Box = [number, number, number, number]

/** Decides what shows and where each name goes, so that no two names touch and none runs off the screen. The bigger place goes first. */
export function lay(dots: Dot[], W: number, H: number, blocked: Box[]): Map<string, Side> {
  const out = new Map<string, Side>(), taken = [...blocked]
  const hits = (b: Box) => b[0] < 8 || b[2] > W - 8 || taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1])
  const up = dots.filter((q) => q.on && q.n > 0 && q.x > -q.r && q.x < W + q.r && q.y > -q.r && q.y < H + q.r)
  for (const q of up) if (q.level !== 3) taken.push([q.x - q.r, q.y - q.r, q.x + q.r, q.y + q.r])
  for (const q of [...up].sort((a, b) => Number(a.level === 3) - Number(b.level === 3) || b.n - a.n)) {
    const { x, y, w } = q, h = q.level === 0 ? 15 : 12, gap = q.r + 7
    const tries: [Side, Box][] = q.level === 3 ? [['c', [x - w / 2, y - h, x + w / 2, y + h]]] : [['r', [x + gap, y - h, x + gap + w, y + h]], ['l', [x - gap - w, y - h, x - gap, y + h]], ['b', [x - w / 2, y + q.r + 3, x + w / 2, y + q.r + 3 + 2 * h]], ['t', [x - w / 2, y - q.r - 3 - 2 * h, x + w / 2, y - q.r - 3]]]
    const fit = tries.find(([, b]) => !hits(b))
    if (fit) taken.push(fit[1])
    out.set(q.id, fit?.[0] ?? 'none')
  }
  // A place whose towns are showing has handed over to them. Any other place that has somebody in these years can still be reached.
  const split = new Set(up.filter((q) => q.level === 2).map((q) => q.area))
  for (const q of dots) if (!out.has(q.id)) out.set(q.id, q.n > 0 && q.level !== 2 && !(q.level < 2 && split.has(q.area)) ? 'away' : 'off')
  return out
}

/** Where the focus goes when the mark that had it is gone: the biggest one showing in the same place, or nowhere. */
export function heir(id: string, dots: Dot[], sides: Map<string, Side>): string | null {
  const was = dots.find((q) => q.id === id)
  if (!was?.area) return null
  return dots.filter((q) => q.area === was.area && !['off', 'away'].includes(sides.get(q.id)!)).sort((a, b) => b.n - a.n)[0]?.id ?? null
}
