import type { Family } from '../../data/family.ts'
import type { Person, Spot } from '../../data/types.ts'

// Who was where, worked out from the family file. Nothing here knows a real place: the names people use for a district, and which
// farms and parishes belong to it, come from atlas.json in this view's own folder of files.

/** One district, and how to tell that a place belongs to it. The first entry in the list that fits wins. */
export interface AreaRule {
  id: string
  /** What people call it */
  name: string
  /** What it's listed under: a country, or America */
  country: string
  /** Fits a place whose name ends this way: "Ohio" fits "Stark County, Ohio" */
  ends?: string[]
  /** Fits a place with exactly this name */
  is?: string[]
  /** Fits a town, or a place near one, this close: latitude, longitude, kilometers */
  within?: [number, number, number]
  /** Only for a place known this well */
  close?: NonNullable<Spot['close']>[]
  /** Fits a place the family file puts at exactly one of these, which is where it puts farms it knows only by their parish */
  same?: [number, number][]
  /** Its own pictures, best first */
  pictures?: Shot[]
  /** The one in its circle on the map, when that's better as something else */
  circle?: Shot
  /** Where its picture goes on the computer's map: a spot on the paper beside the true one, and the side its name goes. `wrap` puts the name on two lines. */
  spot?: { x: number; y: number; side: 'r' | 'l' | 'b' | 't'; wrap?: boolean; /** how far its name sits off center in a smaller window */ lean?: number }
  /** Too wide to be a place of its own, like a whole country. It holds only people with nowhere better inside it. */
  wide?: boolean
}
/** A picture of a place, and how it's cut. Whole, it opens with its full caption. */
export interface Shot {
  id: string
  /** A few words under it. Without them it's the picture's own title. */
  say?: string
  /** Its whole caption goes under it on the page, since the picture could be taken for something it isn't */
  full?: boolean
  /** How much to lose along the bottom, as a part of its height, where the photographer wrote on it */
  trim?: number
  /** Which part shows on its page and at the top of a phone's list, in percent */
  at?: [number, number]
  list?: [number, number]
  /** The circle on the map: its middle, and its size as a part of the shorter side */
  round?: [number, number, number]
}
/** A town, parish or valley inside a district, for places the family file spreads over several names. Same rules, first fit wins. */
export interface PartRule extends Omit<AreaRule, 'country' | 'wide'> {
  area: string
  at?: [number, number]
  /** We know the parish and not the spot, so it never gets a pin */
  around?: boolean
}
/** A crossing with a named ship. `landed` is false when the record says only where they were bound. */
/** `line` is the way it's drawn on the paper, over water: `node tools/places/water.mjs` checks that. `t` is how far along its name goes, by length, and `dy` how far off the line. `drop` is how much lower it sits in a smaller window. `fade` is where it starts to fade and where it's gone. `narrow` is for a smaller window. */
export interface Way { way: [number, number][]; t: number; dy: number; drop?: number; fade?: [[number, number], [number, number]] }
export interface Voyage { line?: Way & { narrow?: Way }; id: string; ship: string; year: number; unsure?: string; from: Port; to: Port; landed: boolean; people: string[]; /** its list, or the ship itself, best first. Never another ship like it */ pictures?: string[] }
/** A ship somebody was on where the record isn't about the crossing. It gets the record's own sentence, and never a line on the map. */
export interface Ship { id: string; ship: string; year: number; unsure?: string; people: string[]; pictures?: string[] }
/** Where to cut a ship's list, and which lines are the family's, each in shares of the picture. `of` is part of its file's name, so a picture that's been cut again since never gets gold on somebody else's line. */
export interface Cut { of: string; /** the top and the height that show */ keep: [number, number]; /** the same, with more to read under it */ short?: [number, number]; /** left, top, width and height */ lines?: [number, number, number, number][] }
export interface Port { name: string; at: [number, number] }
export interface Atlas {
  areas: AreaRule[]; parts: PartRule[]; voyages: Voyage[]; ships?: Ship[]
  /** The place whose page to read first */
  first?: string
  /** The side a smaller place's name goes, when it can */
  sides?: Record<string, 'r' | 'l' | 'b' | 't'>
  /** How each ship's list is cut, by the picture's id */
  cuts?: Record<string, Cut>
}
export const NO_ATLAS: Atlas = { areas: [], parts: [], voyages: [] }

