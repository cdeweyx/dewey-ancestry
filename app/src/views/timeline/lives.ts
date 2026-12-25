// Whose lives overlapped, worked out from the family file. Nothing here draws anything, so the computer, the phone and the tests share it.
import type { Family } from '../../data/family.ts'
import { byBirth, firstName, manOrWoman, saysMarried, siblings } from '../../data/family.ts'
import type { Label, Person, When } from '../../data/types.ts'
import type { Lived } from './moments.ts'
import { cap, kin as kinTo, kinWord, lower, middleName, nameFor, relationWord } from '../../data/words.ts'

/** How a line ends: at a year, in three dots because the file has no plain year, or at today. The dots show in somebody's own row. In the crowd every line is solid. */
export type End = 'known' | 'dots' | 'today'
export interface Life {
  p: Person
  /** The solid part runs only between years somebody was surely living */
  from: number; to: number
  start: End; end: End
  /** Nothing of their own says when they lived. They sit near their family, drawn only in dots. */
  guess: boolean
}

/** Three dots after a death this recent would run past today, so the line ends at the year the family gave. */
export const RECENT = 5

/** A year the file is unsure of: "about 1650", "before 1720". A plain year or date is drawn as it is even when only the family tree gives it, since that's most of them. How sure we are
 *  of it is said in words when somebody is picked. */
export const unsure = (w: When | null) => !w || w.about || w.label === "We don't know" || (/[a-z]/i.test(w.text) && !dated(w))
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/** "March 4, 1850" or "March 1850": the month, and the day or 0. Any other words in a date mean somebody isn't sure of it. */
function dated(w: When): [month: number, day: number] | null {
  const m = /^([A-Z][a-z]+) (?:(\d{1,2}), )?(\d{4})$/.exec(w.text.trim()), month = m ? MONTHS.indexOf(m[1]) + 1 : 0, day = Number(m?.[2] ?? 0)
  return m && month && day <= new Date(Date.UTC(2000, month, 0)).getUTCDate() && Number(m[3]) === w.year ? [month, day] : null
}
/** A date known to the day, as a number that sorts: 18500304. Before 1752 many records began the year on March 25, so an earlier day in the year could belong to either of two. */
function onDay(w: When | null): number | null {
  const at = w && !unsure(w) ? dated(w) : null
  return !w || !at?.[1] || (w.year < 1752 && at[0] * 100 + at[1] < 325) ? null : w.year * 1e4 + at[0] * 100 + at[1]
}
const says = (w: When | null, word: string) => !!w && new RegExp(`\\b${word}\\b`, 'i').test(w.text)

/** Years this person was surely living, apart from their own birth and death: a home, a journey, a baptism, a child's birth. */
function seenAlive(f: Family, p: Person): number[] {
  const out: number[] = []
  for (const s of p.places) if (!s.about && s.year !== null && (s.kind === 'home' || s.kind === 'journey' || s.kind === 'baptized')) { out.push(s.year); if (s.until) out.push(s.until) }
  // A father can have died in the months before, so a child's birth counts for them from the year before.
  for (const k of f.children(p.id)) if (k.born && !unsure(k.born)) out.push(k.born.year - (k.parents.find((q) => q.id === p.id)?.role === 'mother' ? 0 : 1))
  return out
}

/** A living person's line is always solid and says nothing about doubt. With no birth year in the file it's a mark at today, the one year we're sure of. */
function lifeOf(f: Family, p: Person, now: number): Life | null {
  const b = p.born, d = p.living ? null : p.died
  const bornSure = !unsure(b), diedSure = !unsure(d)
  let seen = seenAlive(f, p)
  if (bornSure) seen = seen.filter((y) => y >= b!.year)
  if (diedSure) seen = seen.filter((y) => y <= d!.year)
  if (says(d, 'before')) seen = seen.filter((y) => y <= d!.year)
  if (says(b, 'after')) seen = seen.filter((y) => y >= b!.year)
  seen = seen.filter((y) => y <= now)
  if (!b && !d && !seen.length && !p.living) return null
  const last = p.living ? now : d && !says(d, 'before') ? d.year : null
  const from = bornSure ? b!.year : says(b, 'after') && seen.length ? Math.min(...seen) : Math.min(...(b ? [b.year] : []), ...seen, ...(b || seen.length ? [] : [d ? d.year : now]))
  const to = p.living ? now : diedSure ? d!.year : Math.max(from, last ?? from, ...seen)
  return { p, from: Math.min(from, to), to, start: bornSure || p.living ? 'known' : 'dots', end: p.living ? 'today' : diedSure || (d && !says(d, 'before') && now - to < RECENT) ? 'known' : 'dots', guess: false }
}

