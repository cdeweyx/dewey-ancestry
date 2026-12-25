/** Every size and distance on this view, in one place. Colors, type and shadows are the shared system's. */

/** The white edge around a print, in pixels, on every side. */
export const EDGE = 5

export interface Sizes {
  /** Space between prints, side by side */
  gap: number
  /** How tall a row of pictures likes to be, and how far it may go to fill the row */
  pic: { want: number; least: number; most: number }
  /** The same for a row of handwriting */
  ink: { want: number; least: number; most: number }
  /** The narrowest a caption may be, whatever the print over it */
  words: number
  /** This many years out of order cost a row 1, and stopping short of the edge costs 2. Fewer makes the years truer and the right edge rougher. */
  across: number
}
export const WIDE: Sizes = { gap: 20, pic: { want: 300, least: 230, most: 390 }, ink: { want: 120, least: 74, most: 190 }, words: 112, across: 5 }
export const PHONE: Sizes = { gap: 14, pic: { want: 190, least: 120, most: 460 }, ink: { want: 96, least: 72, most: 176 }, words: 112, across: 0.5 }
/** Under this many pixels of room it's laid out as a phone. */
export const PHONE_ROOM = 640
/** How tall a strip stands on a phone, where only its first words fit. */
export const SLIDE = 94

/** Wider than this for its height and it's a strip, read like a line of writing. */
export const STRIP = 2
/** A strip is never thinner than this, unless the finds list says how wide it may be. */
export const THIN = 60
/** A strip with few pixels may go a little soft to stand this tall. */
export const READS = 120
/** A row that almost reaches the edge may open each gap by this much to get there. More than that and it ends short, with its gaps as they are. */
export const LOOSE = 16
/** About how many pictures are laid out at once. More makes better rows and takes longer. */
export const AT_ONCE = 14

/** How many screens away a picture is fetched small, then sharp. Past the first number it's let go again. */
export const NEAR = { small: 2.5, sharp: 0.75 }

/** A record opens on the part of its page around the family's lines. That part is this much of the frame's height, and the lines at most this much of the part. */
export const PART_TALL = 0.82, LINES_TALL = 0.6
/** How much of a census page's width it opens on. */
export const LEDGER = 0.58
