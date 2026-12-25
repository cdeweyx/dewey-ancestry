// The family file, format 1. It's built outside this repo, so every field gets checked before use.
export type Label = 'On record' | 'Probably' | 'Family story' | "We don't know" | 'In the family tree'
export type PictureKind = 'Photo' | 'Record' | 'From the time' | 'Drawing'

export interface When { year: number; about: boolean; text: string; label?: Label; source?: string }
export interface Spot {
  kind: 'born' | 'baptized' | 'home' | 'journey' | 'died' | 'buried'
  year: number | null; until: number | null; about: boolean; name: string
  lat: number | null; lon: number | null; close: 'town' | 'near' | 'county' | 'region' | null
  label?: Label
}
export interface ParentLink { role: 'father' | 'mother' | 'parent'; id: string | null; why?: string; label?: Label; record?: string; held?: string; says?: string }
export interface Line { text: string; label: Label; source?: string; year?: number | null }
export interface Person {
  id: string
  name: { full: string; short: string; first: string; last: string; known: boolean }
  living: boolean
  /** Steps back from You. Null for relatives who aren't on the line, like an aunt */
  back: number | null
  /** "Grandmother", "Aunt" */
  relation: string
  /** Living, or as close as a grandparent, an aunt or a cousin. The family knows their dates first hand, so no date of theirs says how sure we are. Worked out in `buildFamily` */
  near?: boolean
  /** the family asked for no other surname on their page or in the search */
  birthNameOnly?: boolean
  spouses: string[]
  /** What a husband or wife is called on this person's page, by their id, in the family's own words: "First wife", "Married 1995". Without it the page works it out */
  spouseSays?: Record<string, string>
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
  proof: { level: 'solid' | 'family story'; weakest: string } | null
  story: Line | null
  lines: Line[]
  pictures: Picture[]
}
/** A picture or page, ready to show. `src` is the smallest file that's still sharp at that width. */
/** Several records that belong together, in one place in a life. */
export interface Section {
  id: string; year: number; title: string; text: string; label: Label; why: string; missing: string
  named: { name: string; year: number; age: string; text: string; scan: Picture | null }[]
  census: { year: number; text: string; label: Label; why: string; missing: string; pages: Picture[] } | null
}
export interface Picture {
  id: string
  kind: PictureKind
  people: string[]
  title: string
  caption: string
  why: string
  sure: string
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
  /** its license allows no changes: never cropped, tinted or cut to a shape */
  whole?: boolean
  reads: string
  /** Only one story uses it, so it never hangs in Artifacts. Anything without this does. */
  wall?: false
  /** A square crop of the face, for a round frame */
  face: { w: number; src: string }[] | null
  label: string | null
  /** For anything that isn't certain, what would settle it */
  missing: string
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
export interface ShowStep {
  title: string
  text: string
  label?: Label
  go: { to: 'home' } | { to: 'year'; year: number } | { to: 'person'; id: string } | { to: 'land'; id: string; part?: 'land' | 'page' | 'ink' } | { to: 'picture'; id: string; picture: string; /** go to this part instead of the picture's own */ zoom?: [number, number, number, number]; /** only this piece of it, from the start. The whole page is on the person's own page */ only?: [number, number, number, number] }
}
/** A finished part of the family's story. It's on the page of everybody it's about. */
export interface Chapter {
  slug: string; title: string; years: string; teaser: string
  about: string[]
  paragraphs: { text: string; how: { says: string; label: Label; source: string; url?: string }[] }[]
  /** By the picture's id, after this many paragraphs, with the chapter's own words under it */
  pictures: { id: string; caption: string; after: number }[]
  /** What nobody has found out yet */
  open: string[]
}
export interface RecordPrint { src: string; w: number; h: number; title: string; label: Label; year: number | null }
export interface Site {
  format: 1
  title: string
  madeUp: boolean
  hosted: boolean
  made: string
  people: Person[]
  /** Brothers, sisters, aunts, cousins and spouses. They have pages but no spot in the flight */
  relatives: Person[]
  landings: Record<string, Landing>
  /** A small print of the page that names somebody, for people with no photo */
  records?: Record<string, RecordPrint>
  chapters?: Chapter[]
  show: ShowStep[]
  parts: { flight: string | null; landing: string | null }
  /** Where everyone stands on the opening, for a wide and a tall screen, and the picture of the ground under each */
  tree?: { wide: number[][]; tall: number[][]; ground: { wide: string; tall: string } | null }
  /** Where the rest of the family file is, when this is only its first part */
  rest?: string
  /** The folder of files made for one view alone, by the view's id */
  views?: Record<string, string>
}
