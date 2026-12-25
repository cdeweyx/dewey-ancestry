// Every size, color and timing the tree and the fan use. The layouts read the sizes, the drawing reads the rest.
import { NAME, PLAIN } from './widths.ts'

export const look = {
  paper: '#fafbfa', text: '#16211f', text2: '#4b5653', text3: '#626c69',
  line: '#87918d', ink: '#5d6965', mark: '#a82e1c',
  nameFont: 'Besley, Georgia, serif', nameWeight: 500, plainFont: 'Hanken, system-ui, sans-serif', plainWeight: 450,
  /** by grandparent, and then the two parents, who hold two each */
  branches: ['#c9d6de', '#cfdccb', '#ecdcc0', '#e9d3c6'], parents: ['#cbd8d5', '#ebd8c3'], gone: '#eef0ef',

  // ---- the rows with names in them, from the bottom up. You are row 0
  faces: [48, 44, 36, 26, 20], names: [21, 20, 19, 18, 15.5], lead: 1.16,
  /** somebody with no picture */
  dot: 5, underDot: 7, kinFace: 0.84,
  /** least room between two names, and the least a line between a couple can be */
  apart: 14, bar: 26,
  /** from the bottom of a name down to where the children's line turns, and from there to the child */
  over: 9, under: 14, corner: 6,
  neck: 56, namedRows: 4, brothers: 3,
  // ---- the way down to you, when somebody's picked
  step: [20, 44] as const, stepName: 16,
  // ---- the forest
  forestDot: 2.3, forestFace: 9, forestGap: 7, forestName: 15, twig: 1.1, trunk: 5, lineWidth: 1.5, markWidth: 2.5,
  // ---- the fan
  hole: 92, rings: [94, 88, 74, 62, 52, 40, 30, 25, 22, 20, 18, 17, 16, 15, 14, 14, 14, 14], gap: 1.5,

  // ---- movement: how long a spring takes to answer, and how much it holds back (1 never passes its mark)
  move: {
    slide: [0.5, 1], grow: [0.44, 0.92], fade: [0.24, 1], run: [0.42, 1], hand: [0.32, 1], turn: [0.62, 1], press: [0.25, 0.84],
    /** the order when somebody's pressed, in seconds: the red line, the fade, the slide, and their parents growing, a row at a time */
    line: 0, dim: 0.22, go: 0.34, open: 0.62, each: 0.05,
  } satisfies Record<string, [number, number] | number>,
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
