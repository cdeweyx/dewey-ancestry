// Who's next to whom, how you get from one person to another, and what order to read them in.
// Nothing here knows about a screen, so any drawing of the family can start from it.
import type { Family } from '../../data/family.ts'
import { byBirth, cap, kinWord, relationWord } from '../../data/family.ts'
import type { Person } from '../../data/types.ts'

/** One place on the line. Somebody you come from twice has a place for each, and `again` marks the later ones. */
export interface Slot {
  key: string
  person: Person
  back: number
  role: 'father' | 'mother' | null
  child: Slot | null
  /** the parents, in the order they're drawn. The father is on the left unless that would cross two lines */
  left: Slot | null
  right: Slot | null
  /** which grandparent they come through, 0 to 3. Null for you and your parents */
  branch: number | null
  again: boolean
  /** an `again` with a dot of its own, since a line across to the first one would cross others */
  own: boolean
}
/** A couple, or one parent alone, and the children they had together. */
export interface Union { parents: Person[]; kids: Person[] }
export type Via = 'child' | 'parent' | 'sibling' | 'partner'
/** One step of the way down to you. `via` is what the next person is to this one. */
export interface Step { from: Person; to: Person; via: Via }
export interface ReadingGroup { title: string; people: Person[] }

export interface Kin {
  family: Family
  you: Slot
  /** nearest first, and left to right within a generation */
  slots: Slot[]
  slot(id: string | null | undefined): Slot | undefined
  parents(p: Person): Person[]
  siblings(p: Person): Person[]
  partners(p: Person): Person[]
  /** their children, grouped by who the other parent is */
  unions(p: Person): Union[]
  /** the shortest way from somebody to you */
  path(id: string): Step[]
  /** the person on the line they hang from, and everybody between, closest to the line first */
  hangs(id: string): { slot: Slot; chain: Person[] } | null
  name(p: Person): string
  /** the oldest year up somebody's line that has a source behind every step, or null */
  backTo(s: Slot): number | null
  /** everybody once, close family first, then back a generation at a time */
  reading: ReadingGroup[]
}

