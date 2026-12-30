import type { Family } from './family.ts'
import { closeness, mainSpot, otherNames, sayPlace } from './family.ts'
import { relationOf } from './words.ts'
import type { Person } from './types.ts'

const FOLD: Record<string, string> = { ø: 'o', å: 'a', æ: 'ae', ð: 'd', þ: 'th', ß: 'ss', ł: 'l', đ: 'd', œ: 'oe', ς: 'σ' }
export const fold = (s: string) => s.toLowerCase().replace(/[øåæðþßłđœς]/g, (c) => FOLD[c]).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’.]/g, '')
/** Letters of any alphabet, with the marks some of them carry */
const words = (s: string) => fold(s).split(/[^\p{L}\p{M}\p{N}×]+/u).filter(Boolean)

/** `also` is the married name that matched, the name of somebody they enslaved, or another way their own name is written, in words. */
export interface Hit { person: Person; score: number; why: string; also: string; /** It matched a name the short form leaves out, so show the whole name. */ whole: boolean }
interface Entry { person: Person; name: string[]; /** The words that show in a list. A match anywhere else brings up the whole name. */ short: string[]; other: { words: string[]; say: string }[]; place: string[]; relation: string[]; years: string; near: number }
export type Index = Entry[]

export function buildIndex(f: Family): Index {
  const you = f.get('you')
  // Somebody nobody could name can't be found by name, so they aren't here.
  return (f.local ? f.shown : [...(you ? [you] : []), ...f.shown.filter((p) => p.name.known)]).map((p) => ({
    person: p,
    name: p.name.known ? words((p.local ? p.local.self : p.id === 'you') ? `${p.ownName ?? ''} ${p.name.full} me myself` : /* his middle name finds him, though no page shows it */ p.name.full + ' ' + p.name.short) : [],
    short: words((p.local ? p.local.self : p.id === 'you') ? `${p.ownName ?? p.name.full} me myself` : p.name.known ? p.name.short : ''),
    other: [...otherNames(f, p).map((o) => ({ words: words(o.last), say: o.say })), ...(p.enslaved ?? []).map((e) => ({ words: words(e.name), say: e.says })), ...(p.spelled ?? []).map((s) => ({ words: words(s), say: `also written ${s}` }))],
    place: words(p.places.map((s) => s.name).join(' ')),
    relation: words(relationOf(f, p)),
    near: closeness(f, p),
    years: [p.born?.text, p.died?.text].filter(Boolean).join(' '),
  }))
}

/** One wrong, missing, extra or swapped letter. Enough for "Jospehine", not so much that short names all match. */
export function near(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false
  if (a[0] !== b[0] && !(a[0] === b[1] && a[1] === b[0])) return false // people get the first letter right
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  if (i === a.length && i === b.length) return true
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
}

