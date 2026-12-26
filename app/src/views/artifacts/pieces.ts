import type { Family } from '../../data/family.ts'
import { beside, cap, kindWord, middleName, nameFor } from '../../data/words.ts'
import type { Label, Person, Picture } from '../../data/types.ts'
import { INK, READS, SOFT, STANDS, STRIP, THIN } from './look.ts'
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
  /** Ids of closer cuts of this same photo, so a link to one opens this */
  also: string[]
  title: string
  /** "About 1890", or nothing when nobody knows */
  when: string
  /** The line under the title: "1916  Probably Walter", or "2009, Walter" when nothing about it is in doubt */
  under: string
  /** The end of that line that says how sure we are, or nothing */
  sure: string
  year: number | null
  /** Its typed words */
  reads: string
  /** Width over height */
  shape: number
  /** Long and thin, so a phone shows a window onto it. One that's only ever shown whole isn't, whatever its shape. */
  strip: boolean
  /** A gravestone, which never opens a wall */
  stone: boolean
  /** A photo of somebody in the family, which opens one */
  face: boolean
  /** The widest it may be on the wall */
  cap: number
  /** Said beside the year when it isn't certain, or when it's only from the time */
  label: Label | null
}

/** What somebody is called on a card: the name on their own page, and for Conor the short one the Tree and the Timeline use. */
export const called = (f: Family, p: Person) => (p.id === 'you' && middleName(f)) || nameFor(f, p)
/** A written title may have somebody's middle name when their own page doesn't. A title that quotes a paper keeps what the paper says. */
const shorter = (f: Family, people: string[], title: string) => (/["“]/.test(title) ? title : people.reduce((t, id) => { const p = f.get(id)!; return p.name.known ? t.replace(p.name.full, () => called(f, p)) : t }, title))
const fileOf = (x: Picture) => x.sizes[x.sizes.length - 1]?.src ?? x.id
/** The widest a print may be. What the finds list says always wins. After that nothing goes past its own pixels, two to a dot on a sharp
 *  screen. Writing is easier to read a little soft than tiny, so a strip may use one to a dot until it's as tall as a row of writing
 *  likes to be, and a very thin one may go a little past that. Any other small one may go a little soft too, so it isn't tiny beside the rest. */
const widest = (x: Picture, dense: number) => { const shape = x.width / x.height; return Math.min(x.max ?? Infinity, shape >= STRIP ? Math.max(x.width / dense, Math.min(x.width * INK, READS * shape), THIN * INK * shape) : Math.max(x.width / dense, Math.min(x.width, STANDS * shape, (x.width / dense) * SOFT))) }
/** A gravestone reads like a record, so it hangs with them. */
export const isStone = (x: Picture) => /\b(grave|head)?stone\b/i.test(`${x.title} ${x.id.replaceAll('-', ' ')}`)
export const isRecord = (x: Picture) => x.kind === 'Record' || isStone(x)

/** Between a year and its label. A label never follows a comma, so it's a little room instead, and a line can still turn there. */
export const ROOM = '\u00a0 '
const list = (all: string[]) => (all.length < 3 ? all.join(' and ') : `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}`)
/** Where a title says a first name, or null. Old papers spell loosely, so Harriet's title still names a Harriett. */
function saidAt(title: string, names: string[]): { at: number; own: boolean } | null {
  for (const m of title.matchAll(/[\p{L}]+/gu)) if (names.some((n) => n && (n === m[0] || n.length > 5 && m[0].length > 5 && n.slice(0, 5) === m[0].slice(0, 5)))) return { at: m.index, own: /^['’]s?(?!\p{L})/u.test(title.slice(m.index + m[0].length)) }
  return null
}
/** Who the line under a title has to name. "Probably" says who it's about, since alone it leaves people asking "probably what?". And a
 *  title that names nobody, like "In the garden", gets the name of whoever is in it. */
function whoUnder(f: Family, people: string[], title: string, pic: Picture, label: string | null): string {
  if (label && label !== 'Probably') return kindWord(label)
  if (label && !beside(label, title)) return ''
  const all = people.map((id) => { const p = f.get(id)!, name = called(f, p), first = p.id === 'you' ? name : p.name.known ? p.name.short.split(' ')[0] : name; return { first, said: saidAt(title, [first, p.name.known ? p.name.first : '']) } })
  const said = all.filter((x) => x.said).sort((a, b) => a.said!.at - b.said!.at)
  if (!label) return said.length || all.length > 2 ? '' : list([...new Set(all.map((x) => x.first))])
  // "Somebody, from Walter's home" is a photo of somebody else. Walter's name under it would say it's Walter.
  if (pic.kind === 'Photo' && !isStone(pic) && said.length && said.every((x) => x.said!.own)) return ''
  return [label, list([...new Set((said.length ? said : all.slice(0, 4)).map((x) => x.first))])].filter(Boolean).join(' ')
}

const MONTH = '(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan\\.?|Feb\\.?|Aug\\.?|Sept?\\.?|Oct\\.?|Nov\\.?|Dec\\.?)(?: \\d{1,2},)?'
/** A title's date, when that's how it ends: "in 1904", ", about 1904", ", probably 1904", "from 1904 to 1906", ", June 5, 1904", "(1904)". */
const ENDS = new RegExp(`^(.*?\\S)(?:,(?: in)?| in|(?= \\()|(?= (?:about|around|circa|ca?\\.|probably|perhaps|between|from) )) \\(?((?:(?:about|around|circa|ca?\\.|probably|perhaps|before|after|between|from|early|late|the|of|spring|summer|fall|autumn|winter|${MONTH}) )*)(\\d{4})(?:( to | and | or | ?[-\u2013] ?)(\\d{4}|\\d{2}))?\\)?$`, 'iu')
/** The year has its own line, always in the same spot, so a title gives up the date at its end. What that date says goes along: a doubt, a range or a month. */
export function dated(title: string, year: number | null, about: boolean): { title: string; when: string } {
  const plain = year === null ? '' : `${about ? 'About ' : ''}${year}`, m = ENDS.exec(title); if (year === null || !m) return { title, when: plain }
  const [, rest, said, a, join, b] = m, to = b ? +(b.length < 4 ? a.slice(0, 2) + b : b) : +a, both = /\b(?:between|from)\b/i.test(said)
  // Another year, or "a letter from 1904", is part of the title.
  if (year < +a || year > to || both && !b) return { title, when: plain }
  const words = said.replace(/\b(?:around|circa|ca?\.)/gi, 'about').replace(/^(?:the|from) /i, ''), more = about && !/about|probably|perhaps|between|before|after/i.test(words) ? 'about ' : ''
  return { title: rest, when: cap(`${more}${words}${a}${b ? `${/and|or/.test(join) ? join : ' to '}${to}` : ''}`) }
}

const SMALL = new Set('a about an and at by from his her in is of on or our she he the their them they this to was were with photo picture'.split(' '))
/** Whether a sentence says anything these don't. "Walter and Ada, 2009." under their names and the year only says them again. */
export function saysMore(sentence: string, had: string[]): boolean {
  const words = (t: string) => t.toLowerCase().replace(/['’]s\b/g, '').match(/[\p{L}\p{N}]+/gu) ?? [], seen = new Set(had.flatMap(words))
  return words(sentence).some((w) => !SMALL.has(w) && !seen.has(w))
}

/** Every picture that hangs on the wall, once. Each has a year, and a guessed one says "About". `dense` is how many of the screen's dots make a pixel, up to 2. It's worked out once for a visit. */
export function gather(f: Family, dense = 1): Piece[] { const had = walls.get(f) ?? new Map<number, Piece[]>(), all = had.get(dense) ?? every(f, dense); walls.set(f, had.set(dense, all)); return all }
const walls = new WeakMap<Family, Map<number, Piece[]>>()
function every(f: Family, dense: number): Piece[] {
  const files = new Map<string, Picture[]>()
  for (const p of [...f.people, ...f.beside]) for (const x of p.pictures) {
    if (!(x.width > 0 && x.height > 0) || x.wall === false || keepOff(f, x)) continue
    // A portrait nobody gave a title was only cut out to go in a circle.
    if (!x.title && x.id.startsWith('face-')) continue
    const had = files.get(fileOf(x)) ?? files.set(fileOf(x), []).get(fileOf(x))!
    if (!had.some((y) => y.id === x.id)) had.push(x)
  }
  // One without a year has no place among the rest. It's still on somebody's own page.
  const all = [...files.values()].filter((says) => says.some((x) => x.year !== null))
  // A round face cut from a picture of two people isn't another picture.
  const cut = new Set(all.flat().filter((x) => x.id.startsWith('with-')).flatMap((x) => x.people.map((p) => `face-${p}`)))
  // Neither is one person cut out of a photo that hangs here with everybody in it. It has the same proof, and the same caption but for the names left out.
  const wider = (x: Picture) => all.find((had) => had.every((y) => y.id !== x.id) && had.some((y) => x.kind === 'Photo' && y.kind === 'Photo' && x.why && y.why === x.why && y.year === x.year && x.caption && y.caption !== x.caption && y.caption.endsWith(` ${x.caption}`) && y.width * y.height > x.width * x.height))
  const inside = new Map<Picture[], string[]>()
  for (const says of all) { const w = says.map(wider); if (w.every(Boolean)) inside.set(w[0]!, [...(inside.get(w[0]!) ?? []), ...says.map((x) => x.id)]) }
  const gone = new Set([...inside.values()].flat())
  return all.filter((says) => !says.every((x) => cut.has(x.id) || gone.has(x.id))).map((had) => pieceOf(f, had, dense, inside.get(had))).sort((a, b) => b.year! - a.year!)
}
/** `own` is the picture somebody came from, when several share a page: its title and its words come first. On the wall the one with the most people does. */
function pieceOf(f: Family, had: Picture[], dense: number, also: string[] = [], own?: string): Piece {
  const says = [...had].sort((a, b) => Number(b.id === own) - Number(a.id === own) || b.people.length - a.people.length), pic = says[0]
  const people = [...new Set(says.flatMap((x) => x.people))].filter((id) => f.get(id))
  const one = f.get(people[0]), short = pic.caption.length < 60 ? pic.caption.replace(/\.$/, '') : ''
  const worded = pic.title && pic.title !== 'The whole picture' ? shorter(f, people, pic.title) : pic.kind === 'Photo' && people.length ? people.map((id) => called(f, f.get(id)!)).join(' and ') : short || (one ? called(f, one) : kindWord(pic.kind))
  const year = says.find((x) => x.year !== null)?.year ?? null
  const { title, when } = dated(worded, year, pic.about)
  const doubts = ['Family story', 'Probably', "We don't know", 'From the time'] as const, label = doubts.find((l) => pic.label === l) ?? doubts.find((l) => says.some((x) => x.label === l)) ?? null
  // A doubt is about whoever it was said of. The others on the page may be on record.
  const who = whoUnder(f, label ? people.filter((id) => says.some((x) => x.label === label && x.people.includes(id))) : people, title, pic, label)
  return {
    id: pic.id, also, label: label as Label | null, pic, says, people, title, year, reads: pic.reads, shape: pic.width / pic.height, strip: !pic.whole && pic.width / pic.height >= STRIP, stone: isStone(pic), face: pic.kind === 'Photo' && people.length > 0 && label !== 'From the time' && !isStone(pic), cap: widest(pic, dense),
    when, sure: label ? who : '', under: [when, who].filter(Boolean).join(label ? ROOM : ', '),
  }
}
/** The pictures another view or somebody's page has, in its order, to open here. One that hangs on the wall comes with everything the wall
 *  knows about it, under this picture's own title. Any other, like a picture only one story uses, stands by itself, and never goes on the wall. */
export function piecesFor(f: Family, list: Picture[], dense = 1, pressed?: string): Piece[] {
  const all = gather(f, dense), out: Piece[] = [], onWall = (id: string) => all.find((y) => y.says.some((z) => z.id === id)), first = list.find((y) => y.id === pressed), its = first && !keepOff(f, first) ? onWall(first.id) : undefined
  for (const y of list) {
    // Two of the list can share a page, and it's there once. It has the words of the one that was pressed.
    const x = its?.says.some((z) => z.id === y.id) ? first! : y
    if (!(x.width > 0 && x.height > 0) || keepOff(f, x)) continue
    const on = onWall(x.id)
    // A story's own words under a picture take the place of its caption.
    const one = !on ? pieceOf(f, [x], dense) : on.pic.id !== x.id ? { ...pieceOf(f, on.says.map((y) => (y.id === x.id ? x : y)), dense, on.also, x.id), id: on.id } : on.says.some((y) => y.caption === x.caption) ? on : { ...on, says: on.says.map((y) => (y.id === x.id ? x : y)) }
    if (!out.some((y) => y.id === one.id)) out.push(one)
  }
  return out
}

/** A picture from the time, or a drawing, goes with the photos, so a phone's two choices leave nothing out. */
export function only(all: Piece[], sort: Sort): Piece[] {
  if (sort === 'all') return all
  const had = kinds.get(all) ?? { photos: all.filter((x) => !isRecord(x.pic)), records: all.filter((x) => isRecord(x.pic)) }; kinds.set(all, had); return had[sort]
}
const kinds = new WeakMap<Piece[], { photos: Piece[]; records: Piece[] }>()
/** Whether there are both photos and records, so there's something to choose between. */
export const hasBoth = (all: Piece[]) => only(all, 'photos').length > 0 && only(all, 'records').length > 0
/** What the wall shows when somebody asks for this. The other side when there's nothing on this one, so nobody lands on an empty wall. */
export const sideOf = (all: Piece[], want: Sort): Sort => (!all.length || only(all, want).length ? want : want === 'photos' ? 'records' : 'photos')
/** Finds a picture by any of the names it has in the family file. */
export const named = (all: Piece[], id: string) => all.findIndex((x) => x.says.some((y) => y.id === id) || x.also.includes(id))

/** Fifty years at a time, newest first, for the headings on a phone. */
export function halves(all: Piece[]): { label: string; pieces: Piece[] }[] {
  const out = new Map<string, Piece[]>()
  for (const x of all) { const a = Math.floor(x.year! / 50) * 50, k = a >= 2000 ? 'Since 2000' : `${a} to ${a + 50}`; out.set(k, [...(out.get(k) ?? []), x]) }
  return [...out].map(([label, pieces]) => ({ label, pieces }))
}
/** The stops on the list of years: today, then each hundred years that has something in it. */
export const centuryOf = (year: number | null) => (year === null ? null : year >= 2000 ? 'Today' : String(Math.floor(year / 100) * 100))