/** Everybody in the family, oldest first. Whoever nothing can place in time comes back in `lost`, so nobody goes missing quietly. */
export function allLives(f: Family, now = new Date().getFullYear()): { lives: Life[]; lost: Person[] } {
  const all = [...f.people, ...f.beside], at = new Map<string, Life>()
  for (const p of all) { const l = lifeOf(f, p, now); if (l) at.set(p.id, l) }
  // Somebody with no year of their own sits a generation from a child or a parent, or beside a husband, wife, brother or sister.
  let left = all.filter((p) => !at.has(p.id))
  while (left.length) {
    const found: Life[] = []
    for (const p of left) {
      const near = (ps: (Person | undefined)[]) => ps.flatMap((x) => (x && at.has(x.id) ? [at.get(x.id)!.from] : []))
      const kids = near(f.children(p.id)), beside = near([...p.spouses.map((id) => f.get(id)), ...siblings(f, p)]), over = near(p.parents.map((q) => f.get(q.id)))
      const y = kids.length ? Math.min(...kids) - 28 : beside.length ? beside[0] : over.length ? Math.max(...over) + 28 : null
      if (y !== null) found.push({ p, from: Math.min(y, now), to: Math.min(y, now), start: 'dots', end: 'dots', guess: true })
    }
    if (!found.length) break
    for (const l of found) at.set(l.p.id, l)
    left = left.filter((p) => !at.has(p.id))
  }
  const place = new Map(all.map((p, i) => [p.id, i]))
  return { lives: [...at.values()].sort((a, b) => a.from - b.from || b.to - a.to || place.get(a.p.id)! - place.get(b.p.id)!), lost: left }
}

/** Years two lives surely shared, by the years alone. Never less than none. */
export const shared = (a: Life, b: Life) => (a.guess || b.guess ? 0 : Math.max(0, Math.min(a.to, b.to) - Math.max(a.from, b.from)))
export const together = (a: Life, b: Life) => a.p.id !== b.p.id && shared(a, b) > 0

// ---- The scale of years

export interface Scale { first: number; last: number; width: number; perYear: number; x(year: number): number; year(x: number): number }
/** One fixed scale for the whole family. A year is always in the same place, whoever is picked. */
export function scaleFor(lives: Life[], width: number, now = new Date().getFullYear(), pad: [number, number] = [0, 0]): Scale {
  const first = Math.floor((Math.min(now - 100, ...lives.map((l) => l.from)) - 1) / 10) * 10, last = now
  const perYear = Math.max(0.01, (width - pad[0] - pad[1]) / (last - first))
  return { first, last, width, perYear, x: (y) => pad[0] + (y - first) * perYear, year: (x) => first + (x - pad[0]) / perYear }
}
/** Every hundred years inside the scale. */
export const centuries = (s: Pick<Scale, 'first' | 'last'>) => { const out: number[] = []; for (let y = Math.ceil(s.first / 100) * 100; y <= s.last; y += 100) out.push(y); return out }

// ---- Packing

export interface Look { /** how far three dots reach past the end of a line */ dots: number; /** clear space between two lines in a row */ gap: number; /** the shortest line anybody gets */ least: number }
export interface Bar { life: Life; row: number; /** the solid part, in pixels */ x0: number; x1: number; /** with its dots */ a: number; z: number }

