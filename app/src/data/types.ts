// The family file, format 1. It's built outside this repo, so every field gets checked before use.
/** Why we aren't sure of something, in one sentence. Few things have it, and each of those gets the "?" (ui/unsure.tsx). The research's own labels, like "Probably", never leave the data folder. */
interface Unsure { unsure?: string }
export type PictureKind = 'Photo' | 'Record' | 'From the time' | 'Drawing'

export interface When extends Unsure { year: number; about: boolean; text: string; source?: string }
export interface Spot extends Unsure {
  kind: 'born' | 'baptized' | 'home' | 'journey' | 'died' | 'buried'
  year: number | null; until: number | null; about: boolean; name: string
  lat: number | null; lon: number | null; close: 'town' | 'near' | 'county' | 'region' | null
}
export interface ParentLink extends Unsure { role: 'father' | 'mother' | 'parent'; id: string | null; why?: string; record?: string; held?: string; says?: string }
export interface Line extends Unsure { text: string; source?: string; year?: number | null }
export interface Person {
  /** Only the in-memory file preview distinguishes the visitor from the tree's root. */
  local?: { self: boolean; status: 'Living' | 'Deceased' | '' }
  id: string
  name: { full: string; short: string; first: string; last: string; known: boolean }
  living: boolean
  /** Steps back from You. Null for relatives who aren't on the line, like an aunt */
  back: number | null
  /** "Grandmother", "Aunt" */
  relation: string
  /** the family asked for no other surname on their page or in the search */
  birthNameOnly?: boolean
  spouses: string[]
  /** What a husband or wife is called on this person's page, by their id, in the family's own words: "First wife", "Married 1995". Without it the page works it out */
  spouseSays?: Record<string, string>
  /** People they enslaved whose names we have, so a search for the name finds this page. `says` is what the row says: "enslaved Silas" */
  enslaved?: { name: string; says: string }[]
  /** Other ways their name is written in records or books, so a search for one finds them: "Katrin Merrow" for Catherine */
  spelled?: string[]
  /** Husbands and wives a record proves that isn't in this copy of the site. Only that they were married, never which record */
  wed?: string[]
  children: string[]
  /** Your own name, for your own page */
  ownName?: string
  parents: ParentLink[]
  sections?: Section[]
  born: When | null
  died: When | null
  places: Spot[]
  /** Whether every step to them has a source. Of two ways to somebody, the family takes the one that has */
  proof: { level: 'solid' | 'family story' } | null
  story: Line | null
  lines: Line[]
  pictures: Picture[]
}
/** A picture or page, ready to show. `src` is the smallest file that's still sharp at that width. */
/** Several records that belong together, in one place in a life. */
export interface Section extends Unsure {
  id: string; year: number; title: string; text: string; why: string
  named: { name: string; year: number; age: string; text: string; scan: Picture | null }[]
  census: (Unsure & { year: number; text: string; why: string; pages: Picture[] }) | null
}
export interface Picture extends Unsure {
  id: string
  kind: PictureKind
  people: string[]
  title: string
  caption: string
  why: string
  source: string
  url: string | null
  year: number | null
  about: boolean
  width: number
  height: number
  sizes: { w: number; src: string }[]
  /** Part of the picture worth going to, 0 to 1: x, y, width, height */
  zoom: [number, number, number, number] | null
  /** what the picture shows, when its title and caption don't say it plainly enough */
  alt?: string
  /** what we covered or cut away before showing it */
  cut?: string
  license?: { name: string; url: string }
  /** its license allows no changes, or we have a rule about how it's shown: never cropped, tinted or cut to a shape, at any size. Where the shape is fixed, the whole of it goes in, with space around it */
  whole?: boolean
  reads: string
  /** Only one story uses it, so it never hangs in Artifacts. Anything without this does. */
  wall?: false
  /** Off the Artifacts wall, and still on the page of everybody in it, where it can be their round face */
  artifacts?: false
  /** A square crop of the face, for a round frame */
  face: { w: number; src: string }[] | null
  /** The widest a small scan should ever be shown, in pixels */
  max?: number | null
  /** For a record with a part worth reading: that line, cut small, square and twice as wide as it is tall */
  line?: { square?: { w: number; src: string }[]; wide: { w: number; src: string }[]; /** Where their row is on the wide one, 0 to 1: its top and its height. Left out when it's most of the cut */ row?: [number, number]; /** A few lines only, 3.9 times as wide as they're tall, for a phone */ strip?: { w: number; src: string }[]; stripRow?: [number, number]; /** A record joined from several lines: how wide it is for its height, and whose line is where on it */ shape?: number; rows?: Record<string, [number, number]> } | null
  /** Opens and moves without any animation */
  calm?: boolean
}
export interface Landing { pitch?: number; at?: { lat: number; lon: number; name: string; close: string } | null;
  level: 'place' | 'county'
  place: string
}
/** A finished part of the family's story. It's on the page of everybody it's about. */
export interface Chapter {
  slug: string; title: string; years: string; teaser: string
  about: string[]
  paragraphs: (Unsure & { text: string; how: { says: string; source: string; url?: string }[] })[]
  /** By the picture's id, after this many paragraphs, with the chapter's own words under it */
  pictures: { id: string; caption: string; after: number }[]
}
export interface RecordPrint { src: string; w: number; h: number; title: string; year: number | null }
/** Whose work something on the site is, for the one page of credits */
export interface Credit { what: string; says: (string | { name: string; url: string })[] }
export interface Site {
  format: 1
  title: string
  madeUp: boolean
  hosted: boolean
  made: string
  /** Ordered references for empty desktop search only. */
  desktopSuggestions?: string[]
  people: Person[]
  /** Brothers, sisters, aunts, cousins and spouses. They have pages but no spot in the flight */
  relatives: Person[]
  landings: Record<string, Landing>
  /** A small print of the page that names somebody, for people with no photo */
  records?: Record<string, RecordPrint>
  chapters?: Chapter[]
  credits?: Credit[]
  parts: { flight: string | null; landing: string | null }
  /** Where the rest of the family file is, when this is only its first part */
  rest?: string
  /** The folder of files made for one view alone, by the view's id */
  views?: Record<string, string>
}
