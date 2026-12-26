import { closeness, type Family } from '../../data/family.ts'
import { kindWord, kinWord, lower, nameFor } from '../../data/words.ts'
import type { Opening, Person, Picture } from '../../data/types.ts'
import { AMERICA, type Area, areaFor, type Atlas, type Places, type Shot, slug, type Span, type Stay, type Voyage } from './count.ts'
import type { Files, Land, Move } from './files.ts'

/** "1474 to 1891", or "1500 to 1671 and 1760" with a gap between them. Never that somebody lived there all that time. */
export const yearsSay = (runs: [number, number][]) => runs.map(([a, b]) => (a === b ? `${a}` : `${a} to ${b}`)).join(', ').replace(/, ([^,]*)$/, ' and $1')
/** The same in a list, where a year on its own is left for the place's page when there's a longer run. */
export const yearsBrief = (runs: [number, number][]) => { const long = runs.filter(([a, b]) => a !== b); return yearsSay(long.length ? long : runs) }
/** Years that stay on one line together. */
export const held = (s: string) => s.replace(/(\d{4}) to (\d{4})/g, '$1\u00a0to\u00a0$2')
export const stayYears = (s: Span) => (s.from === null ? '' : yearsSay([[s.from, s.to!]]))

/** What somebody did in the next place, from the kind of record we have there. */
export function nextSay(s: Stay, place: string): string {
  const y = s.next!.year, at = place.startsWith('somewhere ') ? place : `in ${place}`
  switch (s.next!.kind) {
    case 'died': return `died ${at}${y ? `, ${y}` : ''}`
    case 'buried': return `buried ${at}`
    default: return `${at}${y ? ` by ${y}` : ''}`
  }
}
/** While somebody is being looked for, a place with nobody who matches fades back a little. */
export const dims = (lit: ReadonlySet<string> | null, stays: Stay[]) => !!lit && !stays.some((s) => lit.has(s.person.id))
export const inside = (name: string) => name.replace(/^The /, 'the ')

/** What a screen reader says for a place on the map. The size of its dot shows how many people, so the words say it too. One person is said by name, since a press opens them. */
export function markSay(f: Family, name: string, around: boolean, now: Stay[], all: Stay[]): string {
  const place = around ? `Around ${inside(name)}` : name
  return `${place}, ${all.length === 1 ? nameFor(f, all[0].person) : people(now.length)}`
}

/** Finds a picture anywhere in the family by its id. One that was left out of this copy of the site just isn't here. */
const books = new WeakMap<object, Map<string, Picture>>()
export function pictureById(f: Pick<Family, 'site' | 'people' | 'beside'>, id: string): Picture | undefined {
  let b = books.get(f.site)
  if (!b) books.set(f.site, (b = new Map([...f.people, ...f.beside].flatMap((p) => p.pictures.map((x): [string, Picture] => [x.id, x])))))
  return b.get(id)
}
export interface Look { pic: Picture | null; /** how the picture is cut */ shot: Shot | null; land: Land | null }
/** What a place looks like: its own picture first, then its land. */
export function lookOf(f: Family, files: Files, area: string, part?: string, circle?: boolean): Look {
  const rule = part ? files.atlas.parts.find((p) => p.area === area && p.id === part) : files.atlas.areas.find((a) => a.id === area)
  for (const shot of [...(circle && rule?.circle ? [rule.circle] : []), ...(rule?.pictures ?? [])]) { const pic = pictureById(f, shot.id); if (pic) return { pic, shot, land: files.lands?.land[area] ?? null } }
  return { pic: null, shot: null, land: files.lands?.land[area] ?? null }
}
/** The few words under a picture. The whole caption is with the picture when it's opened. */
export const shotParts = ({ pic, shot }: Look) => (pic ? [shot?.full ? pic.caption.replace(/\.$/, '') : shot?.say ?? pic.title, pic.label && pic.label !== 'On record' ? kindWord(pic.label) : pic.kind === 'From the time' ? kindWord(pic.kind) : ''].filter(Boolean) as string[] : [])
/** The country, where it says something the name doesn't, and the years. */
export const underSay = (a: Area, years = yearsSay(a.runs)) => [a.country === a.name || a.country === AMERICA ? '' : a.country, years].filter(Boolean).join(', ')
export const cantPlace = (n: number) => `${n} ${n === 1 ? 'Person' : 'People'} Not on the Map`
export const people = (n: number) => (n === 1 ? '1 person' : `${n} people`)