export function barOf(l: Life, s: Scale, k: Look): Omit<Bar, 'row'> {
  if (l.guess) { const x = s.x(l.from); return { life: l, x0: x, x1: x, a: x, z: x + k.dots } }
  const x1 = Math.max(s.x(l.to), s.x(l.from) + k.least), x0 = l.end === 'today' ? Math.min(s.x(l.from), s.x(l.to) - k.least) : s.x(l.from), end = l.end === 'today' ? s.x(l.to) : x1
  return { life: l, x0, x1: end, a: x0 - (l.start === 'dots' ? k.dots : 0), z: end + (l.end === 'dots' ? k.dots : 0) }
}
/** Each life takes the first row with room for it, so the rows are as few as they can be. */
export function pack(lives: Life[], s: Scale, k: Look): { bars: Bar[]; rows: number } {
  const ends: number[] = []
  const bars = lives.map((l) => barOf(l, s, k)).sort((m, n) => m.a - n.a || n.z - m.z).map((b) => {
    let row = ends.findIndex((e) => e + k.gap <= b.a)
    if (row < 0) row = ends.length
    ends[row] = b.z
    return { ...b, row }
  })
  return { bars, rows: ends.length }
}

// ---- One person's close family

export interface Kin { life: Life; /** "Mother", "Brother", what they are to the picked person */ word: string; near: number; /** it's a row for whoever was alive at the same time, so it says who they are to Conor instead of the word */ only?: boolean }
const either = (f: Family, p: Person, man: string, woman: string, other: string) => ({ man, woman, none: other })[manOrWoman(f, p) ?? 'none']
/** "Grandmother", "Great-grandson": the shared word for a parent so many steps back, or the same for a child. */
const great = (n: number, base: string) => (n < 2 ? base : `${n === 2 ? 'Grand' : 'Great-grand'}${base.toLowerCase()}`)

/** Parents, brothers, sisters, whoever they married and children, always. Then up to three generations each way, only if their lives overlapped. Closest first. */
export function closeFamily(f: Family, at: Map<string, Life>, id: string): Kin[] {
  const me = f.get(id), mine = at.get(id)
  if (!me || !mine) return []
  const out = new Map<string, Kin>()
  const add = (p: Person | undefined, word: string, near: number) => { const life = p && at.get(p.id); if (life && p.id !== id && !out.has(p.id)) out.set(p.id, { life, word, near }) }
  const role = (p: Person | undefined, r: string) => (r === 'father' || r === 'mother' ? r : p ? (either(f, p, 'father', 'mother', 'parent') as 'father' | 'mother' | 'parent') : 'parent')
  for (const q of me.parents) add(f.get(q.id), cap(relationWord(1, role(f.get(q.id), q.role))), 1)
  for (const s of me.spouses) { const p = f.get(s); if (p) add(p, saysMarried(f, me, p) || saysMarried(f, p, me) || /^Married/.test(p.relation) || /^Married/.test(me.relation) ? either(f, p, 'Husband', 'Wife', 'Married') : either(f, p, 'Children’s father', 'Children’s mother', 'Children’s other parent'), 1.1) }
  for (const k of byBirth(f.children(id))) add(k, either(f, k, 'Son', 'Daughter', 'Child'), 1.2)
  for (const s of siblings(f, me)) add(s, either(f, s, 'Brother', 'Sister', 'Brother or sister'), 1.3)
  let up = me.parents.flatMap((q) => f.get(q.id) ?? []), down = f.children(id)
  for (let n = 2; n <= 3; n++) {
    const over = up.flatMap((p) => p.parents.map((q) => ({ p: f.get(q.id), r: role(f.get(q.id), q.role) }))), under = down.flatMap((p) => f.children(p.id))
    for (const { p, r } of over) if (p && at.has(p.id) && together(mine, at.get(p.id)!)) add(p, cap(relationWord(n, r)), n)
    for (const p of byBirth(under)) if (at.has(p.id) && together(mine, at.get(p.id)!)) add(p, great(n, either(f, p, 'Son', 'Daughter', 'Child')), n + 0.1)
    up = over.flatMap(({ p }) => p ?? []); down = under
  }
  return [...out.values()].sort((a, b) => a.near - b.near)
}

