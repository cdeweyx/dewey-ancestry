// Every size and timing the timeline draws with, in one place. The colors, and what the page around the drawing measures, are at the top of timeline.css.
import type { Look } from './lives.ts'

/** A line in the crowd: how far its three dots reach, the clear space after it, and the shortest it gets. */
export const LINE: Look = { dots: 11, gap: 4, least: 3 }
/** Where the years sit over the drawing, and the most room a row of the crowd takes. */
export const SCALE_TOP = 34, ROW_MOST = 9
/** On the opening page the crowd keeps at least `crowd` of the height, under a few rows of `few`, with `label` of clear space for its own name. Its dark lines are at `dark`, so it stays quieter than the names. */
export const STRIP = { crowd: 0.5, label: 44, dark: 0.7 }
/** A close family has the whole page. Its rows are between `least` and `most`, or no less than `touch` for a finger. `gap` is between somebody's line and their name, and `more` is the room the last line takes when they don't all fit. */
export const ROW = { few: 42, least: 26, touch: 34, most: 42, gap: 20, more: 30 }
/** How thick a line is: in the crowd, in somebody's own row, and for whoever is picked. */
export const THICK = { row: 3, picked: 5, crowd: 3 }
/** How many people alive at the same time get a row of their own, under whoever is picked. */
export const FEW = 5
/** How near a press has to be to a line, in pixels. Many lines are thinner than a fingertip. */
export const REACH = 22
