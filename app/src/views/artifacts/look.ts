/** Every size and distance on this view, in one place. Colors, type and shadows are the shared system's. */

/** The white edge around a print, in pixels, on every side. */
export const EDGE = 5
/** A row that almost reaches the edge may open each gap by this much to get there. */
export const LOOSE = 8

/** The wall on a computer, by the rule in DESIGN.md. */
export const COLUMNS = {
  /** Space between columns */ gap: 20,
  /** No column is narrower, or its words would break after every one */ narrow: 108,
  /** Between two prints in a column: one line of title, the year, and the space around them. More lines take more. */ words: 68,
  /** How tall a row likes to be, or one of strips side by side, and how far it may go */ want: 300, strips: 115, low: 60, high: 470, /** and the first row */ first: 330,
  /** A strip is never thinner than this, a picture hardly ever smaller, and a face a bit bigger, unless its own pixels say so */ thin: 54, small: 120, face: 170,
  /** Only pictures at least this wide for their height share a column. A tall one stands alone. */ stacks: 1.15,
  /** The most pictures in a row */ most: 8,
  /** What stopping short of the edge costs, more than anything else does */ short: 18,
  /** Pictures this many years apart may trade places for a better row */ trade: 8, /** A row that costs less than this is fine as it is */ fine: 1.2, /** and one that costs more than this is bad */ awful: 5, /** How many trades are tried, so a big wall is still quick */ tries: 1400, /** and how many places one may move */ reach: 9, /** How many of the next ones the first row has to leave good rows for */ after: 14,
  /** This much empty wall beside a print that's narrower than its words costs a row 1 */ bare: 12, /** and a row may open each gap by this much to reach the edge */ loose: LOOSE,
}

/** The same wall on a phone held sideways, where a row and its words have to fit on a low screen. */
export const SIDEWAYS: typeof COLUMNS = { ...COLUMNS, want: 185, strips: 90, high: 280, first: 200, thin: 44, small: 85, face: 125 }

/** An upright phone's wall. */
export const PHONE = {
  /** Space between prints, side by side */
  gap: 14,
  /** How tall a row of pictures likes to be, and how far it may go to fill the row */
  want: 150, least: 94, most: 460,
  /** A strip this tall shows whole, and a longer one is a window onto it */
  strip: 72,
  /** The narrowest a caption may be, whatever the print over it */
  words: 100,
  /** and how many lines its title and the line under it may take there, as long as that asks for no more than this much width */
  lines: [3, 2] as [number, number], wide: 150,
  /** This much empty wall beside a print narrower than its words costs a row 1 */
  bare: 10,
  /** What stopping short of the edge costs, on top of how empty it is */
  short: 6,
  /** This many years out of order cost a row 1. Fewer makes the years truer and the right edge rougher. */
  across: 0.5,
}
/** Under this many pixels of room a phone is upright, or close to it. */
export const PHONE_ROOM = 640
/** How tall a strip stands on a phone, where only its first words fit. */
export const SLIDE = 94

/** Wider than this for its height and it's a strip, read like a line of writing. */
export const STRIP = 2
/** A strip is never thinner than this, unless the finds list says how wide it may be. */
export const THIN = 60
/** A strip with few pixels may go a little soft to stand this tall, */
export const READS = 180
/** and to do it, a strip may go this far past its own pixels. */
export const INK = 1.2
/** So may any other small scan, to stand this tall beside the rest, and by this much at most. */
export const STANDS = 240, SOFT = 1.5
/** On an upright phone the first photo of somebody hangs alone, from edge to edge, when it's at least this wide for its height. */
export const ALONE = 1.2
/** A window onto a strip hides at least this much of it. With less to hide, the whole strip shows, a little lower. */
export const HIDES = 0.34
/** About how many pictures are laid out at once. More makes better rows and takes longer. */
export const AT_ONCE = 14

/** A picture that already shows this much of its page has no Whole Page button. There's only the edge of the scan left to see. */
export const NEARLY_ALL = 0.85

/** How many screens away a picture is fetched small, then sharp. Past the first number it's let go again. */
export const NEAR = { small: 2.5, sharp: 0.75 }

/** A record opens on the part of its page around the family's lines. That part is as tall as the frame, and the lines are at most this much of it. */
export const LINES_TALL = 0.6
/** It ends in the white between two lines when there's some at most this far up, in pixels. */
export const UP_TO_WHITE = 46
/** And it starts this much higher than its middle, in pixels, so a printed heading isn't cut in half. */
export const LIFT = 24
/** How much of a census page's width it opens on. */
export const LEDGER = 0.58
