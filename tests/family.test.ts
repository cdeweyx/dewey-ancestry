import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { around, buildFamily, childOf, closeness, lifespan, mainSpot, nearestOnMap, otherNames, relationWord, sayPlace } from '../app/src/data/family.ts'
import { lifeInOrder, shortLife } from '../app/src/data/life.ts'
import { buildIndex, fold, matched, near, nearest, off, search } from '../app/src/data/search.ts'
import type { Person, Site } from '../app/src/data/types.ts'
// @ts-expect-error a plain script
import { cleanPerson } from '../tools/site/pack.mjs'

const raw = JSON.parse(readFileSync(new URL('../samples/family.json', import.meta.url), 'utf8'))
const fit = (p: unknown): Person => ({ ...cleanPerson(p), pictures: [] })
const site = { format: 1, title: 'The Merrows', madeUp: true, hosted: false, made: '', people: raw.people.map(fit), relatives: raw.relatives.map(fit), landings: {}, show: [], parts: { flight: null, landing: null } } as Site
const f = buildFamily(site)

test('everybody on the line leads back to You, one parent at a time', () => {
  for (const p of f.people) {
    const steps = f.line(p.id)
    assert.equal(steps[0].person.id, 'you')
    assert.equal(steps.at(-1)!.person.id, p.id)
    for (let i = 1; i < steps.length; i++) assert.ok(steps[i - 1].person.parents.some((q) => q.id === steps[i].person.id))
  }
})
test('a relation is said the way the family says it', () => {
  assert.equal(relationWord(0, null), 'You')
  assert.equal(relationWord(2, 'mother'), 'Your grandmother')
  assert.equal(relationWord(3, 'father'), 'Your great-grandfather')
  assert.equal(relationWord(5, 'mother'), 'Your 3rd great-grandmother')
  assert.equal(relationWord(14, 'father'), 'Your 12th great-grandfather')
  assert.equal(relationWord(2, 'parent'), 'Your grandparent')
})
test('a relative who isn’t on the line has a page and no line', () => {
  const aunt = f.get('p9001')!
  assert.equal(f.relation(aunt), 'Your aunt')
  assert.equal(f.line(aunt.id).length, 0)
  assert.ok(f.children('p1').includes(aunt))
})
test('dates never fill in what we don’t know', () => {
  const p = (born: any, died: any) => lifespan({ living: false, born, died } as Person)
  const w = (text: string) => ({ year: 1, about: false, text })
  assert.equal(p(w('1891'), w('1972')), '1891 to 1972')
  assert.equal(p(w('about 1650'), null), 'Born about 1650')
  assert.equal(p(null, w('1702')), 'Died 1702')
  assert.equal(p(null, null), 'Dates not known')
})
test('a life goes in order, and nothing without a year is given one', () => {
  const life = lifeInOrder(f.get('p1')!)
  const years = life.dated.map((m) => m.year!)
  assert.deepEqual(years, [...years].sort((a, b) => a - b))
  assert.equal(life.undated.length, 2)
  assert.ok(life.undated.every((m) => m.when === ''))
  assert.equal(new Set(life.dated.map((m) => m.when + m.text)).size, life.dated.length)
})
test('a checked line replaces the tree’s version of the same thing', () => {
  const p = { ...f.get('p1')!, lines: [{ text: 'Born in Massillon.', label: 'Probably', year: 1919, source: 'x' }] } as Person
  assert.equal(lifeInOrder(p).dated.filter((m) => /^Born/.test(m.text)).length, 1)
})
test('the same home in two records is one stay', () => {
  const home = (year: number) => ({ kind: 'home', year, until: null, about: false, name: 'Akron, Ohio', lat: null, lon: null, close: null })
  const p = { ...f.get('p1')!, born: null, died: null, lines: [], places: [home(1930), home(1940), home(1950)] } as Person
  assert.deepEqual(lifeInOrder(p).dated.map((m) => m.when), ['1930 to 1950'])
})
test('everybody with a name can be found by it', () => {
  const index = buildIndex(f)
  for (const p of f.shown.filter((x) => x.name.known)) assert.ok(search(index, p.name.full, 9999).some((h) => h.person.id === p.id), p.name.full)
})
test('search forgives accents, one slip, order and case', () => {
  const index = buildIndex(f)
  const first = (q: string) => search(index, q)[0]?.person.name.full
  assert.equal(first('walter merrow'), 'Walter Merrow')
  assert.equal(first('merrow walter'), 'Walter Merrow')
  assert.equal(first('Jospehine Hale'), 'Josephine Hale')
  assert.equal(fold('Ågot Øvre Dæl'), 'agot ovre dael')
  assert.ok(search(index, 'zoe').length)
  assert.ok(search(index, 'nafplio, greece').length)
  assert.deepEqual(search(index, 'zzzzzz'), [])
  assert.deepEqual(search(index, '   '), [])
  assert.ok(near('clara', 'calra') && !near('clara', 'carol'))
})
test('people are found by a married name, by what the family calls them, and You by your own name', () => {
  const index = buildIndex(f)
  const she = f.shown.find((p) => p.name.known && otherNames(f, p).length)!
  const o = otherNames(f, she)[0]
  const hit = search(index, `${she.name.first} ${o.last}`).find((h) => h.person.id === she.id)
  assert.equal(hit?.also, o.say)
  assert.ok(search(index, 'grandma').length && search(index, 'grandma').every((h) => /grandmother/i.test(f.relation(h.person))))
  assert.ok(search(index, 'dad').every((h) => /father/i.test(f.relation(h.person))))
  const named = buildIndex({ ...f, get: (id) => (id === 'you' ? { ...f.get('you')!, ownName: 'Robin Merrow' } : f.get(id)) })
  assert.equal(search(named, 'robin')[0].person.id, 'you')
})
test('a home never reads as a birthplace', () => {
  for (const p of f.shown) { const s = mainSpot(p), say = sayPlace(s); if (s?.kind === 'home') assert.match(say!, /^Lived (in|near) /); if (s?.kind === 'born') assert.match(say!, /^Born /) }
})
test('somebody off the map is shown with a relative who is on it', () => {
  for (const p of f.beside) assert.ok(f.people.includes(nearestOnMap(f, p)!), p.id)
})