/** A family from the first born to the last. Whoever has no dates comes after the ones they belong with who do, like the brothers and sisters. */
export function inOrder(rows: Kin[]): Kin[] {
  const out = rows.filter((r) => !r.life.guess).sort((a, b) => a.life.from - b.life.from || a.near - b.near)
  for (const r of rows.filter((x) => x.life.guess)) {
    const kind = out.findLastIndex((o) => o.near === r.near), later = out.findIndex((o) => o.life.from > r.life.from)
    out.splice(kind >= 0 ? kind + 1 : later >= 0 ? later : out.length, 0, r)
  }
  return out
}

const years = (n: number) => `${n} ${n === 1 ? 'year' : 'years'}`, roughly = (n: number) => (n === 1 ? 'about a year' : `about ${years(n)}`)
/** Whole years from one date to a later one, when both are known to the day. Null for anybody living, whose years are all that's ever counted, so nobody can work out a birthday from an age. */
function counted(from: When | null, to: When | null, ...who: Person[]): number | null {
  const a = onDay(from), b = onDay(to)
  return a === null || b === null || b < a || who.some((p) => p.living) ? null : Math.floor((b - a) / 1e4)
}
/** How far apart they were, in a few words: "29 when Ann was born", "4 years older", "Died 3 years before Ann was born". With only the years to go by, an age can be one less than it
 *  looks, so it says "about 30". Nothing at all when a date is missing. */
export function apart(f: Family, k: Kin, me: Person, first: string): string {
  const p = k.life.p, vague = (w: When | null, who: Person) => (who.living ? !!w?.about : unsure(w))
  const plain = (w: When | null) => w && !says(w, 'before') && !says(w, 'after') ? w : null
  const mine = plain(me.born), theirs = plain(p.born), gone = p.living ? null : plain(p.died)
  if (!mine) return ''
  const Cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1), age = (from: When, to: When) => counted(from, to, p, me) ?? `about ${to.year - from.year}`
  if (k.near !== 1.1 && (f.children(p.id).includes(me) || /father|mother|parent/i.test(k.word))) {
    const n = counted(gone, mine, p, me), d = gone ? mine.year - gone.year : 0
    if (n !== null ? onDay(gone) !== onDay(mine) : d > 0) return `Died ${n === 0 ? 'less than a year' : n !== null ? years(n) : d === 1 && !vague(gone, p) && !vague(mine, me) ? 'the year' : roughly(d)} before ${first} was born`
    return theirs && mine.year > theirs.year ? Cap(`${age(theirs, mine)} when ${first} was born`) : ''
  }
  if (!theirs) return ''
  if (/(child|son|daughter)$/i.test(k.word)) return theirs.year > mine.year ? `Born when ${first} was ${age(mine, theirs)}` : ''
  const d = theirs.year - mine.year, n = d < 0 ? counted(theirs, mine, p, me) : counted(mine, theirs, p, me)
  if (d === 0) return vague(theirs, p) || vague(mine, me) ? 'About the same age' : 'Born the same year'
  return Cap(`${n === 0 ? 'less than a year' : n !== null ? years(n) : roughly(Math.abs(d))} ${d < 0 ? 'older' : 'younger'}`)
}
/** How long two lives in a chain overlapped, from the younger one's birth to the first death: "12 years" when both days are known, or "about 12 years". */
export function overlap(older: Lived, younger: Lived): string {
  const first = older.to < younger.to ? older : younger, born = younger.p.born, died = first.p.died
  const n = older.to !== younger.to && born?.year === younger.from && died?.year === first.to ? counted(born, died, older.p, younger.p) : null
  return n === 0 ? 'less than a year' : n !== null ? years(n) : roughly(older.shared)
}

