import type { Inset } from './flight/types.ts'
import type { Person } from './data/types.ts'

// The landing is built apart from this app and dropped in as one script.
export interface Said { text: string; source: string; unsure?: string }
export interface Words { land: Said[]; landOlder?: Said[]; card?: Said[]; /** One for each map of the town, by its year. */ maps: { tick?: string; text?: string }[]; ink?: { title: string; note: string }; buttons?: Record<string, string> }
export type LandStep = 'land' | 'page' | 'ink'
export interface OnTheGround { ready: Promise<void>; toPage(): void; toInk(): void; toLand(): void; back(): void; setYear(t: number): void; zoom(f: number): void; setInset(i: Inset): void; pause(on: boolean): void; close(): void
  /** Take the flight's last picture and carry on down from exactly there. Settles on the ground. */
  begin(o: { canvas: HTMLCanvasElement; flight: unknown }): Promise<unknown>
  /** Come down on its own, from open sky. */
  enter(o?: { instant?: boolean }): Promise<unknown>
  /** Climb to the view the flight left off at, then call `onRise`. */
  rise(): void
}
interface LandingApi {
  load(base: string): Promise<void>
  can(id: string): string | null
  words(id: string): Words
  town(id: string): { lat: number; lon: number; name: string; close: string } | null
  open(host: HTMLElement, o: { person: Person; base: string; inset: Inset; reduced: boolean; quality: 'high' | 'low'; hold?: boolean; onStep(s: LandStep | { step: LandStep }): void; onState?(s: unknown): void; onRise(v?: unknown): void; onError(e: { reason: string }): void; onProgress?(n: number): void }): OnTheGround
}
declare global { interface Window { Landing?: LandingApi } }

let loading: Promise<LandingApi> | null = null
export function loadLanding(src: string): Promise<LandingApi> {
  return (loading ??= new Promise<LandingApi>((ok, no) => {
    const s = document.createElement('script')
    s.src = src
    s.onload = () => { const L = window.Landing; if (!L) return no(new Error('empty')); L.load(src.replace(/[^/]*$/, '')).then(() => ok(L), no) }
    s.onerror = () => no(new Error('missing'))
    document.head.append(s)
  }).catch((e) => { loading = null; throw e }))
}
