/** Every size and timing on this view, in one place, so the shared design system can drop in. Colors and type are in artifacts.css. */

/** How the edge of a picture looks: 'bare' is the picture alone, 'print' gives it a white border, a slight tilt and a shadow. */
export const EDGE: 'bare' | 'print' = 'bare'
/** The white border around a print, in pixels. */
export const BORDER = 7
/** The most a print leans, in degrees. A strip never leans: a tilt softens thin pen strokes. */
export const LEAN = 1.1

export interface Sizes {
  /** Space beside and under a cell */
  gap: number
  /** How tall a row of pictures likes to be, and how far it may go to fill the row */
  pic: { want: number; least: number; most: number }
  /** The same for a row of handwriting */
  ink: { want: number; least: number; most: number; /** thinner than this it slides sideways instead of fitting */ thin: number }
  /** The narrowest a caption may be, whatever the picture over it */
  words: number
}
export const WIDE: Sizes = { gap: 22, pic: { want: 300, least: 230, most: 390 }, ink: { want: 104, least: 84, most: 176, thin: 60 }, words: 176 }
export const PHONE: Sizes = { gap: 14, pic: { want: 200, least: 150, most: 330 }, ink: { want: 96, least: 72, most: 176, thin: 72 }, words: 150 }
/** Under this many pixels of room it's laid out as a phone. */
export const PHONE_ROOM = 640

/** Wider than this for its height and it's a strip, read like a line of writing. */
export const STRIP = 2
/** A strip is never thinner than this, unless the finds list says how wide it may be. */
export const THIN = 60
/** A scan with fewer pixels than this on its long side stays small. */
export const SMALL_SCAN = 700
/** The share of its own pixels a small scan is shown at, so it stays crisp on a sharp screen. */
export const SMALL_SHARE = 0.75
/** The fewest pictures one stretch of years holds. Quiet decades join their neighbors until there are this many. */
export const STRETCH = 8

/** How many screens away a picture is fetched small, then sharp. Past the first number it's let go again. */
export const NEAR = { small: 2.5, sharp: 0.75 }