/** Longer names get two wrong letters. */
const close = (q: string, w: string) => near(q, w) || (q.length > 7 && w.length > 7 && off(q, w) < 3)
/** How many letters apart two words are. */
export function off(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next }
  return row[b.length]
}
/** The things a view has whose name starts the way it's typed, like a place. One word is enough to start with, but every word typed has to fit. */
export function offered<T extends { name: string; as?: string }>(rows: T[] | null, query: string, most = 2): T[] {
  const typed = words(query); if (!rows || typed.join('').length < 2) return []
  const at = (r: T) => { const w = words(r.as ?? r.name); return typed.every((q) => w.some((x) => x.startsWith(q))) ? (w[0].startsWith(typed[0]) ? 0 : 1) : 2 }
  return rows.map((r) => ({ r, n: at(r) })).filter((x) => x.n < 2).sort((a, b) => a.n - b.n).slice(0, most).map((x) => x.r)
}
/** Nobody matched. The name in the family that's nearest to what was typed, when one is near enough to be what they meant. */
export function nearest(index: Index, query: string): string | null {
  const typed = words(query).filter((q) => q.length > 3)
  let best: { off: number; near: number; say: string } | null = null
  for (const q of typed) for (const e of index) for (const say of e.person.name.known ? e.person.name.full.split(/[^\p{L}'’]+/u) : []) {
    const w = fold(say); if (w.length < 4) continue
    const d = off(q, w)
    if (d <= (q.length > 6 ? 3 : 2) && (!best || d < best.off || (d === best.off && e.near < best.near))) best = { off: d, near: e.near, say }
  }
  return best && best.say
}

/** What people call each other at home. These only ever mean a relation, never part of a name. */
const HOME: Record<string, string> = { mom: 'mother', mum: 'mother', mommy: 'mother', mama: 'mother', mother: 'mother', dad: 'father', daddy: 'father', papa: 'father', father: 'father', grandma: 'grandmother', grandmom: 'grandmother', granny: 'grandmother', gran: 'grandmother', nana: 'grandmother', grandmother: 'grandmother', grandpa: 'grandfather', granddad: 'grandfather', grandad: 'grandfather', gramps: 'grandfather', grandfather: 'grandfather' }

function word(q: string, e: Entry): [number, string] {
  if (e.person.local?.self && (q === 'me' || q === 'myself')) return [11, 'name']
  if (HOME[q] && !e.name.includes(q)) return e.relation.includes(HOME[q]) ? [8, 'relation'] : [0, '']
  if (e.short.includes(q)) return [10, 'name']
  if (e.name.includes(q)) return [10, 'middle']
  if (e.name.some((w) => w.startsWith(q))) return e.short.some((w) => w.startsWith(q)) ? [10, 'name'] : [10, 'middle'] // the start of a name counts as much as all of it, so the order stays closest first
  const other = e.other.find((o) => o.words.includes(q)) ?? (q.length > 1 ? e.other.find((o) => o.words.some((w) => w.startsWith(q))) : undefined)
  if (other) return [6.5, `also ${other.say}`]
  if ((q.length > 3 || /^\d(st|nd|rd|th)$/.test(q)) && e.relation.includes(q)) return [6, 'relation']
  if (/^\d{3,4}$/.test(q) && e.years.includes(q)) return [6, 'year']
  if (q.length > 3 && e.name.some((w) => close(q, w) || near(q, w.slice(0, q.length)))) return [4, 'name']
  if (e.place.some((w) => w.startsWith(q)) && q.length > 2) return [3, 'place']
  if (e.relation.some((w) => w.startsWith(q)) && q.length > 3) return [2, 'relation']
  return [0, '']
}

/** Every word has to match something. Closest relatives first when two people match equally well. */
export function search(index: Index, query: string, limit = 40): Hit[] {
  const qs = words(query)
  if (!qs.length) return []
  const hits: (Hit & { near: number })[] = []
  for (const e of index) {
    let score = 0
    let why = 'name', also = '', whole = false
    for (const q of qs) {
      const [s, w] = word(q, e)
      if (!s) { score = 0; break }
      score += s
      if (w === 'middle') whole = true
      else if (w.startsWith('also ')) also = w.slice(5)
      else if (w === 'place') why = sayPlace(e.person.places.find((x) => words(x.name).some((t) => t.startsWith(q))) ?? mainSpot(e.person)) ?? ''
      else if (w === 'relation' && why === 'name') why = ''
    }
    if (score) hits.push({ person: e.person, score: score / qs.length, why: why === 'name' ? '' : why, also, whole, near: e.near })
  }
  return hits.sort((a, b) => b.score - a.score || a.near - b.near || (b.person.born?.year ?? 0) - (a.person.born?.year ?? 0)).slice(0, limit)
}

/** Cuts a name where the typed words start, so the list can show what matched. Every other piece is a match. */
export function matched(name: string, query: string): string[] {
  const qs = words(query), out: string[] = []
  for (const w of name.split(/([\s\-“”"()]+)/)) {
    const q = qs.filter((x) => fold(w).startsWith(x)).sort((a, b) => b.length - a.length)[0]
    // Folding can change how long a word is (æ is two letters), so count letters until they cover what was typed.
    let n = 0
    if (q) while (n < w.length && fold(w.slice(0, n)).length < q.length) n++
    const [no, yes] = q ? ['', w.slice(0, n)] : [w, '']
    if (out.length % 2) out[out.length - 1] += no; else out.push(no)
    if (yes) { out.push(yes); if (n < w.length) out.push(w.slice(n)) }
  }
  return out
}
