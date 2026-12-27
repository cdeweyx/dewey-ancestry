// Every size, color and timing the tree and the fan use. The layouts read the sizes, the drawing reads the rest.
import { NAME, PLAIN } from './widths.ts'

/** The colors are system.css's, as numbers a canvas can mix. */
export const look = {
  wall: '#eff3f6', ink: '#152238', ink2: '#3d4963', line: '#93a0b1', red: '#a82e1c',
  nameFont: 'Goudy, "Goudy Old Style", Georgia, serif', plainFont: 'Hanken, system-ui, sans-serif',
  dot: '#f2c14e', rim: '#7a4a12',
  /** in the fan, system.css's --dw-fan-1, 2 and 3, one for each side we know, and --dw-fan-12 for a parent who holds two of them */
  sides: ['#b3c8d8', '#c3d3b5', '#e6d3ac', '#e6d0c2'], both: '#bccdc6',

  // ---- the opening tree, from the bottom up. Conor is row 0
  faces: [45, 40, 34, 28], names: [24, 21, 21, 21], tight: 19, lead: 0.98, relation: 15, relationLead: 19,
  // ---- the tree moved up to somebody: them, then their parents, and so on
  upFaces: [40, 37, 31, 27, 24], upNames: [28, 22, 21, 20, 19], upRows: 4,
  /** no row of names is longer than this. Past it, they're bare branches */
  most: 12,
  /** how far a picture may shrink before something else has to give */
  least: 0.64,
  /** from a round picture down to the name under it, and between a line's end and what it leads to */
  underFace: 9, off: 7, besideDot: 10, kinFace: 0.84,
  /** least room between two people side by side, and the least a line between a couple can be */
  apart: 24, bar: 20, /** and between two couples */ couples: 40,
  /** from the bottom of a name down to where the children's line turns, and from there to the child */
  over: 9, under: 16, corner: 12, brothers: 3,
  // ---- the way down to Conor: how far apart, and half a picture, for a short one and a long one
  step: [46, 33] as const, stepFace: [19, 14] as const, stepName: 20, long: 4, fold: 7,
  // ---- the bare branches. On the opening tree they take this much of the screen, so both sides of the family read as one tree
  homeWide: 0.6,
  twigGap: [4, 14] as const, twigUp: 8, /** and the least that may be, when somebody under it has to go higher */ twigLeast: 4, bend: 0.6, pieces: 10, twig: 0.9, trunk: 3, /** a join this wide rises at least this much of its width, so it never looks like bent pipe */ joinWide: 60, joinRise: 0.2, press: 44, lineWidth: 1.5, redWidth: 2.4, markWidth: 3, dimmed: 0.8,
  // ---- the tree on a phone: half of each picture (Conor, parents, grandparents, an aunt), rows, and where a couple stands across the screen
  /** a picture nearer the top fade than this waits, and the first so many px of a scroll bring it in */
  waits: { clear: 24, over: 40 },
  /** what covers somebody on a phone, past the controls themselves: the fade under the name, the wall behind the way back, and where that wall has faded out. A row comes to rest this far down, upright and sideways */
  covers: { head: 40, wall: 50, foot: 92, rest: 72, restSideways: 18 },
  phone: { widest: 430, faces: [36, 34, 31, 30], dot: 5.5, close: 118, left: 0.262, right: 0.735, between: 44, twig: 34, twigWide: 78 },
  // ---- the fan
  /** a computer's: the middle, then each ring, Conor's picture and name, and by how far back somebody is, their picture and name */
  hole: 60, rings: [120, 104, 82, 90, 38, 31, 11, 10.2, 9.3, 8.5, 7.6, 6.8, 5.9, 5, 4.2, 3.4, 3.2], conor: 54, conorName: 24, fanFaces: [28, 26], fanNames: [21, 20, 19, 16.5], fanDeep: 16, fanLeast: 15, fanGap: 6, /** how far a name stays from the edges of its slice, and the least when there's no room */ fanClear: [8, 3] as const,
  /** how much of the room two parents share equally, by how far back their child is: nearly all of it while there are names to fit */
  fanEven: [1, 0.92, 1, 0.6, 0.12],
  /** a phone's: the middle, the parents, and the sides with their names in. Then the rest, which grow or shrink to fill the screen */
  wheel: [34, 22, 70], wheelOut: [22, 16, 13, 11, 9, 8, 7, 6.2, 5.6, 5, 4.6, 4.2, 4, 3.8, 3.6, 3.4, 3.2], wheelName: 19, wheelEven: [1, 0.92, 0.8, 0.5, 0.12],
  /** on a phone turned sideways, how far the wheel moves over to miss the name at the top left */
  clearOfName: 72,
  /** past this ring, the pieces are slivers, and one line takes over from the edge around them: on a computer, and on a phone */
  sliver: [7, 5] as const, gap: 1.5,
  /** while somebody's picked: how far everybody else's color goes back, and how strongly their name and picture stay */
  faded: 0.42, fadedName: 0.7, fadedFace: 0.5,

  // ---- beside an open page: how far the people who matter stay from it, and how near the first name may come to the left of the screen
  clearOfPage: 24, fromLeft: 20,
  /** the card in the fan: how near and how far it may be from what it's about, how far beside a picture, and half the bar at the foot, which it may hang beside but not over */
  card: { off: [18, 60], beside: 20, bar: 360 } as const,

  /** closer, nobody's shown in part: how far from the bar somebody has to stay, or they fade out whole */
  offBar: 16,

  // ---- movement: how long a spring takes to answer, and how much it holds back (1 never passes its mark)
  move: { go: [0.55, 1], slide: [0.5, 1], /** with a page as it opens and closes, and the push it starts with, so it's never behind it */ open: [0.48, 1], shut: [0.27, 1], push: [12, 21], fade: [0.24, 1], run: [0.6, 1], hot: [0.2, 1], each: 0.034 } as const,
}

const table = (t: Record<number, string>) => { const m = new Map<string, number>(); for (const [w, s] of Object.entries(t)) for (const c of s) m.set(c, Number(w) / 1000); return m }
const tables = { name: table(NAME), plain: table(PLAIN) }
/** How wide some words are, without a screen to try them on. */
export const wide = (s: string, size: number, face: 'name' | 'plain' = 'name') => { let w = 0; for (const c of s) w += tables[face].get(c) ?? 0.62; return w * size }

/** Plain words, broken where the two halves come out most alike. */
export function twoHalves(t: string): string[] {
  const w = t.split(' '); let best = [t], least = Infinity
  for (let i = 1; i < w.length; i++) { const two = [w.slice(0, i).join(' '), w.slice(i).join(' ')], long = Math.max(two[0].length, two[1].length); if (long < least) { least = long; best = two } }
  return best
}
/** First over last, the way the family says it. One word stands alone. */
export function twoLines(name: string): string[] {
  const w = name.trim().split(/\s+/), last = w.length > 2 && /^([IVX]+|[JS]r\.?)$/.test(w.at(-1)!) ? -2 : -1
  return w.length < 2 ? w : [w.slice(0, last).join(' '), w.slice(last).join(' ')]
}
/** How big a name in the fan is once you've come closer. It grows slower than the drawing does, so it always gets more room, never less. */
export const nameSize = (size: number, zoom: number) => size * Math.min(1.35, Math.max(1, zoom) ** 0.2)
