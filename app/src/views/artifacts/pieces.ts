import type { Family } from '../../data/family.ts'
import { nameFor } from '../../data/family.ts'
import type { Label, Picture } from '../../data/types.ts'
import { STRIP, THIN } from './look.ts'
import { keepOff } from './private.ts'

export type Sort = 'all' | 'photos' | 'records'
export const SORTS: { id: Sort; label: string }[] = [{ id: 'all', label: 'Everything' }, { id: 'photos', label: 'Photos' }, { id: 'records', label: 'Records' }]

/** One picture on the wall. The family file repeats a picture for each person in it. Here it's once, with everybody. */
export interface Piece {
  id: string
  pic: Picture
  /** Everything said about it. A page two families are on has a reading for each. */
  says: Picture[]
  people: string[]
  title: string
  /** "About 1890", or nothing when the title says it or nobody knows */
  when: string
  year: number | null
  /** Its typed words */
  reads: string
  /** Width over height */
  shape: number
  strip: boolean
  /** The widest it may be on the wall */
  cap: number
  /** Said beside the year when it isn't certain, or when it's only from the time */
  label: Label | null
}

const fileOf = (x: Picture) => x.sizes[x.sizes.length - 1]?.src ?? x.id
/** The widest a print may be. What the finds list says always wins. After that nothing goes past its own pixels, two to a dot on a sharp
 *  screen, except a very thin line of writing, which is easier to read a little soft than tiny. */
const widest = (x: Picture, dense: number) => { const shape = x.width / x.height; return Math.min(x.max ?? Infinity, shape >= STRIP ? Math.max(x.width / dense, THIN * shape) : x.width / dense) }
/** A gravestone reads like a record, so it hangs with them. */
export const isStone = (x: Picture) => /\b(grave|head)?stone\b/i.test(`${x.title} ${x.id.replaceAll('-', ' ')}`)
export const isRecord = (x: Picture) => x.kind === 'Record' || isStone(x)

/** Every picture that hangs on the wall, once. `dense` is how many of the screen's dots make a pixel, up to 2. */
export function gather(f: Family, dense = 1): Piece[] {
  const files = new Map<string, Picture[]>()
  for (const p of [...f.people, ...f.beside]) for (const x of p.pictures) {
    if (!(x.width > 0 && x.height > 0) || keepOff(f, x)) continue
    // A portrait nobody gave a title was only cut out to go in a circle.
    if (!x.title && x.id.startsWith('face-')) continue
    const had = files.get(fileOf(x)) ?? files.set(fileOf(x), []).get(fileOf(x))!
    if (!had.some((y) => y.id === x.id)) had.push(x)
  }
  const all = [...files.values()]
  // A round face cut from a picture of two people isn't another picture.
  const cut = new Set(all.flat().filter((x) => x.id.startsWith('with-')).flatMap((x) => x.people.map((p) => `face-${p}`)))
  return all.filter((says) => !says.every((x) => cut.has(x.id))).map((had): Piece => {
    const says = [...had].sort((a, b) => b.people.length - a.people.length), pic = says[0]
    const people = [...new Set(says.flatMap((x) => x.people))].filter((id) => f.get(id))
    const one = f.get(people[0]), short = pic.caption.length < 60 ? pic.caption.replace(/\.$/, '') : ''
    const title = pic.title && pic.title !== 'The whole picture' ? pic.title : pic.kind === 'Photo' && people.length ? people.map((id) => nameFor(f, f.get(id)!)).join(' and ') : short || (one ? nameFor(f, one) : pic.kind)
    const year = says.find((x) => x.year !== null)?.year ?? null
    const label = (['Family story', 'Probably', "We don't know", 'From the time'] as const).find((l) => says.some((x) => x.label === l)) ?? null
    return {
      id: pic.id, label: label as Label | null, pic, says, people, title, year, reads: pic.reads, shape: pic.width / pic.height, strip: pic.width / pic.height >= STRIP, cap: widest(pic, dense),
      when: year === null || title.includes(String(year)) ? '' : `${pic.about ? 'About ' : ''}${year}`,
    }
  }).sort((a, b) => (b.year ?? -Infinity) - (a.year ?? -Infinity) || 0)
}

/** A picture from the time, or a drawing, goes with the photos, so a phone's two choices leave nothing out. */
export const only = (all: Piece[], sort: Sort) => (sort === 'all' ? all : all.filter((x) => isRecord(x.pic) === (sort === 'records')))
/** Finds a picture by any of the names it has in the family file. */
export const named = (all: Piece[], id: string) => all.findIndex((x) => x.says.some((y) => y.id === id))

/** Fifty years at a time, newest first, for the headings on a phone. Those without a year come last. */
export function halves(all: Piece[]): { label: string; pieces: Piece[] }[] {
  const out = new Map<string, Piece[]>()
  for (const x of all) { const a = x.year === null ? 0 : Math.floor(x.year / 50) * 50, k = x.year === null ? 'No Date' : a >= 2000 ? '2000 to Today' : `${a} to ${a + 49}`; out.set(k, [...(out.get(k) ?? []), x]) }
  return [...out].map(([label, pieces]) => ({ label, pieces }))
}
/** The stops on the list of years: today, then each hundred years that has something in it. */
export const centuryOf = (year: number | null) => (year === null ? null : year >= 2000 ? 'Today' : String(Math.floor(year / 100) * 100))
