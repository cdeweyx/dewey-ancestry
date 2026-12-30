import { type Atlas, NO_ATLAS } from './count.ts'

/** A picture of the land, and where it sits on the paper. */
export interface Land { x: number; y: number; w: number; h: number; sizes: { w: number; src: string }[] }
export interface Close extends Land { /** what has to be seen: its middle, then its size */ focus: [number, number, number, number] }
export interface Lands { /** the one the whole map is */ map: Land; /** what the map moves in to */ close: Record<string, Close>; /** a place's own, a round one, and a small one for a list */ land: Record<string, Land>; round: Record<string, Land>; row: Record<string, Land> }
/** Written and checked lines for a place, and for a move from one to another. */
export interface Move { from: string; to: string; words: string; unsure?: string; people: string[] }
/** A paragraph we aren't sure of, with why. Any other is only its words. */
export interface Paragraph { text: string; unsure?: string }
/** A longer piece about a place. A picture comes after the paragraph it belongs to, counting from 1. */
export interface Chapter { title: string; paragraphs: (string | Paragraph)[]; pictures: { find: string; caption: string; after: number }[] }
export interface Words { places: Record<string, { text: string; unsure?: string; chapter?: Chapter }>; moves: Move[]; crossings: { text: string; unsure?: string; chapter?: Chapter } | null }
export interface Files { atlas: Atlas; lands: Lands | null; words: Words; /** the map is there, and it didn't come */ failed?: boolean }

const NO_WORDS: Words = { places: {}, moves: [], crossings: null }
const had = new Map<string, Promise<Files>>()
const TRIES = 2, WAIT = 8000
/** One file, asked for twice at most. A copy without it answers with a page or a 404, and that's a real answer. */
async function get<T>(url: string, none: T, good: (x: T) => unknown): Promise<{ got: T; failed: boolean }> {
  for (let i = 0; i < TRIES; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(WAIT) })
      if (r.status < 500 && !(r.ok && /json/.test(r.headers.get('content-type') ?? ''))) return { got: none, failed: false }
      if (r.ok) { const x = await r.json() as T; if (good(x)) return { got: x, failed: false } }
    } catch { /* cut off, too slow or half a file: once more */ }
  }
  return { got: none, failed: true }
}
/** Everything made ahead for this view. Any part that's missing is left out, and the view still says who was where. One that failed is asked for again on the next visit. */
export function filesAt(base: string | null): Promise<Files> {
  if (!base) return Promise.resolve({ atlas: NO_ATLAS, lands: null, words: NO_WORDS })
  let p = had.get(base)
  if (!p) {
    p = Promise.all([
      get<Atlas>(`${base}atlas.json`, NO_ATLAS, (x) => x?.areas && x.parts && x.voyages),
      // Only the browser tests that supply a synthetic map can request one in the sample.
      import.meta.env?.MODE === 'sample' && !('__lentLand' in globalThis) ? { got: null, failed: false } : get<Lands | null>(`${base}land.json`, null, (x) => x?.map?.sizes && x.close && x.land),
      get<Words>(`${base}words.json`, NO_WORDS, (x) => x?.places && x.moves),
    ]).then(([atlas, lands, words]) => {
      if (atlas.failed || lands.failed || words.failed) had.delete(base)
      const l = lands.got
      return { atlas: atlas.got, words: words.got, failed: lands.failed, lands: l && { map: under(l.map, base), close: at(l.close, base), land: at(l.land, base), round: at(l.round ?? {}, base), row: at(l.row ?? {}, base) } }
    })
    had.set(base, p)
  }
  return p
}
const under = <L extends Land>(l: L, base: string): L => ({ ...l, sizes: l.sizes.map((s) => ({ ...s, src: base + s.src })) })
const at = <L extends Land>(all: Record<string, L>, base: string) => Object.fromEntries(Object.entries(all).map(([id, l]) => [id, under(l, base)]))
