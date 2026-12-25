import type { Site } from '../data/types.ts'

export interface Inset { top: number; right: number; bottom: number; left: number }
export interface FlightView { year: number; era?: string; land?: string; people?: number; map?: string; atHome?: boolean; all?: boolean; from?: number; depth?: number }
export interface FlightEvents {
  view: FlightView
  press: { id: string | null }
  hover: { id: string | null }
  /** The visitor flew well away from the person they were visiting, so the page about them closes. */
  leave: void
  lost: void
  restored: void
}
export interface FlightOptions {
  canvas: HTMLCanvasElement
  labels: HTMLElement
  family: Pick<Site, 'people'> & { format: number }
  base: string
  /** A face, and for a small print the biggest circle it can fill, as a radius. */
  photo: (id: string) => string | { src: string; max: number } | null
  /** For somebody with no photo: a small paper print of the record that names them. */
  record?: (id: string) => { src: string; w: number; h: number; title: string; label: string; year: number | null } | null
  /** What to call somebody and who they are to Conor, in the words every view uses. Without it the map uses the family file's own. */
  words?: (id: string) => { name: string; kin: string; line: string } | null
  quality: 'full' | 'light'
  reduced: boolean
  onProgress: (part: number) => void
}
/** What the app needs from the view from above. The real one is built apart from this app and dropped in. */
export interface Flight {
  /** `unload` lets go of the maps and keeps the last frame. Turning it on again resolves once it's drawing. */
  setActive(on: boolean, o?: { unload?: boolean }): Promise<unknown> | void
  home(o?: { instant?: boolean }): Promise<void> | void
  /** `low` comes in closer and keeps sinking, for the moment before a landing opens. */
  goTo(id: string, o?: { instant?: boolean; low?: boolean; pitch?: number; place?: { lat: number; lon: number; name: string; close: string; say?: string }; also?: string }): Promise<void> | void
  goYear(year: number, o?: { instant?: boolean }): Promise<void> | void
  select(id: string | null): void
  setInset(i: Inset): void
  setReduced(on: boolean): void
  /** For a room: the marker at the front says the name instead of "You". */
  setNames?(on: boolean): void
  getView(): unknown
  setView(v: unknown): void
  zoom(factor: number): void
  pan(dx: number, dy: number): void
  on<K extends keyof FlightEvents>(name: K, fn: (e: FlightEvents[K]) => void): void
  destroy(): void
}
export type CreateFlight = (o: FlightOptions) => Promise<Flight>