/** One person in one place: what the file says happened there, in order. */
/** First and last year we know of. Null when nothing has a year. */
export interface Span { from: number | null; to: number | null }
export interface Stay extends Span {
  person: Person
  spots: Spot[]
  /** The next district in their life, when the order is known */
  next: { area: string; year: number | null; kind: Spot['kind'] } | null
}
interface Pin { id: string; name: string; lat: number | null; lon: number | null; /** no exact spot is known */ around: boolean }
export interface Part extends Pin { stays: Stay[]; from: number | null; to: number | null }
export interface Area {
  id: string; name: string; country: string; wide: boolean
  /** It has a picture of its own */
  pictured: boolean
  /** The one to read first */
  first: boolean
  /** One for each person, oldest first */
  stays: Stay[]
  from: number | null
  to: number | null
  /** The years with nobody taken out: a gap of more than 60 years starts a new run */
  runs: [number, number][]
  parts: Part[]
}
export interface Places { areas: Area[]; byId: Map<string, Area>; /** people with at least one place */ placed: number; nowhere: Person[] }

const STATES = new Set('Alabama,Alaska,Arizona,Arkansas,California,Colorado,Connecticut,Delaware,Florida,Georgia,Hawaii,Idaho,Illinois,Indiana,Iowa,Kansas,Kentucky,Louisiana,Maine,Maryland,Massachusetts,Michigan,Minnesota,Mississippi,Missouri,Montana,Nebraska,Nevada,New Hampshire,New Jersey,New Mexico,New York,North Carolina,North Dakota,Ohio,Oklahoma,Oregon,Pennsylvania,Rhode Island,South Carolina,South Dakota,Tennessee,Texas,Utah,Vermont,Virginia,Washington,West Virginia,Wisconsin,Wyoming'.split(','))
export const AMERICA = 'America'
const GAP = 60