/** The small words after a name in a row, the fullest first: who they are, then how far apart they were from the picked person. People who are there for being alive at the same time all say who they are to Conor, so one list never means two people by "great-grandfather". `bare` leaves out the "Conor's". */
/** How sure we are never follows a comma: it stands a little apart, as on a person's page. */
export const apartFrom = (words: string, label: string) => [words, label].filter(Boolean).join('\u2002')
export function rowWords(f: Family, k: Kin, me: Person, first: string, years: string, bare = false): string[] {
  const p = k.life.p, who = !k.only ? k.word : p.id === 'you' ? '' : bare ? kinWord(f, p) : kinTo(f, p), rest = (k.word && apart(f, k, me, first)) || years
  const full = !who || !rest ? who || rest : rest.startsWith('Probably') ? apartFrom(who, rest) : `${who}, ${lower(rest)}`
  return [full, k.only ? rest : who || rest]
}

/** What a line or a row calls somebody. Conor is just "Conor", as in the Tree. */
export const called = (f: Family, p: Person) => (p.id === 'you' && middleName(f)) || nameFor(f, p)
/** The same name without its middle, for when there's no room: "Ann Bishop Merrow" is "Ann Merrow". Words for somebody nobody could name stay whole. */
export function shorter(f: Family, p: Person): string {
  const name = called(f, p), last = p.name.last && name.endsWith(` ${p.name.last}`) ? p.name.last : name.split(' ').at(-1)!, first = name.split(' ')[0]
  return p.name.known && name.length > first.length + last.length + 1 ? `${first} ${last}` : name
}
/** About how wide a letter is, at the size of a name in a row, the picked name and the small words. */
const WIDE = { name: 10.5, picked: 13.5, small: 7.1 }
/** The words for a row and the side of the line they go on. With too little room the middle name goes first, and then the less important half of the small words, and last the rest of them. `whole` is all of it, for a screen reader, and `full` says nothing small was left out. Words before a line start no farther left than `floor`. */
export function beside(f: Family, k: Kin, me: Person, years: string, b: Pick<Bar, 'a' | 'z'>, w: number, gap: number, want: 'before' | 'after', size = 1, bare = false, floor = 0) {
  const long = (name: string, small: string) => (name.length * (k.word ? WIDE.name : WIDE.picked) + small.length * WIDE.small + 9) * size + gap
  const say = (b: boolean) => rowWords(f, k, me, firstName(me) || called(f, me), years, b), words = say(bare), ways = [...words, ''].flatMap((small) => [called(f, k.life.p), shorter(f, k.life.p)].map((name) => ({ name, small, long: long(name, small) })))
  const way = ways.find((x) => b.a - floor >= x.long || (besideOf(b, w, x.long, want) === 'after' && w - b.z >= x.long)) ?? ways.at(-1)!
  return { ...way, full: way.small === words[0], whole: [called(f, k.life.p), say(false)[0]].filter(Boolean).join(', ').replace(/\u2002+/g, ', '), side: besideOf(b, w, way.long, want), fits: b.a >= way.long || w - b.z >= way.long }
}

// ---- Lives that reach back, one overlapping the next

export interface Link { life: Life; /** years shared with the one before */ shared: number; /** the weakest parent link between You and them */ label: Label }
const WORSE: Label[] = ['On record', 'Probably', 'In the family tree', 'Family story', "We don't know"]
/** The weakest word on any parent link from You up to somebody. A living person’s own parents need no record. Any other link nobody labeled counts as only being in the tree. */
export function lineLabel(f: Family, id: string): Label {
  const line = f.line(id).map((s) => s.person)
  return line.slice(1).reduce<Label>((worst, p, i) => {
    const child = line[i], label = child.parents.find((q) => q.id === p.id)?.label ?? (child.living ? 'On record' : 'In the family tree')
    return WORSE.indexOf(label) > WORSE.indexOf(worst) ? label : worst
  }, 'On record')
}
/** From You to the earliest-born person on the line who was alive with you for at least `least` years, then the same again from them, until nobody is left.
 *  Only somebody whose birth year is known, and as sure as `allow`, counts. Their death can be unsure, since only the years they were surely living are counted. The links have to be as good as `allow`. Works at any length. */
