// Where Lives goes when somebody's page opens beside it: it keeps its size and slides left, names, lines, band and years together.
/** How clear of the page everything stands, and how near the left of the screen the first name may come. The Tree has the same two. */
export const CLEAR = 24, EDGE = 20
/** How stiff the spring is, and the push it starts with, times how far it has to go. They're the Tree's own (`move` in its look.ts), so a page opens the same way over both. */
export const FEEL = { open: { k: (2 * Math.PI) / 0.48, push: 12 }, shut: { k: (2 * Math.PI) / 0.27, push: 21 }, along: { k: (2 * Math.PI) / 0.5, push: 0 } }

/** One row where it stands with nothing beside it: its words from `left` to `right`, and its line, dots and all, from `a` to `z`. */
export interface Stand { left: number; right: number; a: number; z: number }
/** How far left the rows go when a page leaves only what's left of `free`: until every name and the whole line of whoever's page it is are clear of it, and on until every line is. It stops
 *  when the first name is near the edge of the screen, but never before that one person's own words are clear. */
export function slideBy(rows: Stand[], mine: Stand | undefined, free: number): number {
  if (!rows.length) return 0
  const past = (x: number) => x + CLEAR - free, room = (r: Stand) => Math.min(r.left, r.a) - EDGE
  const all = Math.min(Math.max(...rows.map((r) => past(Math.max(r.right, r.z)))), Math.min(...rows.map(room)))
  return Math.max(0, all, mine ? Math.min(past(mine.right), room(mine)) : 0)
}
/** How far left a family's words may start, when the last of them ends at `right`, so that all of them fit beside a page on a screen this wide. The page is 500px and 32 from the edge (panel.css). */
export const floorFor = (right: number, screen: number) => Math.max(0, right - (screen - Math.min(500, screen - 64) - 32 - CLEAR - EDGE))
/** Whether a year's label, `half` as wide on each side of its middle, would touch the page or the left edge of the screen. */
export const yearCut = (middle: number, half: number, free: number) => middle + half > free - EDGE / 2 || middle - half < EDGE
