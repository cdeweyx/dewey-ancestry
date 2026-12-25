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
/** Everything made ahead for this view. Any part that's missing is left out, and the view still says who was where. */
export function filesAt(base: string | null): Promise<Files> {
  const key = base ?? ''
  let p = had.get(key)
  if (!p) {
    const get = <T,>(name: string, none: T): Promise<T> => (base ? fetch(base + name).then((r) => (r.ok && /json/.test(r.headers.get('content-type') ?? '') ? r.json() as Promise<T> : none), () => { had.delete(key); return none }) : Promise.resolve(none))
    p = Promise.all([get<Atlas>('atlas.json', NO_ATLAS), get<Lands | null>('land.json', null), get<Words>('words.json', NO_WORDS)])
      .then(([atlas, lands, words]) => ({ atlas, words, lands: lands && { ...lands, base: at(lands.base, base!), map: at(lands.map, base!), land: at(lands.land, base!) } }))
    had.set(key, p)
  }
  return p
}
const at = (all: Record<string, Land>, base: string) => Object.fromEntries(Object.entries(all).map(([id, l]) => [id, { ...l, sizes: l.sizes.map((s) => ({ ...s, src: base + s.src })) }]))
