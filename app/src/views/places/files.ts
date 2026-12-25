import type { Label } from '../../data/types.ts'
import { type Atlas, NO_ATLAS } from './count.ts'

/** A picture of the land, and where it sits on the plane. */
export interface Land { piece: string; x: number; y: number; w: number; h: number; sizes: { w: number; src: string }[] }
export interface Lands { base: Record<string, Land>; map: Record<string, Land>; land: Record<string, Land>; borders: number[][] }
/** Written and checked lines for a place, and for a move from one to another. */
export interface Move { from: string; to: string; words: string; label: Label; people: string[] }
/** A longer piece about a place. A picture comes after the paragraph it belongs to, counting from 1. */
export interface Chapter { title: string; paragraphs: string[]; pictures: { find: string; caption: string; after: number }[] }
export interface Words { places: Record<string, { text: string; label: Label | null; chapter?: Chapter }>; moves: Move[]; crossings: { text: string; label: Label | null; chapter?: Chapter } | null }
export interface Files { atlas: Atlas; lands: Lands | null; words: Words }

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
      get<Lands | null>(`${base}land.json`, null, (x) => x?.base && x.map && x.land && x.borders),
      get<Words>(`${base}words.json`, NO_WORDS, (x) => x?.places && x.moves),
    ]).then(([atlas, lands, words]) => {
      if (atlas.failed || lands.failed || words.failed) had.delete(base)
      const l = lands.got
      return { atlas: atlas.got, words: words.got, lands: l && { ...l, base: at(l.base, base), map: at(l.map, base), land: at(l.land, base) } }
    })
    had.set(base, p)
  }
  return p
}
const at = (all: Record<string, Land>, base: string) => Object.fromEntries(Object.entries(all).map(([id, l]) => [id, { ...l, sizes: l.sizes.map((s) => ({ ...s, src: base + s.src })) }]))
