// What a layout hands to the drawing: where everybody is, and what joins them. A layout never draws, and the drawing never decides.
import type { Slot } from './kin.ts'

export interface Label {
  lines: string[]
  face: 'name' | 'plain'
  size: number
  /** under the picture, to one side of a dot, or in its place, with the first line where the dot would be */
  at: 'under' | 'left' | 'right' | 'row'
  /** widest line and the whole height, at `size` */
  w: number
  h: number
  /** who they are to Conor, in the quiet type: below the name, or after it on the way down */
  sub?: string
  then?: string
  /** to the left of the line, on the way down to you */
  before?: string
}
export interface Wedge { a0: number; a1: number; r0: number; r1: number }
export interface Node {
  key: string
  /** null for the "5 more" and the places where lines meet */
  id: string | null
  kind: 'face' | 'dot' | 'name' | 'more' | 'knot'
  x: number
  y: number
  r: number
  /** part of the forest: a dot until you come close */
  forest: boolean
  slot: Slot | null
  branch: number | null
  label: Label | null
  /** how close you have to be before the name has room */
  from: number
  /** who it grows out of when it's new */
  out: string | null
  wedge?: Wedge
}
export type Link =
  /** A couple or one parent, the drop between them, and the children along a bar. `bus` is how far that bar is above the first child, `foot` how far below one parent alone it starts */
  | { key: string; is: 'family'; parents: string[]; kids: string[]; /** the child on the line back from Conor */ line: string | null; bus: number; foot: number }
  | { key: string; is: 'pair'; parents: [string, string] }
  /** up from a name to where its branch starts */
  | { key: string; is: 'neck'; kid: string; parent: string; /** straight up this far first, so every neck in a row starts to turn at the same height */ stem: number; many: number }
  /** from somebody in the forest up to one parent. `stem` is how far above them the two lines part */
  | { key: string; is: 'curve'; kid: string; parent: string; stem: number; many: number }
  /** a second line to somebody who's already there: into them, or into the place where their brother's or sister's lines part */
  | { key: string; is: 'again'; kid: string; parent: string; stem: number; many: number }

export interface Scene {
  mode: 'tree' | 'fan'
  /** the person on the line this is drawn around, and who's picked */
  focus: string
  picked: string | null
  nodes: Node[]
  links: Link[]
  width: number
  height: number
  /** everybody has the room they need, and nobody runs past the edge */
  fits: boolean
  /** the closest you can come: near enough for every name */
  zoom: number
  years: { year: number; y: number }[]
}
