import { picturesOf } from './chapters.ts'
import type { Family } from './family.ts'
import type { Person, Picture } from './types.ts'

/** Old pages spell loosely: Thorvald is Torvald, Christian is Kristian, Agnes is Agniss. The first three letters are enough to tell. */
const start = (w: string) => w.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ø/g, 'o').replace(/th/g, 't').replace(/ch/g, 'k').slice(0, 3)
const starts = (s: string) => new Set((s.match(/\p{L}{3,}/gu) ?? []).map(start))
const idsOn = (x: Picture) => x.id.split('-').filter((id) => /^p\d+$/.test(id))
/** Whether a record's title or its words name somebody. A last name only counts in the title, since a page of one family says it on every line. */
function names(x: Picture, p: Person): boolean {
  const all = p.name.full.match(/\p{L}{3,}/gu) ?? [], title = starts(x.title), reads = starts(x.reads)
  return all.some((w) => title.has(start(w)) || (w !== p.name.last && reads.has(start(w))))
}
/**
 * Whether the part of a record a page shows has this person's own line in it. A joined record lists whose lines it has. Any other one is
 * filed under the people it's about, first whoever its line belongs to: the rest have to be named, and so does the first when somebody else is.
 */
export function ownLine(f: Pick<Family, 'get'>, p: Person, x: Picture): boolean {
  const rows = Object.keys(x.line?.rows ?? {}); if (rows.length) return rows.includes(p.id)
  const ids = idsOn(x); if (!ids.includes(p.id)) return false
  return names(x, p) || (ids[0] === p.id && !ids.some((id) => { const q = f.get(id); return !!q && names(x, q) }))
}
/** The record that stands in for a photo, always with their own line: a census before anything else, since it has the household around them. */
export function inkOf(f: Pick<Family, 'get'>, p: Person): Picture | undefined {
  const all = picturesOf(p).filter((x) => x.line && !x.whole && ownLine(f, p, x))
  return all.find((x) => /\bcensus\b/i.test(x.title)) ?? all[0]
}
/** A phone's thin strip starts at the left of the line, so it's only for whoever the line starts with. */
export const leadsLine = (p: Person, x: Picture) => idsOn(x)[0] === p.id
