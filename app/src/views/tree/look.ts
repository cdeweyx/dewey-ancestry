// Every size, color and timing the tree and the fan use. The layouts read the sizes, the drawing reads the rest.
import { NAME, PLAIN } from './widths.ts'

/** The colors are system.css's, as numbers a canvas can mix. */
export const look = {
  wall: '#eff3f6', ink: '#152238', ink2: '#3d4963', line: '#93a0b1', red: '#a82e1c', pale: '#d9aca9',
  dot: '#f2c14e', rim: '#7a4a12', gilt: ['#f3dfae', '#d3b373', '#b8955a'],
  nameFont: 'Goudy, "Goudy Old Style", Georgia, serif', plainFont: 'Hanken, system-ui, sans-serif',
  /** in the fan, by grandparent, and then for the parents, who hold two each */
  branches: ['#c3d0dd', '#ccd9c9', '#ead9b8', '#e6d0c2'], parents: ['#c9d4d6', '#e8d5bc'],

  // ---- the rows with names in them, from the bottom up. Conor is row 0
  faces: [45, 40, 34, 28, 22], least: 0.64, names: [24, 21, 21, 21, 19], tight: 19, lead: 0.98, relation: 15, relationLead: 19,
  /** from a round picture down to the name under it, and between a line's end and what it leads to */
  underFace: 9, off: 7, kinFace: 0.84,
  /** least room between two people side by side, and the least a line between a couple can be */
  apart: 16, bar: 30,
  /** from the bottom of a name down to where the children's line turns, and from there to the child */
  over: 9, under: 16, corner: 12,
  neck: 46, namedRows: 4, brothers: 3, /** no row of names is longer than this. Past it, everybody's a dot */ most: 12,
  // ---- the way down to Conor, when somebody's branch is open
  step: [21, 44] as const, stepName: 19,
  // ---- the forest
  forestDot: 2.4, /** a picture out there, on screen, once its name shows */ forestFace: 15, forestGap: 7, forestName: 17, twig: 1.2, trunk: 3.4, lineWidth: 1.5, redWidth: 2.4, markWidth: 3,
  // ---- the fan
  hole: 92, rings: [94, 88, 74, 62, 52, 40, 30, 25, 22, 20, 18, 17, 16, 15, 14, 14, 14, 14], gap: 1.5,

  // ---- movement: how long a spring takes to answer, and how much it holds back (1 never passes its mark)
  move: {
    slide: [0.5, 1], grow: [0.46, 0.92], fade: [0.24, 1], run: [0.42, 1], hand: [0.32, 1], turn: [0.62, 1], face: [0.57, 0.73],
    /** the order when somebody's pressed, in seconds: the red line, the fade, the slide, and their parents growing, a row at a time */
    dim: 0.2, go: 0.32, open: 0.55, each: 0.05, arrive: 0.034,
  },
}

const table = (t: Record<number, string>) => { const m = new Map<string, number>(); for (const [w, s] of Object.entries(t)) for (const c of s) m.set(c, Number(w) / 1000); return m }
const tables = { name: table(NAME), plain: table(PLAIN) }
/** How wide some words are, without a screen to try them on. */
export const wide = (s: string, size: number, face: 'name' | 'plain' = 'name') => { let w = 0; for (const c of s) w += tables[face].get(c) ?? 0.62; return w * size }

/** First over last, the way the family says it. One word stands alone. */
export function twoLines(name: string): string[] {
  const w = name.trim().split(/\s+/)
  return w.length < 2 ? w : [w.slice(0, -1).join(' '), w.at(-1)!]
}
/** How big a name is once you've come closer. It grows slower than the drawing does, so it always gets more room, never less. */
export const nameSize = (size: number, zoom: number, forest = false) => size * Math.min(forest ? 1.35 : 2, Math.max(1, zoom) ** (forest ? 0.2 : 0.45))
