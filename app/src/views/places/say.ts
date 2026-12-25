import type { Family } from '../../data/family.ts'
import type { Person, Picture } from '../../data/types.ts'
import { type Area, areaFor, type Atlas, type Stay } from './count.ts'
import type { Files, Land, Move } from './files.ts'

/** "1474 to 1891", or two runs of years with a gap between them. Never that somebody lived there all that time. */
export const yearsSay = (runs: [number, number][]) => runs.map(([a, b]) => (a === b ? `${a}` : `${a} to ${b}`)).join(', ')
export const stayYears = (s: Stay) => (s.from === null ? '' : yearsSay([[s.from, s.to!]]))

/** What somebody did in the next place, from the kind of record we have there. */
export function nextSay(s: Stay, place: string): string {
  const y = s.next!.year
  switch (s.next!.kind) {
    case 'died': return `died in ${place}${y ? `, ${y}` : ''}`
    case 'buried': return `buried in ${place}`
    default: return `in ${place}${y ? ` by ${y}` : ''}`
  }
}
export const inside = (name: string) => name.replace(/^The /, 'the ')

/** Finds a picture anywhere in the family by its id. One that was left out of this copy of the site just isn't here. */
const books = new WeakMap<object, Map<string, Picture>>()
export function pictureById(f: Pick<Family, 'site' | 'people' | 'beside'>, id: string): Picture | undefined {
  let b = books.get(f.site)
  if (!b) books.set(f.site, (b = new Map([...f.people, ...f.beside].flatMap((p) => p.pictures.map((x): [string, Picture] => [x.id, x])))))
  return b.get(id)
}
export interface Look { pic: Picture | null; land: Land | null }
/** What a place looks like: its own picture first, then the shape of its land. A record says nothing about a place, so it's never used. */
export function lookOf(f: Family, files: Files, area: string, part?: string, wide = 0): Look {
  const rule = part ? files.atlas.parts.find((p) => p.area === area && p.id === part) : files.atlas.areas.find((a) => a.id === area)
  const pic = (rule?.pictures ?? []).map((id) => pictureById(f, id)).find((x) => x && x.kind !== 'Record' && (!x.max || x.max >= wide)) ?? null
  return { pic, land: files.lands?.land[area] ?? null }
}

/** The checked sentence for somebody's move out of a place, if there is one. */
export function moveFor(moves: Move[], atlas: Atlas, area: string, s: Stay): Move | undefined {
  const id = (name: string) => areaFor(atlas, { kind: 'home', year: null, until: null, about: false, name, lat: null, lon: null, close: null }).id
  return s.next ? moves.find((m) => m.people.includes(s.person.id) && id(m.from) === area && id(m.to) === s.next!.area) : undefined
}
/** The family file's own line about somebody on a ship. */
export const shipLine = (p: Person | undefined, ship: string) => p && [...p.lines, ...(p.story ? [p.story] : [])].find((l) => l.text.includes(ship))

/** The people of a place, by the town or parish they were in first. Only the ones with a few people get a part of their own. */
export function byPart(a: Area, few = 5, short = 24): { part: Area['parts'][number] | null; stays: Stay[] }[] {
  if (a.stays.length <= short) return [{ part: null, stays: a.stays }]
  const big = a.parts.filter((p) => p.stays.length >= few), left = new Set(a.stays), out: { part: Area['parts'][number] | null; stays: Stay[] }[] = []
  for (const part of big) {
    const here = new Set(part.stays.map((s) => s.person)), stays = [...left].filter((s) => here.has(s.person))
    for (const s of stays) left.delete(s)
    if (stays.length) out.push({ part, stays })
  }
  if (left.size) out.push({ part: null, stays: [...left] })
  return out
}