export function km(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const r = Math.PI / 180, x = Math.sin(((bLat - aLat) * r) / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(((bLon - aLon) * r) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(x))
}
export const slug = (s: string) => s.toLowerCase().replace(/ø/g, 'o').replace(/æ/g, 'ae').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')

function fits(r: Omit<AreaRule, 'country' | 'id' | 'name'>, s: Spot): boolean {
  if (r.close && !(s.close && r.close.includes(s.close))) return false
  if (r.is?.includes(s.name) || r.ends?.some((e) => s.name === e || s.name.endsWith(`, ${e}`))) return true
  if (r.same?.some(([lat, lon]) => lat === s.lat && lon === s.lon)) return true
  // A county's or a state's middle says nothing about where in it somebody lived, so only a town or "near" one can be measured.
  return !!r.within && s.lat != null && s.lon != null && (s.close === 'town' || s.close === 'near') && km(r.within[0], r.within[1], s.lat, s.lon) <= r.within[2]
}
/** The district a place belongs to. Without an entry of its own it's the state, or the country. */
export function areaFor(atlas: Atlas, s: Spot): Pick<AreaRule, 'id' | 'name' | 'country' | 'wide' | 'pictures'> {
  const known = atlas.areas.find((r) => fits(r, s))
  if (known) return known
  const last = s.name.split(', ').at(-1)!
  return { id: slug(last), name: last, country: STATES.has(last) ? AMERICA : last }
}

/** A life's places in order. A birth comes first and a burial last, even with no year. A home with no year has no place in the order. */
export function inOrder(places: Spot[]): Spot[] {
  const rank = (s: Spot) => ({ born: 0, baptized: 1, journey: 2, home: 2, died: 3, buried: 4 })[s.kind]
  const at = (s: Spot) => s.year ?? (rank(s) < 2 ? -Infinity : rank(s) > 2 ? Infinity : null)
  return places.filter((s) => at(s) !== null).sort((a, b) => (at(a) === at(b) ? 0 : at(a)! - at(b)!) || rank(a) - rank(b))
}
const numbersIn = (spots: Spot[]) => spots.flatMap((s) => [s.year, s.until].filter((y): y is number => y != null))
const ends = (ys: number[]): [number | null, number | null] => (ys.length ? [Math.min(...ys), Math.max(...ys)] : [null, null])
/** Oldest first. Somebody with no year here goes by when they were born, then last. */
const oldest = (a: Stay, b: Stay) => (a.from ?? a.person.born?.year ?? 9999) - (b.from ?? b.person.born?.year ?? 9999)

export function runsOf(stays: Stay[]): [number, number][] {
  // A local file supplies individual events, never evidence of a continuous stay.
  if (stays[0]?.person.local) return [...new Set(stays.flatMap(s => numbersIn(s.spots)))].sort((a, b) => a - b).map(y => [y, y])
  const out: [number, number][] = []
  for (const s of [...stays].filter((x) => x.from !== null).sort((a, b) => a.from! - b.from!)) {
    const last = out.at(-1)
    if (last && s.from! - last[1] <= GAP) last[1] = Math.max(last[1], s.to!)
    else out.push([s.from!, s.to!])
  }
  return out
}

function partsOf(atlas: Atlas, id: string, stays: Stay[]): Part[] {
  const rules = atlas.parts.filter((r) => r.area === id), all = stays.flatMap((s) => s.spots)
  const spotKey = (s: Spot) => `${s.lat},${s.lon}`
  // Several farms can share one town's spot. The town gives it its name.
  const towns = new Map<string, string>(), town = (s: Spot) => s.close === 'town' && !/ County(,|$)/.test(s.name)
  for (const s of all) if (town(s) && s.lat != null && !towns.has(spotKey(s))) towns.set(spotKey(s), s.name)
  const out = new Map<string, Part>()
  for (const stay of stays) for (const s of stay.spots) {
    const r = rules.find((x) => fits(x, s))
    let made: Pin
    if (r) made = { id: r.id, name: r.name, lat: r.at?.[0] ?? s.lat, lon: r.at?.[1] ?? s.lon, around: r.around ?? !town(s) }
    else if (s.lat == null || s.lon == null || !s.close || s.close === 'region') continue // only the district is known
    else {
      const known = towns.get(spotKey(s)), name = (known ?? s.name).split(', ')[0]
      made = { id: slug(known ?? s.name), name, lat: s.lat, lon: s.lon, around: !known }
    }
    let p = out.get(made.id)
    if (!p) out.set(made.id, (p = { ...made, stays: [], from: null, to: null }))
    if (!r?.around && town(s)) p.around = false
    const had = p.stays.find((x) => x.person === stay.person)
    if (had) had.spots.push(s)
    else p.stays.push({ ...stay, spots: [s] })
  }
  for (const p of out.values()) {
    for (const s of p.stays) [s.from, s.to] = ends(numbersIn(s.spots))
    p.stays.sort(oldest);
    [p.from, p.to] = ends(p.stays.flatMap((s) => numbersIn(s.spots)))
  }
  // Two towns with one name each say their state too: "Newport, Rhode Island".
  const found = [...out.values()], same = new Map<string, number>()
  for (const p of found) same.set(p.name, (same.get(p.name) ?? 0) + 1)
  for (const p of found) if (same.get(p.name)! > 1) { const rest = p.stays[0].spots[0].name.split(', ').slice(1).filter((x) => !/^(USA|United States.*)$/.test(x)); if (rest.length) p.name = `${p.name}, ${rest.at(-1)}` }
  return found.sort((a, b) => b.stays.length - a.stays.length || a.name.localeCompare(b.name))
}

export function countPlaces(f: Pick<Family, 'shown' | 'get'>, atlas: Atlas = NO_ATLAS): Places {
  const you = f.get('you'), everyone = [...new Set([...(you?.places.length ? [you] : []), ...f.shown])]
  // Keep each supplied label intact. A slug would put the place in browser history.
  const local = new Map<string, ReturnType<typeof areaFor>>()
  function exact(name: string) {
    if (!local.has(name)) local.set(name, { id: 'place-' + local.size, name, country: 'Places' })
    return local.get(name)!
  }
  const areas = new Map<string, Area>(), nowhere: Person[] = []
  for (const person of everyone) {
    if (!person.places.length) { nowhere.push(person); continue }
    const at = new Map(person.places.map((s) => [s, person.local ? exact(s.name) : areaFor(atlas, s)]))
    // "Ohio" says nothing new about somebody we can place in a town there, and a country says nothing new beside one of its districts.
    const real = person.places.filter((s) => !at.get(s)!.wide)
    const keep = (s: Spot) => { const a = at.get(s)!; return !a.wide || !real.some((r) => r.name.endsWith(`, ${s.name}`) || (at.get(r)!.country === a.country && s.name === a.country)) }
    const order = inOrder(person.places).filter(keep)
    for (const id of new Set(person.places.filter(keep).map((s) => at.get(s)!.id))) {
      const spots = person.places.filter((s) => keep(s) && at.get(s)!.id === id), rule = at.get(spots[0])!
      let area = areas.get(id)
      if (!area) areas.set(id, (area = { id, name: rule.name, country: rule.country, wide: !!rule.wide, pictured: !!rule.pictures?.length, first: atlas.first === id, stays: [], from: null, to: null, runs: [], parts: [] }))
      const last = order.findLastIndex((s) => at.get(s)!.id === id), then = last < 0 ? undefined : order[last + 1]
      const [from, to] = ends(numbersIn(spots))
      area.stays.push({ person, spots, from, to, next: then ? { area: at.get(then)!.id, year: then.year, kind: then.kind } : null })
    }
  }
  for (const a of areas.values()) {
    a.stays.sort(oldest)
    a.runs = runsOf(a.stays);
    [a.from, a.to] = ends(a.stays.flatMap((s) => numbersIn(s.spots)))
    a.parts = partsOf(atlas, a.id, a.stays)
  }
  const list = [...areas.values()].sort((a, b) => Number(a.wide) - Number(b.wide) || b.stays.length - a.stays.length || a.name.localeCompare(b.name))
  return { areas: list, byId: areas, placed: everyone.length - nowhere.length, nowhere }
}

/** Whoever we can't put on a map, since their records say a country and nothing closer. */
export const unplaced = (p: Places): Area[] => p.areas.filter((a) => a.wide || (a.name === a.country && !a.stays.some((s) => s.spots.some((q) => q.lat != null && q.close !== 'region'))))
/** The places that lead: the ones with a picture of their own, then the biggest of the rest, stopping before a tie that would take it past `most`. Biggest first. */
export function leaders(p: Places, most = 12): Area[] {
  const real = p.areas.filter((a) => !a.wide && a.stays.length > 1), all = [...real.filter((a) => a.pictured), ...real.filter((a) => !a.pictured)], next = all[most]
  return all.slice(0, most).filter((a) => !next || a.pictured !== next.pictured || a.stays.length > next.stays.length).sort((a, b) => b.stays.length - a.stays.length)
}
/** The order they're shown in: the one to read first, or the biggest, then the rest from the oldest. */
export function inTurn(p: Places): Area[] {
  const all = leaders(p), first = all.find((a) => a.first) ?? all[0], rest = all.filter((a) => a !== first)
  return first ? [first, ...rest.sort((a, b) => (a.from ?? 9999) - (b.from ?? 9999) || b.stays.length - a.stays.length)] : []
}
/** Whoever we know was here at some point in these years. Nobody is guessed into a year. */
export const during = (stays: Stay[], from: number, to: number) => stays.filter((s) => s.from !== null && s.from <= to && s.to! >= from)