test('close family comes first, whoever they are', () => {
  const make = (relation: string, spouses: string[] = []) => ({ ...f.beside[0], id: `x-${relation}`, back: null, relation, spouses, parents: [] as Person['parents'] }) as Person
  const order = ['Sister', 'Aunt, Sam’s sister', 'First cousin', 'Second cousin', '2nd great-aunt', 'A sister of Orrin Voss'].map((r) => closeness(f, make(r)))
  assert.deepEqual([...order].sort((a, b) => a - b), order)
  assert.ok(order[0] > 1 && order[0] < 2 && order[1] > 2 && order[1] < 3)
  const p = f.people.find((x) => x.back === 2)!
  const married = closeness(f, make(`Married to ${p.name.short}`, [p.id]))
  assert.ok(married > 2 && married < 2.1)
  // Who their parents were counts for more than the words.
  const from = (id: string, relation: string) => closeness(f, { ...make(relation), parents: [{ role: 'father', id }] })
  const great = f.people.find((x) => x.back === 5)!
  assert.ok(from('living-1', 'Sister') < from(p.id, 'Aunt') && from(p.id, 'Aunt') < from(great.id, 'A sister of Orrin Voss'))
})

test('what you typed is marked, accents and all', () => {
  assert.deepEqual(matched('Mary Ann Voss', 'ann'), ['Mary ', 'Ann', ' Voss'])
  assert.deepEqual(matched('Ærlig Åse', 'as'), ['Ærlig ', 'Ås', 'e'])
  assert.deepEqual(matched('Mary', 'zz'), ['Mary'])
})

test('the family around somebody is named once each, and never guessed', () => {
  const kinds = (id: string) => around(f, f.get(id)!)
  assert.deepEqual(kinds('you').map((k) => k.say), ['Parent', 'Parent'])
  const walt = kinds('p1')
  assert.deepEqual(walt.map((k) => k.say), ['Father', 'Mother', 'With', 'Children'])
  assert.equal(walt[3].who.length, 2)
  assert.deepEqual(kinds('p9001').map((k) => k.say).at(-1), 'Brother or sister')
  for (const p of f.shown) for (const k of around(f, p)) {
    assert.ok(k.who.length > 0)
    for (const w of k.who) { assert.ok(w.name && !/not known/i.test(w.name), `${p.id} ${k.say}`); assert.notEqual(w.person?.id, p.id) }
  }
  // One parent known: the other is there as the relation. Neither: one line for both.
  const half = f.people.find((p) => (p.back ?? 0) > 1 && p.parents.filter((q) => q.id).length === 1)!, none = f.people.find((p) => (p.back ?? 0) > 1 && p.parents.every((q) => !q.id))!
  assert.match(around(f, half).find((k) => !k.who[0].person)!.who[0].name, /great-grand|Grand/)
  assert.deepEqual(around(f, none)[0], { say: 'Parents', who: [{ person: null, name: 'We don’t know' }] })
})

test('a fact or two reads as a sentence, and no year gets lost', () => {
  const said = (year: number | null, text: string) => ({ year, text, label: 'Family story', source: 'The family tree' })
  const p = (lines: unknown[], more = {}) => ({ ...f.beside[0], born: { year: 1721, about: true, text: 'about 1721' }, died: { year: 1790, about: false, text: '1790' }, places: [], story: null, sections: [], lines, ...more }) as Person
  const two = [said(1721, 'Born at Alder farm.'), said(1790, 'Died at Alder farm.')]
  assert.equal(shortLife(p(two))?.length, 2)
  assert.equal(shortLife(p([...two, said(1750, 'Bought the mill.')])), null)
  assert.equal(shortLife(p([said(1750, 'Bought the mill.')], { born: null, died: null })), null)
  assert.equal(shortLife(p(two, { story: two[0] })), null)
  assert.equal(shortLife(p([said(null, 'We don’t know when or where.')], { born: null, died: null }))?.length, 1)
})

test('somebody living is only ever found by the name they were born with', () => {
  const she = f.shown.find((p) => p.name.known && otherNames(f, p).length)!
  assert.deepEqual(otherNames(f, { ...she, living: true }), [])
  assert.deepEqual(otherNames(f, { ...she, birthNameOnly: true }), [])
})

test('two people with one name are told apart by whose child they are', () => {
  const p = f.people.find((x) => x.name.known && x.parents.filter((q) => q.id && f.get(q.id)?.name.known).length === 2)!
  const [a, b] = p.parents.map((q) => f.get(q.id!)!)
  assert.match(childOf(f, p), /^(Son|Daughter|Child) of /)
  assert.ok(childOf(f, p).includes(a.name.first) && childOf(f, p).endsWith(b.name.short))
  assert.equal(childOf(f, { ...p, parents: [] }), '')
})

test('a name nobody has offers the closest one, and nonsense offers nothing', () => {
  const index = buildIndex(f), p = f.people.find((x) => x.name.last.length > 6)!
  const typo = `${p.name.last.slice(0, 2)}zz${p.name.last.slice(4)}`
  assert.ok(off(fold(nearest(index, typo) ?? ''), fold(typo)) <= 3)
  assert.equal(nearest(index, 'xqzvwkj'), null)
  assert.equal(off('quimby', 'quinby'), 1)
})
