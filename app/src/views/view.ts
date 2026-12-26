import type { FunctionComponent, Ref } from 'preact'
import type { Family } from '../data/family.ts'
import type { Picture } from '../data/types.ts'

/** One thing a view has that somebody could look for by name, like a place. `as` is the name without anything in front of it. */
export interface Offer { id: string; name: string; as?: string; /** a few words under it */ under: string; go(): void }
/** The map, lent to a view that flies it. It's the Overview's own, on its own canvas, under the view: a second one would be a second set of maps to load. */
export interface FilmMap { setView(v: { x: number; z: number; d: number; sel: null }): void; /** 1 is only the land and the sea. 0 brings back the family's lines and faces */ ghost(n: number): void; /** where a point on the map is on the screen, and how far in front */ proj(x: number, y: number, z: number): number[] }
export interface MapLoan { /** 0 gives it back, 1 keeps it asleep and near, 2 is on the screen */ hold(n: 0 | 1 | 2): void; /** The map, once it has land on it. Null until then, and when it couldn't be opened */ now(): FilmMap | null }
/** What every view is given. It needs nothing else from the app: see docs/views.md. */
export interface ViewProps {
  f: Family
  /** What comes after the view's name in the address: #/timeline/1880 is ['1880']. Check it, since anybody can type one. */
  path: string[]
  /** Changes that part of the address. A place somebody would go Back to is a new step. A small change, like a filter, replaces the step it's on. Whatever closes says `close`, with the path of what's under it: never `history.back()`, since somebody may have been opened in between. */
  setPath(path: string[], how?: 'step' | 'replace' | 'close', /** null closes somebody's page on the way, too */ person?: null): void
  /** Goes up by one when somebody presses the lit word: go back to how the view opens. The frame has already cleared the path and scrolled to the top. */
  start: number
  /** Whose page is open over the view now, so it can mark them */
  person: string | null
  /** The last person whose page was open anywhere, for a view that starts at somebody */
  last: string | null
  /** Opens somebody's page over the view. It closes back to the view as it was. */
  openPerson(id: string): void
  /** Opens a picture full screen, with the others in the list one press away */
  openPicture(list: Picture[], i: number): void
  /** Goes to the map, at somebody's place on it */
  showOnMap(id: string): void
  /** The room an open page or an open Find Someone takes at the right and at the bottom, in pixels, so a view can slide out from under it. Zero when none is open. */
  inset: { right: number; bottom: number }
  /** Everybody who matches what's typed in Find Someone, to keep bright while the rest fade back a little. Null when nobody is being looked for. */
  lit: ReadonlySet<string> | null
  /** Says that a sheet of the view's own is open, or closed again. On a phone the name and the two choices then dim with the page behind it, and can't be pressed. A person's page says so itself. */
  setSheet(open: boolean): void
  /** What this view has besides people, for Find Someone to offer first when somebody types its name. Call it with nothing on the way out. */
  offer(rows: Offer[] | null): void
  /** The map under this view, for one that flies it. It starts at home again afterwards. */
  map: MapLoan
  /** A phone */
  small: boolean
  /** Less motion was asked for */
  still: boolean
  /** The folder of files made for this view alone, ending in a slash, or null when there is none */
  base: string | null
  /** Goes on the view's own h1, which gets the focus when the view opens */
  heading: Ref<HTMLHeadingElement>
}
export type View = FunctionComponent<ViewProps>