export function chain(f: Family, at: Map<string, Life>, allow: Label = 'Probably', least = 5, from = 'you'): Link[] {
  const me = at.get(from)
  if (!me) return []
  const sure = (l: Life) => l.start === 'known' && !l.guess && WORSE.indexOf(l.p.born?.label ?? 'On record') <= WORSE.indexOf(allow)
  const pool = f.people.flatMap((p) => { const l = at.get(p.id); return l && p.id !== from && sure(l) && f.line(p.id).length > 1 ? [{ l, label: lineLabel(f, p.id) }] : [] }).filter((x) => WORSE.indexOf(x.label) <= WORSE.indexOf(allow))
  const out: Link[] = [{ life: me, shared: 0, label: 'On record' }]
  for (;;) {
    const now = out[out.length - 1].life
    const next = pool.filter(({ l }) => l.from < now.from && shared(now, l) >= least).sort((a, b) => a.l.from - b.l.from || WORSE.indexOf(a.label) - WORSE.indexOf(b.label) || shared(now, b.l) - shared(now, a.l))[0]
    if (!next) return out
    out.push({ life: next.l, shared: shared(now, next.l), label: next.label })
  }
}

/** A line shared this briefly could be a slip in one date, so it isn't worth a name. */
const ENOUGH = 5
/** The two sides of a birth, for people who are only alive at the same time: "80 when Ann was born" and "Born when Ann was 84". */
const ELDER = 'parent', YOUNGER = 'child'
/** People on the family line who were alive with somebody, the ones worth naming first: whoever was born first, whoever was born last, then whoever is furthest in years from those already there. */
export function company(lives: Life[], me: Life, most = Infinity): Kin[] {
  const left = lives.filter((l) => l !== me && l.p.back !== null && l.p.name.known && !l.guess && shared(me, l) >= ENOUGH).sort((a, b) => a.from - b.from || b.to - a.to), out: Life[] = []
  const take = (i: number) => out.push(...left.splice(i, 1))
  if (left.length) take(0)
  if (left.length) take(left.length - 1)
  while (left.length && out.length < most) { const far = left.map((l) => Math.min(...out.map((o) => Math.abs(o.from - l.from)))); take(far.indexOf(Math.max(...far))) }
  return out.slice(0, most).map((life) => ({ life, word: life.from < me.from ? ELDER : YOUNGER, near: 2, only: true }))
}

/** Who Lives opens on when nobody has been picked: of the grandparents and older whose life touched yours, the one alive with somebody born the longest ago. */
export function opensOn(lives: Life[]): Life | null {
  const you = lives.find((l) => l.p.id === 'you'), old = lives.filter((l) => l.p.back !== null && l.p.back > 1 && l.p.name.known && !l.guess)
  const reach = (l: Life) => Math.min(l.from, ...lives.filter((o) => o.p.back !== null && !o.guess && shared(l, o) >= ENOUGH).map((o) => o.from))
  const good = [old.filter((l) => you && l.start === 'known' && l.end !== 'dots' && shared(you, l) >= ENOUGH), old, lives].find((x) => x.length)
  return good ? good.map((l) => [l, reach(l)] as const).sort((a, b) => a[1] - b[1] || a[0].from - b[0].from)[0][0] : null
}

/** Which side of their line somebody's name goes on: the wanted side if it has the room, then the other, then whichever has more. */
export function besideOf(b: Pick<Bar, 'a' | 'z'>, w: number, long: number, want: 'before' | 'after'): 'before' | 'after' {
  const before = b.a - long, after = w - b.z - long, other = want === 'before' ? 'after' : 'before'
  if ((want === 'before' ? before : after) >= 0) return want
  if ((want === 'before' ? after : before) >= 0) return other
  return before >= after ? 'before' : 'after'
}