/** Which district and town a place's full name belongs to, going by the people who were there. */
const named = new WeakMap<Places, Map<string, string[]>>()
function whereIs(places: Places, atlas: Atlas, name: string): string[] {
  let by = named.get(places)
  if (!by) {
    named.set(places, (by = new Map()))
    for (const a of places.areas) for (const s of a.stays) for (const x of s.spots) if (!by.has(x.name)) by.set(x.name, [a.id])
    for (const a of places.areas) for (const p of a.parts) for (const s of p.stays) for (const x of s.spots) by.set(x.name, [a.id, p.id])
  }
  const known = by.get(name)
  if (known) return known
  const id = areaFor(atlas, { kind: 'home', year: null, until: null, about: false, name, lat: null, lon: null, close: null }).id, town = slug(name.split(', ')[0])
  const part = places.byId.get(id)?.parts.find((p) => p.id === slug(name) || slug(p.name) === town)
  return part ? [id, part.id] : [id]
}
/** Somebody who left a place, or several who left together, the checked sentence about it if there is one, and every place they went in order: the stops, then the end. */
export interface Leaving { who: Stay[]; move: Move | null; to: string[][] }
/** Who left a place, oldest first. A town also has the moves to another town in the same district. */
export function leaving(places: Places, atlas: Atlas, moves: Move[], area: string, part: string | null, stays: Stay[]): Leaving[] {
  const out: Leaving[] = [], from = moves.map((m) => ({ m, from: whereIs(places, atlas, m.from), to: whereIs(places, atlas, m.to) }))
    .filter((x) => x.from[0] === area && (part ? x.from[1] === part && x.to.join() !== x.from.join() : x.to[0] !== area))
  for (const s of stays) {
    const mine = from.filter((x) => x.m.people.includes(s.person.id)), x = mine.find((q) => q.to[0] === s.next?.area) ?? mine[0]
    if (!x) { if (s.next) out.push({ who: [s], move: null, to: [[s.next.area]] }); continue }
    const same = out.find((l) => l.move === x.m)
    if (same) { same.who.push(s); continue }
    // The districts on the way, when following them one by one does lead there.
    const way: string[][] = []
    let at = s.next?.area
    while (at && at !== x.to[0] && way.length < 6) { way.push([at]); at = places.byId.get(at)?.stays.find((q) => q.person === s.person)?.next?.area }
    const end = x.to[0] === area ? x.to : [x.to[0]]
    out.push({ who: [s], move: x.m, to: at && at === x.to[0] && x.to[0] !== area ? [...way, end] : [end] })
  }
  // The moves we can tell come first, then who sailed on a ship we know, then the ones known only by where they were next.
  const rank = (l: Leaving) => (l.move ? 0 : atlas.voyages.some((v) => v.people.includes(l.who[0].person.id)) ? 1 : 2)
  return out.sort((a, b) => rank(a) - rank(b))
}
/** The family file's own line about somebody on a ship. */
export const shipLine = (p: Person | undefined, ship: string): Opening | undefined => p && [...p.lines, ...(p.story ? [p.story] : [])].find((l) => l.text.includes(ship))

/** Nearest to Conor first. Past the great-grandparents, everybody Conor comes from goes before their brothers and sisters. */
export function nearest(f: Pick<Family, 'get'>, stays: Stay[]): Stay[] {
  const all = stays.map((s) => { const far = closeness(f, s.person); return { s, far, beside: far > 3 && s.person.back === null } })
  return all.sort((a, b) => Number(a.beside) - Number(b.beside) || a.far - b.far).map((x) => x.s)
}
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

/** Every ship we know, in the order they sailed, with where it was going. One with no crossing on record has no way. */
export interface Sailing { id: string; ship: string; year: number; label: Voyage['label']; people: string[]; pictures: string[]; way: string }
export const sailings = ({ voyages, ships = [] }: Atlas): Sailing[] => [...voyages.map((v) => ({ ...v, pictures: v.pictures ?? [], way: v.landed ? `${v.from.name} to ${v.to.name}` : `From ${v.from.name}, bound for ${v.to.name}` })), ...ships.map((v) => ({ ...v, pictures: v.pictures ?? [], way: '' }))].sort((a, b) => a.year - b.year)
/** What the crossings are, in a list and on their own page: "Ships, 1635 to 1904". */
export const shipsSay = (all: Pick<Sailing, 'year'>[]) => { const y = all.map((v) => v.year); return y.length ? `Ships, ${held(yearsSay([[Math.min(...y), Math.max(...y)]]))}` : 'Ships' }
/** The picture for all of them: a ship itself when the family has one, and a ship's list when it hasn't. */
export function shipShown(f: Pick<Family, 'site' | 'people' | 'beside'>, { atlas, words }: Files): Picture | null {
  const all = [...(words.crossings?.chapter?.pictures.map((x) => x.find) ?? []), ...sailings(atlas).flatMap((v) => v.pictures)].flatMap((id) => pictureById(f, id) ?? [])
  return all.find((x) => x.kind !== 'Record') ?? all[0] ?? null
}
/** Somebody in one line, and who they are to Conor: "Amos Merrow, great-grandfather". Somebody with no name is only the second. */
export const whoSay = (f: Family, p: Person) => { const name = nameFor(f, p), is = kinWord(f, p); return [name, is !== name && lower(is)].filter(Boolean).join(', ') }
/** Who to name under a ship when all the ships are on one page: whoever Conor comes from, and how many more there were. One more is named too. */
export function aboard(all: Person[]): { named: Person[]; more: string } {
  const named = all.filter((p) => p.back !== null), rest = all.filter((p) => p.back === null), theirs = (p: Person) => p.parents.some((q) => named.some((n) => n.id === q.id))
  if (rest.length < 2 || !named.length) return { named: all, more: '' }
  return { named, more: rest.every(theirs) ? `${rest.length} ${named.some(theirs) ? 'More ' : ''}Children` : `${rest.length} More People` }
}
/** The first few lines of a longer paragraph, ending where a sentence does, and the rest of it. */
export function opening(text: string, about = 100): [string, string] {
  for (const m of text.matchAll(/[.!?]["”’]?\s+(?=[\p{Lu}"“])/gu)) { const at = m.index + m[0].length; if (at >= about) return text.length - at > 40 ? [text.slice(0, at).trimEnd(), text.slice(at)] : [text, ''] }
  return [text, '']
}
/** The family file's line about a ship, put after a name, so its first word loses its capital: "Amos had a ticket". */
export const afterName = (s: string) => s.replace(/^(Booked|Listed)\b/, (w) => `was ${w.toLowerCase()}`).replace(/^(Sailed|Had|Left|Came|Went|Was)\b/, (w) => w.toLowerCase())