export function buildKin(f: Family): Kin {
  const parents = (p: Person) => p.parents.flatMap((q) => f.get(q.id) ?? [])
  const partnersOf = new Map<string, Person[]>()
  const pair = (a: Person, b: Person) => { if (a === b) return; const l = partnersOf.get(a.id) ?? []; if (!l.includes(b)) partnersOf.set(a.id, [...l, b]) }
  const all = [...f.people, ...f.beside]
  for (const p of all) for (const id of p.spouses) { const s = f.get(id); if (s) { pair(p, s); pair(s, p) } }
  for (const p of all) { const [a, b] = parents(p); if (a && b) { pair(a, b); pair(b, a) } }
  const partners = (p: Person) => partnersOf.get(p.id) ?? []
  const siblings = (p: Person) => byBirth([...new Set(parents(p).flatMap((q) => f.children(q.id)))].filter((x) => x !== p))
  const unions = (p: Person): Union[] => {
    const out = new Map<string, Union>()
    for (const k of byBirth(f.children(p.id))) {
      const o = parents(k).find((x) => x !== p), u = out.get(o?.id ?? '')
      if (u) u.kids.push(k); else out.set(o?.id ?? '', { parents: o ? [p, o] : [p], kids: [k] })
    }
    return [...out.values()]
  }

  // ---- the line, one generation at a time
  const seen = new Map<string, Slot>(), slots: Slot[] = []
  const put = (person: Person, back: number, role: Slot['role'], child: Slot | null): Slot => {
    const again = seen.has(person.id)
    const s: Slot = { key: person.id + (again ? `~${child!.key}` : ''), person, back, role, child, left: null, right: null, branch: null, again, own: again }
    if (!again) seen.set(person.id, s)
    slots.push(s)
    return s
  }
  const root = f.get('you') ?? f.people[0]
  const you = put(root, 0, null, null)
  for (let level = [you]; level.length;) {
    const next: Slot[] = []
    for (const s of level) {
      if (onWay(s)) continue
      const link = { father: s.person.parents.find((q) => q.role === 'father'), mother: s.person.parents.find((q) => q.role === 'mother') }
      for (const q of s.person.parents) if (q !== link.father && q !== link.mother) { if (!link.father) link.father = q; else link.mother ??= q }
      const who = { father: f.get(link.father?.id), mother: f.get(link.mother?.id) }
      // A parent nobody can name isn't drawn at all: the line just goes to the other one.
      const made = (['father', 'mother'] as const).map((r) => (who[r] ? put(who[r], s.back + 1, r, s) : null))
      const swap = flips(s, made[0], made[1])
      s.left = made[swap ? 1 : 0]; s.right = made[swap ? 0 : 1]
      next.push(...[s.left, s.right].filter((x) => !!x))
    }
    level = next
  }
  /** A record can loop somebody back to their own grandchild. The line stops there. */
  function onWay(s: Slot) { for (let c = s.child; c; c = c.child) if (c.person === s.person) return true; return false }
  /** Whoever had children with somebody else goes on the outside, so those children's line doesn't cross this one. */
  function flips(c: Slot, a: Slot | null, b: Slot | null) {
    if (!a || !b || c.back > 3) return false
    const more = (x: Person, y: Person) => f.children(x.id).some((k) => !parents(k).includes(y))
    const outer = c === c.child?.left ? a : b, inner = outer === a ? b : a
    return more(inner.person, outer.person) && !more(outer.person, inner.person)
  }
  slots.sort((a, b) => a.back - b.back || order(a) - order(b))
  function order(s: Slot): number { let v = 0, w = 0.5; const up: Slot[] = []; for (let c: Slot | null = s; c?.child; c = c.child) up.unshift(c); for (const c of up) { if (c.child!.right === c) v += w; w /= 2 } return v }
  const grand = [you.left?.left, you.left?.right, you.right?.left, you.right?.right]
  grand.forEach((g, i) => { const paint = (s: Slot | null | undefined) => { if (!s) return; s.branch = i; paint(s.left); paint(s.right) }; paint(g) })

  // ---- from anybody down to you
  const hangs = (id: string) => {
    const p = f.get(id); if (!p) return null
    const from = new Map<Person, Person | null>([[p, null]])
    for (let level = [p]; level.length;) {
      const next: Person[] = []
      for (const a of level) {
        const slot = seen.get(a.id)
        if (slot) { const chain: Person[] = []; for (let x = from.get(a) ?? null; x; x = from.get(x) ?? null) chain.push(x); return { slot, chain } }
        for (const b of [...siblings(a), ...parents(a), ...partners(a), ...f.children(a.id)]) if (!from.has(b)) { from.set(b, a); next.push(b) }
      }
      level = next
    }
    return null
  }
  // Sixty people share a short name with somebody, so those go by the whole one. Whoever has none goes by the person they were with.
  const short = new Map<string, number>(); for (const p of all) if (p.name.known) short.set(p.name.short, (short.get(p.name.short) ?? 0) + 1)
  const name = (p: Person): string => {
    if (p === root) return own(p)
    if (p.name.known) return short.get(p.name.short)! > 1 ? p.name.full : p.name.short
    const s = seen.get(p.id), word = kinWord(f, p); if (!s || s.back < 3) return word
    const mate = partners(p).find((x) => x.name.known), kid = f.children(p.id).find((x) => x.name.known)
    return mate ? `${s.role === 'mother' ? 'Wife' : 'Husband'} of ${mate.name.short}` : kid ? `${s.role === 'mother' ? 'Mother' : 'Father'} of ${kid.name.short}` : word
  }
  const via = (a: Person, b: Person): Via => (parents(a).includes(b) ? 'parent' : parents(b).includes(a) ? 'child' : siblings(a).includes(b) ? 'sibling' : 'partner')
  const path = (id: string): Step[] => {
    const h = hangs(id); if (!h) return []
    const way = [...h.chain].reverse()
    for (let s: Slot | null = h.slot; s; s = s.child) way.push(s.person)
    return way.slice(1).map((to, i) => ({ from: way[i], to, via: via(way[i], to) }))
  }

  const backTo = (s: Slot): number | null => {
    const p = s.person; if (s.back > 0 && !p.living && p.proof?.level !== 'solid') return null
    const years = [p.born?.year, s.left && backTo(s.left), s.right && backTo(s.right)].filter((y): y is number => typeof y === 'number')
    return years.length ? Math.min(...years) : null
  }

  // ---- the order to read them in: you, your brothers and sisters, your parents, theirs, and so on back
  const read = new Set<Person>(), reading: ReadingGroup[] = []
  const say = (title: string, list: (Person | null | undefined)[]) => { const people = [...new Set(list)].filter((p): p is Person => !!p && !read.has(p)); for (const p of people) read.add(p); if (people.length) reading.push({ title, people }) }
  const homes = (l: Person[]) => l.flatMap((p) => [p, ...partners(p), ...f.children(p.id).flatMap((k) => [k, ...partners(k), ...f.children(k.id)])])
  say(own(root), [root]); say('Brothers and sisters', homes(siblings(root)))
  const last = slots.at(-1)!.back
  const words = (n: number) => { const w = relationWord(n, 'parent').replace(/^Your /, ''); return cap(w) + 's' }
  for (let n = 1; n <= last; n++) {
    const row = slots.filter((s) => s.back === n && !s.again)
    say(words(n), row.map((s) => s.person))
    say(`${words(n)}: their brothers and sisters`, row.flatMap((s) => [...partners(s.person), ...homes(siblings(s.person))]))
  }
  say('Also in the family', all)

  return { family: f, you, slots, slot: (id) => (id ? seen.get(id) : undefined), parents, siblings, partners, unions, path, hangs, name, backTo, reading }
}

/** "Your grandmother, 1939 to 2026" and nothing we'd have to guess. */
export const kinLine = (f: Family, p: Person) => (p.id === 'you' ? own(p) : kinWord(f, p))
/** The one whose family this is goes by a first name, since everybody in the family opens it. */
const own = (p: Person) => p.ownName?.split(' ')[0] ?? 'You'
