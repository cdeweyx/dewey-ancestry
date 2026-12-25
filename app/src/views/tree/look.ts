// Every size, color and timing the tree and the fan use. The layouts read the sizes, the drawing reads the rest.
import { NAME, PLAIN } from './widths.ts'

/** The colors are system.css's, as numbers a canvas can mix. */
export const look = {
  wall: '#eff3f6', ink: '#152238', ink2: '#3d4963', line: '#93a0b1', red: '#a82e1c', 
  nameFont: 'Goudy, "Goudy Old Style", Georgia, serif', plainFont: 'Hanken, system-ui, sans-serif',
  /** in the fan, by grandparent, and then for the parents, who hold two each */
  branches: ['#c3d0dd', '#ccd9c9', '#ead9b8', '#e6d0c2'], parents: ['#c9d4d6', '#e8d5bc'],

  // ---- the opening tree, from the bottom up. Conor is row 0
  faces: [45, 40, 34, 28], names: [24, 21, 21, 21], tight: 19, lead: 0.98, relation: 15, relationLead: 19,
  // ---- the tree moved up to somebody: them, then their parents, and so on
  upFaces: [40, 37, 31, 27, 24], upNames: [28, 22, 21, 20, 19], upRows: 4,
  /** no row of names is longer than this. Past it, they're bare branches */
  most: 12,
  /** how far a picture may shrink before something else has to give */
  least: 0.64,
  /** from a round picture down to the name under it, and between a line's end and what it leads to */
  underFace: 9, off: 7, kinFace: 0.84,
  /** least room between two people side by side, and the least a line between a couple can be */
  apart: 24, bar: 20,
  /** from the bottom of a name down to where the children's line turns, and from there to the child */
  over: 9, under: 16, corner: 12, brothers: 3,
  // ---- the way down to Conor: how far apart, and half a picture, for a short one and a long one
  step: [46, 33] as const, stepFace: [19, 14] as const, stepName: 20, long: 4, fold: 7,
  // ---- the bare branches
  twigGap: [4, 14] as const, twigUp: 8, bend: 0.6, pieces: 10, twig: 0.9, trunk: 3.4, press: 44, lineWidth: 1.5, redWidth: 2.4, markWidth: 3, dimmed: 0.62,
  // ---- the fan
  hole: 92, rings: [94, 88, 74, 62, 52, 40, 30, 25, 22, 20, 18, 17, 16, 15, 14, 14, 14, 14], gap: 1.5,

  // ---- movement: how long a spring takes to answer, and how much it holds back (1 never passes its mark)
  move: { go: [0.52, 1], slide: [0.5, 1], fade: [0.2, 1], run: [0.42, 1], arrive: [0.57, 0.73], each: 0.034, turn: [0.62, 1] } as const,
}

const table = (t: Record<number, string>) => { const m = new Map<string, number>(); for (const [w, s] of Object.entries(t)) for (const c of s) m.set(c, Number(w) / 1000); return m }
const tables = { name: table(NAME), plain: table(PLAIN) }
/** How wide some words are, without a screen to try them on. */
export const wide = (s: string, size: number, face: 'name' | 'plain' = 'name') => { let w = 0; for (const c of s) w += tables[face].get(c) ?? 0.62; return w * size }

/** First over last, the way the family says it. One word stands alone. */
export function twoLines(name: string): string[] {
  const w = name.trim().split(/\s+/), last = w.length > 2 && /^([IVX]+|[JS]r\.?)$/.test(w.at(-1)!) ? -2 : -1
  return w.length < 2 ? w : [w.slice(0, last).join(' '), w.slice(last).join(' ')]
}
