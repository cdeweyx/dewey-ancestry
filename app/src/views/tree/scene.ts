// What a layout hands to the drawing: where everybody is, and what joins them. A layout never draws, and the drawing never decides.
import type { Slot } from './kin.ts'

export interface Label {
  lines: string[]
  /** a real name, or plain words like "Wife of Walter Merrow" */
  face: 'name' | 'plain'
  size: number
  /** under the picture, in its place with the first line where a picture's middle would be, to the right of the line down, or in the middle of a piece of the fan */
  at: 'under' | 'row' | 'right' | 'piece'
  /** the widest line, and the whole height */
  w: number
  h: number
  /** the quiet line under the name: who they are to Conor, or the year they were born */
  sub?: string
  /** and under that, how sure we are that the picture is them */
  note?: string
  /** the quiet words after it */
  then?: string
  /** in the fan: which way it leans, and how far its middle is from the picture's */
  turn?: number
  dx?: number
  dy?: number
  /** underlined, since it's the way back */
  link?: boolean
}
export interface Wedge { a0: number; a1: number; r0: number; r1: number }
export interface Node {
  key: string
  /** null for "5 more" */
  id: string | null
  /** a twig is somebody whose place is only a bend in a bare branch */
  kind: 'face' | 'name' | 'more' | 'twig'
  x: number
  y: number
  /** half as wide as the picture */
  r: number
  slot: Slot | null
  branch: number | null
  label: Label | null
  /** how close you have to be before the name has room. 1 is from the start */
  from: number
  /** who it grows out of when it's new */
  out: string | null
  wedge?: Wedge
}
export type Link =
  /** A couple or one parent, the drop between them, and the children along a bar */
  | { key: string; is: 'family'; parents: string[]; kids: string[]; /** the child on the line back from Conor */ line: string | null; /** the parents we only have a family story for, for that child: their part of the line is broken */ story: string[]; /** the parents whose own line isn't the one being followed */ thin?: string[]; /** how far over the children their bar is, when there's less room than usual */ under?: number; back: number }
  | { key: string; is: 'pair'; parents: [string, string] }
  /** a bare branch, from somebody up to one parent */
  | { key: string; is: 'twig'; kid: string; parent: string; /** how many people are on it */ many: number; back: number; /** whose branches these are */ root: string }
  /** the way down to Conor */
  | { key: string; is: 'spine'; from: string; to: string; /** right under the name at the bottom */ first: boolean; story: boolean }
/** The branches over somebody, as one thing to press. */
export interface Over { root: string; id: string; many: number; x0: number; x1: number; y0: number; y1: number }

export interface Scene {
  mode: 'tree' | 'fan'
  /** the person at the bottom */
  focus: string
  nodes: Node[]
  links: Link[]
  over: Over[]
  width: number
  height: number
  /** everybody has the room they need, and nobody runs past the edge */
  fits: boolean
  /** the closest you can come */
  zoom: number
}
