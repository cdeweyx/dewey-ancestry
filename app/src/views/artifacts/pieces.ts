import type { Family } from '../../data/family.ts'
import { nameFor } from '../../data/family.ts'
import type { Picture } from '../../data/types.ts'
import { SMALL_SCAN, SMALL_SHARE, STRETCH, STRIP, THIN } from './look.ts'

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
  /** "about 1890", or nothing when the title says it or nobody knows */
  when: string
  year: number | null
  /** Its typed words */
  reads: string
  /** Width over height */
  shape: number
  strip: boolean
  /** The widest it may be shown on the wall */
  cap: number
}
export interface Stretch { id: string; label: string; from: number | null; pieces: Piece[] }

const fileOf = (x: Picture) => x.sizes[x.sizes.length - 1]?.src ?? x.id
/** The widest a picture may be shown here. What the finds list says always wins. After that, nothing goes past its own pixels, except
 *  a very thin line of print, which is easier to read a little soft than tiny. */
const most = (x: Picture) => {
  const shape = x.width / x.height, strip = shape >= STRIP, small = !strip && Math.max(x.width, x.height) < SMALL_SCAN
  return Math.min(x.max ?? Infinity, small ? x.width * SMALL_SHARE : strip ? Math.max(x.width, THIN * shape) : x.width)
}

export function gather(f: Family, leave: string[] = []): Piece[] {
  const files = new Map<string, Picture[]>()
  for (const p of [...f.people, ...f.beside]) for (const x of p.pictures) {
    if (!(x.width > 0 && x.height > 0) || leave.includes(x.id)) continue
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
    return {
      id: pic.id, pic, says, people, title, year, reads: pic.reads, shape: pic.width / pic.height, strip: pic.width / pic.height >= STRIP, cap: most(pic),
      when: year === null || title.includes(String(year)) ? '' : `${pic.about ? 'about ' : ''}${year}`,
    }
  }).sort((a, b) => (b.year ?? -Infinity) - (a.year ?? -Infinity) || 0)
}

export const only = (all: Piece[], sort: Sort) => (sort === 'all' ? all : all.filter((x) => x.pic.kind === (sort === 'photos' ? 'Photo' : 'Record')))
/** Finds a picture by any of the names it has in the family file. */
export const named = (all: Piece[], id: string) => all.findIndex((x) => x.says.some((y) => y.id === id))

/** The wall in stretches of years, newest first. Inside one, pictures come first and then the writing. */
export function stretches(all: Piece[]): Stretch[] {
  const dated = all.filter((x) => x.year !== null), none = all.filter((x) => x.year === null)
  const tens: Piece[][] = []
  for (const x of dated) { const last = tens.at(-1); if (last && Math.floor(last[0].year! / 10) === Math.floor(x.year! / 10)) last.push(x); else tens.push([x]) }
  const joined: Piece[][] = []
  for (const t of tens) { const last = joined.at(-1); if (last && last.length < STRETCH) last.push(...t); else joined.push([...t]) }
  if (joined.length > 1 && joined.at(-1)!.length < STRETCH / 2) { const end = joined.pop()!; joined.at(-1)!.push(...end) }
  const inside = (x: Piece[]) => [...x.filter((p) => !p.strip), ...x.filter((p) => p.strip)]
  const out = joined.map((x): Stretch => { const a = x.at(-1)!.year!, b = x[0].year!; return { id: String(b), label: a === b ? String(a) : `${a} to ${b}`, from: b, pieces: inside(x) } })
  return none.length ? [...out, { id: 'no-year', label: 'No year', from: null, pieces: inside(none) }] : out
}
