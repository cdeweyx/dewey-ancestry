import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { around, breaks, buildFamily, childOf, closeness, firstName, lifespan, mainSpot, manOrWoman, namedIn, nearestOnMap, otherNames, relationWord, sayPlace, saysMarried, siblingWord, spouseWord, toConor, wordsFor } from '../app/src/data/family.ts'
import { generations } from '../app/src/data/generations.ts'
import { doubtIn, picturesOf } from '../app/src/data/chapters.ts'
import { fewDates, lifeInOrder, opening, shortLife, whereNot } from '../app/src/data/life.ts'
import { apart, callThem, closestSay, fromTo, generation, keptAt, kin, kindWord, kinInside, kinLine, kinWord, longest, madeUpSay, middleName, nameFor, notThem, oneStop, pagesSaid, relationOf, side, sayYears, sureOfYears, underName, yearsOf } from '../app/src/data/words.ts'
import { buildIndex, fold, matched, near, nearest, off, search } from '../app/src/data/search.ts'
import { recordWeds } from '../app/src/data/wed.ts'
import type { Label, Person, Site } from '../app/src/data/types.ts'
// @ts-expect-error a plain script
import { cleanPerson } from '../tools/site/pack.mjs'
// @ts-expect-error a plain script
import { isTitled } from '../tools/site/chapters.mjs'

const raw = JSON.parse(readFileSync(new URL('../samples/family.json', import.meta.url), 'utf8'))
const fit = (p: unknown): Person => ({ ...cleanPerson(p), pictures: [] })
const site = { format: 1, title: 'The Merrows', madeUp: true, hosted: false, made: '', people: raw.people.map(fit), relatives: raw.relatives.map(fit), landings: {}, parts: { flight: null, landing: null } } as Site
const f = buildFamily(site)
/** The same family, with the middle person's parents said as a father and a mother, which the sample leaves open for living people. */
const told = buildFamily({ ...site, people: site.people.map((p) => (p.id === 'you' ? { ...p, parents: p.parents.map((q, i) => ({ ...q, role: i ? 'mother' as const : 'father' as const })) } : p)) })

test('everybody on the line leads back to You, one parent at a time', () => {
  for (const p of f.people) {
    const steps = f.line(p.id)
    assert.equal(steps[0].person.id, 'you')
    assert.equal(steps.at(-1)!.person.id, p.id)
    for (let i = 1; i < steps.length; i++) assert.ok(steps[i - 1].person.parents.some((q) => q.id === steps[i].person.id))
  }
})
test('a relation is said the way the family says it', () => {
  assert.equal(relationWord(2, 'mother'), 'grandmother')
  assert.equal(relationWord(3, 'father'), 'great-grandfather')
  assert.equal(relationWord(5, 'mother'), '3rd great-grandmother')
  assert.equal(relationWord(14, 'father'), '12th great-grandfather')
  assert.equal(relationWord(2, 'parent'), 'grandparent')
  const near = f.get('p1')!, far = told.people.find((p) => p.back === 7 && side(told, p) === 'father')!
  assert.equal(kin(f, near), 'Wren’s grandparent'); assert.equal(kinInside(f, near), 'Wren’s grandparent')
  assert.match(kin(told, far), /^Wren’s 5th great-grand(father|mother)$/); assert.match(kinLine(told, far), /^5th great-grand(father|mother) on Wren’s father’s side$/); assert.equal(kinLine(told, near), 'Wren’s grandparent'); assert.equal(kinWord(f, near), 'Grandparent'); assert.match(kinWord(told, far), /^5th great-grand(father|mother)$/)
  // The two differ in "Wren’s" and in nothing else, for everybody.
  for (const p of [...told.people, ...told.beside].filter((x) => x.id !== 'you')) { const a = kin(told, p), b = kinWord(told, p); assert.ok(a === b || a === `Wren’s ${b}` || a === `Wren’s ${b[0].toLowerCase()}${b.slice(1)}`, `${a} / ${b}`); assert.doesNotMatch(b, /^Wren’s|^[a-z]|generations back/) }
  assert.equal(generation(f, 2), 'Wren’s Grandparents'); assert.equal(generation(f, 9), 'Wren’s 7th Great-Grandparents')
  assert.equal(fromTo(f, near), `From ${firstName(near)} to Wren`)
})
test('a first name is the start of the name they went by, and never a second one', () => {
  const p = f.get('p1')!
  assert.equal(firstName({ ...p, name: { ...p.name, first: 'Bartholomew', short: 'Bart Merrow' } }), 'Bart')
  assert.equal(firstName({ ...p, name: { ...p.name, known: false } }), '')
  assert.equal(middleName(f), 'Wren')
})
test('nobody on the site is ever you', () => {
  for (const p of [...f.people, ...f.beside]) for (const s of [kinLine(f, p), nameFor(f, p), kinWord(f, p), fromTo(f, p), ...around(f, p).flat().map((r) => ('more' in r ? r.more : `${r.name} ${r.role}`))]) assert.doesNotMatch(s, /\byou(r|rs)?\b/i, `${p.id}: ${s}`)
  // A side is only said when they come through one of the two.
  const sided = told.people.filter((p) => side(told, p)); assert.ok(sided.length > 10); for (const p of sided) assert.equal(told.line(p.id)[1].role, side(told, p))
  assert.ok(f.people.every((p) => side(f, p) === null))
})
test('a relative who isn’t on the line has a page and no line', () => {
  const aunt = f.get('p9001')!
  assert.equal(f.relation(aunt), 'Wren’s aunt')
  assert.equal(f.line(aunt.id).length, 0)
  assert.ok(f.children('p1').includes(aunt))
})
/** Places for a birth and a death, for years that somebody has more than a year for */
const PLACED = { places: ['born', 'died'].map((kind) => ({ kind, name: 'Ohio' })), lines: [] }
test('years say how sure we are once, with the less certain of the two', () => {
  const p = (b?: string, d?: string) => ({ ...PLACED, born: { year: 1, about: false, text: '1876', label: b }, died: d === 'none' ? null : { year: 2, about: false, text: '1951', label: d } }) as unknown as Person
  assert.equal(sureOfYears(p()), null); assert.equal(sureOfYears(p('Probably')), 'Probably'); assert.equal(sureOfYears(p('Probably', 'Family story')), 'Family story')
  assert.equal(sureOfYears(p('Family story', 'none')), 'Family story'); assert.equal(sureOfYears(p('On record', 'Probably')), 'Probably'); assert.equal(sureOfYears({ ...PLACED, born: null, died: null } as unknown as Person), null)
  // A year with no place and no line is only in the family tree, and nowhere else on the page says so.
  assert.equal(sureOfYears({ ...p(), places: [] }), 'In the family tree'); assert.equal(sayYears({ ...p(), places: [] }), '1876 to 1951\u2002Family story'); assert.equal(sureOfYears({ ...p(), places: [], lines: [{ text: 'Born in Ohio.' }, { text: 'Died in Ohio.' }] } as unknown as Person), null)
})
test('Probably goes before the years and any other label after them, for every view', () => {
  const p = (b?: string, d?: string, about = '') => ({ ...PLACED, living: false, born: { year: 1912, about: false, text: `${about}1912`, label: b }, died: { year: 2009, about: false, text: '2009', label: d } }) as unknown as Person
  assert.equal(sayYears(p()), '1912 to 2009'); assert.equal(sayYears(p('Probably')), 'Probably 1912 to 2009'); assert.equal(sayYears(p('Probably', undefined, 'about ')), 'Probably about 1912 to 2009')
  assert.equal(sayYears(p('Family story')), '1912 to 2009\u2002Family story'); assert.equal(sayYears(p('Probably', 'In the family tree')), '1912 to 2009\u2002Family story')
  assert.deepEqual(yearsOf(p('Family story')), { years: '1912 to 2009', label: 'Family story' }); assert.equal(sayYears({ ...p('Probably'), died: null }), 'Probably born 1912'); assert.equal(sayYears({ ...p(), born: null, died: null }), '')
})
test('no date says how sure we are for anybody living, or as close as a grandparent, an aunt or a cousin', () => {
  const when = (year: number) => ({ year, about: false, text: String(year), label: 'In the family tree' }) as Person['born'], own = structuredClone(site)
  for (const p of [...own.people, ...own.relatives]) if (p.id !== 'you') { p.born = when(1900); p.died = p.living ? null : when(1980) }
  const f = buildFamily(own), all = [...f.people, ...f.beside], says = (p: Person) => sayYears(p).includes('Family story')
  const close = (p: Person) => p.living || (p.back !== null ? p.back <= 2 : /^(aunt|uncle|first cousin|cousin|brother|sister|niece|nephew)\b/i.test(p.relation))
  for (const p of all.filter((x) => x.id !== 'you' && close(x))) { assert.ok(!says(p), p.relation); assert.equal(yearsOf(p).label, '') }
  assert.ok(f.people.some((p) => p.back === 2 && !p.living), 'a grandparent who has died is one of them'); assert.ok(f.people.some((p) => p.back === null || p.back! >= 3))
  for (const p of f.people.filter((x) => (x.back ?? 0) >= 3 && !x.living)) assert.ok(says(p), `${p.relation} keeps it`)
  for (const p of f.beside.filter((x) => !x.living && /^(A |Great)/.test(x.relation))) assert.ok(says(p), `${p.relation} keeps it`)
  for (const p of all) assert.doesNotMatch(sayYears(p), /, /, 'and never after a comma')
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
  assert.ok(search(index, 'grandma').length && search(index, 'grandma').every((h) => /grandmother/i.test(relationOf(f, h.person))))
  assert.ok(search(index, 'dad').every((h) => /father/i.test(relationOf(f, h.person))))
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
  const flat = (id: string) => around(f, f.get(id)!).flat().flatMap((r) => ('more' in r ? r.rows : [r]))
  assert.deepEqual(flat('you').map((r) => r.role), ['Parent', 'Parent'])
  for (const p of f.shown) {
    const rows = around(f, p).flat().flatMap((r) => ('more' in r ? r.rows : [r]))
    assert.equal(new Set(rows.map((r) => r.person.id)).size, rows.length, p.id)
    for (const r of rows) { assert.ok(r.name && !/not known/i.test(r.name), p.id); assert.notEqual(r.person.id, p.id) }
    // Whoever leads to the middle of the tree is never folded away.
    const next = f.line(p.id).at(-2)?.person
    if (next) assert.ok(around(f, p).flat().some((r) => !('more' in r) && r.person === next), `${p.id} lost ${next.id}`)
  }
  // A parent nobody knows leaves no gap.
  const half = f.people.find((p) => (p.back ?? 0) > 1 && p.parents.filter((q) => q.id).length === 1)!
  assert.equal(around(f, half)[0].length, 1)
})
test('the child who leads to Conor is named once, by the red line when it’s right under the family', () => {
  for (const p of f.people.filter((x) => f.line(x.id).length > 3)) {
    const steps = f.line(p.id), next = steps[steps.length - 2].person, all = (line: boolean) => around(f, p, line).flat().flatMap((r) => ('more' in r ? r.rows : [r])).map((r) => r.person)
    assert.ok(!around(f, p, true).flat().some((r) => 'role' in r && new RegExp(`^${next.name.short.split(' ')[0]}[’']s? (mother|father|parent)$`).test(r.role)) || next.name.short.split(' ')[0] === '', p.id)
    assert.ok(all(false).includes(next)); assert.ok(!all(true).includes(next)); assert.equal(all(false).length, all(true).length + 1)
  }
})
test('somebody who’s there because of a child stands right after that child, and no row is a riddle', () => {
  for (const p of f.people) {
    const down = around(f, p).at(-1) ?? [], rows = down.flatMap((r) => ('more' in r ? [] : [r]))
    for (const r of rows) {
      const m = /^(.+?)[’']s? (mother|father|parent)$/.exec(r.role); if (!m) continue
      assert.notEqual(m[1], p.name.short.split(' ')[0], `${p.id}: ${r.role}`)
      const mine = rows.map((x) => x.person.parents.some((q) => q.id === r.person.id)), at = rows.indexOf(r)
      if (mine.includes(true)) assert.ok(at > mine.lastIndexOf(true) && rows.slice(mine.lastIndexOf(true) + 1, at).every((x) => /[’']s? (mother|father|parent)$|^Had a /.test(x.role)), `${p.id}: ${r.role}`)
    }
  }
})
test('a big family folds by kind, and an unmarried couple is said by their child', () => {
  const person = (id: string, more = {}) => ({ ...f.beside[0], id, name: { full: `${id} Reed`, short: `${id} Reed`, first: id, last: 'Reed', known: true }, back: null, relation: '', spouses: [], children: [], parents: [], lines: [], story: null, ...more }) as Person
  const by = (n: number) => Array.from({ length: n }, (_, i) => person(`K${i}`, { parents: [{ role: 'father', id: 'Dad' }, { role: 'mother', id: 'Mum' }] }))
  const fam = (n: number, line = '') => buildFamily({ ...site, people: [person('you', { back: 0, parents: line ? [{ role: 'father', id: line }] : [] })], relatives: [person('Dad', { spouses: ['Mum'], back: line ? 2 : null }), person('Mum'), ...by(n).map((k) => (k.id === line ? { ...k, back: 1, relation: 'Father' } : k))] } as Site)
  const small = fam(2), few = around(small, small.get('Dad')!)
  assert.deepEqual(few[0].map((r) => ('more' in r ? r.more : `${r.name}, ${r.role}`)), ['K0 Reed, Child', 'K1 Reed, Child', 'Mum Reed, K0’s mother'])
  const big = fam(9, 'K4'), many = around(big, big.get('Dad')!).flat()
  assert.deepEqual(many.map((r) => ('more' in r ? r.more : r.name)), ['K4 Reed', 'Mum Reed', '8 Other Children'])
  assert.deepEqual(around(big, big.get('K0')!).flat().map((r) => ('more' in r ? r.more : r.name)), ['Dad Reed', 'Mum Reed', 'K4 Reed', '7 Other Brothers and Sisters'])
})
test('a year keeps its word, a full date goes in the list, and two people with one name have their years', () => {
  const w = (year: number, text: string) => ({ year, text, about: !/^\d+$/.test(text) }), of = (id: string, more: object) => ({ ...f.beside[0], id, name: { full: 'Asa Merrow', short: 'Asa Merrow', first: 'Asa', last: 'Merrow', known: true }, back: null, living: false, relation: '', spouses: [], children: [], parents: [], lines: [], places: [], story: null, sections: [], born: null, died: null, ...more }) as Person
  const span = (b: string, by: number, d: string, dy: number) => lifespan(of('x', { born: w(by, b), died: w(dy, d) }))
  assert.equal(span('1853', 1853, 'after 1920', 1920), '1853 to after 1920'); assert.equal(span('baptized May 4, 1623', 1623, 'before June 1698', 1698), '1623 to before 1698'); assert.equal(span('July 24, about 1786', 1786, '1751 or 1757', 1751), 'About 1786 to 1751 or 1757')
  const life = lifeInOrder(of('x', { born: w(1623, 'baptized May 4, 1623'), died: w(1920, 'after 1920'), lines: [{ text: 'Died in Ohio.', label: 'Probably', year: 1920 }], places: [{ kind: 'born', year: 1623, until: null, about: false, name: 'Ohio', lat: null, lon: null, close: null }] })).dated
  assert.deepEqual(life.map((m) => `${m.when}: ${m.text}`), ['1623: Born in Ohio, baptized May 4.', 'after 1920: Died in Ohio.'])
  const fam = buildFamily({ ...site, people: site.people.slice(0, 3), relatives: [of('a', { born: w(1590, '1590') }), of('b', { relation: 'A sister of Asa Merrow', spouses: ['a'] }), of('c', { relation: 'Aunt', name: { full: 'Ida Merrow', short: 'Ida Merrow', first: 'Ida', last: 'Merrow', known: true } })] } as Site)
  assert.equal(apart(fam, fam.get('a')!), 'Born 1590'); assert.equal(apart(fam, fam.get('b')!), 'A sister of Asa Merrow (born 1590)'); assert.equal(apart(fam, fam.get('c')!), ''); assert.equal(kin(fam, fam.get('c')!), 'Wren’s aunt')
})
test('somebody beside the line joins it at the relative their relation names', () => {
  for (const p of f.beside) { const way = toConor(f, p); assert.equal(way.at(-1)?.person, p); assert.equal(way[0].person.id, 'you'); assert.equal(new Set(way.map((s) => s.person)).size, way.length, p.id) }
  const old = f.people.find((p) => p.back === 6 && p.parents.some((q) => q.id))!, sis = { ...f.beside[0], id: 'sis', name: { ...old.name, full: 'Ada Pell', short: 'Ada Pell', first: 'Ada' }, back: null, relation: `A sister of ${old.name.short}`, parents: old.parents, spouses: [], children: [] } as Person
  const fam = buildFamily({ ...site, relatives: [...site.relatives, sis] }), way = toConor(fam, fam.get('sis')!)
  assert.equal(way.at(-2)!.person.id, old.id); assert.equal(way.length, fam.line(old.id).length + 1)
  assert.ok(around(fam, fam.get('sis')!).flat().some((r) => !('more' in r) && r.person.id === old.id), 'and they always show')
})
test('a name two people share is said in full, and one nobody knows is what we do know', () => {
  const twin = [...f.shared][0], both = f.shown.filter((p) => p.name.short === twin)
  assert.ok(both.length > 1); for (const p of both) assert.equal(nameFor(f, p), p.name.full)
  assert.equal(search(buildIndex(f), 'not known').length, 0)
})
test('a few dates stand for a life, and a long story stops at a sentence', () => {
  const m = (year: number, text: string, label = 'On record') => ({ year, when: String(year), text, label, source: '' }) as ReturnType<typeof lifeInOrder>['dated'][number]
  const all = [m(1850, 'Born in Ohio.'), ...[1861, 1870, 1880, 1885, 1890].map((y) => m(y, 'In the census.')), m(1899, 'Died in Ohio.'), m(1899, 'Buried in Ohio.')]
  assert.deepEqual(fewDates(all).map((x) => x.year), [1850, 1861, 1890, 1899]); assert.equal(fewDates(all).at(-1)!.text, 'Died in Ohio.')
  assert.equal(fewDates(all.slice(0, 3)).length, 3)
  const long = Array.from({ length: 12 }, (_, i) => `Sentence number ${i} has exactly eight words here.`).join(' '), [start, rest] = opening(long)
  assert.ok(start.endsWith('.') && rest.startsWith('Sentence')); assert.equal(`${start} ${rest}`, long); assert.deepEqual(opening('Short.'), ['Short.', ''])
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

test('a place nobody knows is said once, in a sentence, and only when the page has something else to say', () => {
  const w = (text: string) => ({ year: +/\d{4}/.exec(text)![0], about: false, text }), line = (year: number | null, text: string) => ({ year, text, label: 'On record', source: 'A page' })
  const p = (more = {}) => made('a', 'Amos', 'Quill', { relation: 'Grandfather', born: w('1801'), died: w('1870'), ...more }), lived = [line(1850, 'Living in Akron, Ohio.')], says = (x: Person) => whereNot(f, x), rows = (x: Person) => lifeInOrder(x).dated.map((m) => m.text)
  // Two years are beside the name already, so there's nothing left to say.
  assert.deepEqual(rows(p()), []); assert.equal(says(p()), '')
  assert.deepEqual(rows(p({ lines: lived })), ['Living in Akron, Ohio.']); assert.equal(says(p({ lines: lived })), 'We don’t know where Amos was born or where he died.')
  assert.equal(says(p({ lines: lived, relation: 'Ancestor' })), 'We don’t know where Amos was born or died.'); assert.equal(says(p({ lines: lived, died: null })), 'We don’t know where Amos was born.')
  assert.equal(says(p({ lines: [...lived, line(1870, 'Died in Akron.')] })), 'We don’t know where Amos was born.')
  assert.equal(says(p({ lines: [...lived, line(1801, 'Born in Ohio.')] })), 'We don’t know where Amos died.')
  // A day is worth its own row. A year alone isn't, even with a source: How We Know has that.
  assert.deepEqual(rows(p({ born: w('May 8, 1801'), died: null })), ['Born May 8.']); assert.deepEqual(rows(p({ born: { ...w('1801'), source: 'A stone' }, died: null })), []); assert.deepEqual(lifeInOrder(p({ born: { ...w('1801'), source: 'A stone' }, died: null })).quiet.map((m) => [m.when, m.source]), [['1801', 'A stone']])
  // Not twice, never for somebody living, and somebody with no name isn't given one.
  assert.equal(says(p({ died: null, lines: [...lived, line(null, 'We don’t know when or where he was born.')] })), ''); assert.equal(says(p({ died: null, lines: [...lived, line(null, 'We don’t know her birth name.')] })), 'We don’t know where Amos was born.')
  assert.equal(says(p({ living: true, died: null, lines: lived })), ''); assert.equal(says({ ...p({ lines: lived }), name: { full: 'Name not known', short: 'Name not known', first: '', last: '', known: false } }), 'We don’t know where he was born or where he died.')
  for (const x of [p(), p({ lines: lived }), p({ born: w('May 8, 1801') })]) assert.doesNotMatch(rows(x).join(' '), /We don’t know/)
})
test('a line that only repeats the year at the top is left out, and one with a day, a place or another year stays', () => {
  const w = (text: string, about = false) => ({ year: +/\d{4}/.exec(text)![0], about, text }), line = (year: number | null, text: string) => ({ year, text, label: 'Probably', source: 'A school yearbook' })
  const p = (lines: object[], more = {}) => made('a', 'Amos', 'Quill', { relation: 'Grandfather', born: w('1801'), died: w('before 1870', true), lines, ...more }), rows = (x: Person) => lifeInOrder(x).dated.concat(lifeInOrder(x).undated).map((m) => m.text)
  const home = line(1850, 'Living in Akron, Ohio.')
  for (const t of [line(1801, 'Born.'), line(1801, 'Born 1801.'), line(1801, 'Born in 1801.'), line(null, 'Born.'), line(1870, 'Died.'), line(1870, 'Died before 1870.')]) assert.deepEqual(rows(p([t, home])), [home.text], t.text)
  for (const t of [line(1801, 'Born May 8.'), line(1801, 'Born in Ohio.'), line(1803, 'Born.'), line(1801, 'Born about 1801.'), line(1870, 'Died there.'), line(1870, 'Died there before 1870.'), line(1870, 'Died in 1870.')]) assert.ok(rows(p([t, home])).includes(t.text), t.text)
  assert.deepEqual(rows(p([line(1801, 'Born.')], { born: null, died: null })), ['Born.'], 'nothing at the top has that year')
  // How We Know keeps where the year came from, and the place nobody knows is still said.
  const x = p([line(1801, 'Born.'), home]); assert.deepEqual(lifeInOrder(x).quiet.map((m) => [m.when, m.label, m.source]), [['1801', 'Probably', 'A school yearbook'], ['before 1870', 'In the family tree', '']]); assert.equal(whereNot(f, x), 'We don’t know where Amos was born or where he died.')
  // The file's own "We don't know where" is said once, the same way as everybody else's.
  const y = p([line(1801, 'Born. We don’t know where.'), home, line(1870, 'Died in Akron.')]); assert.deepEqual(rows(y), [home.text, 'Died in Akron.']); assert.equal(whereNot(f, y), 'We don’t know where Amos was born.')
  // A year only the tree has is in How We Know too, but not one the family was there for, and never beside a line that has it.
  assert.deepEqual(lifeInOrder(p([home], { near: true })).quiet, []); assert.deepEqual(lifeInOrder(p([home], { living: true, died: null })).quiet, []); assert.deepEqual(lifeInOrder(p([line(1801, 'Born in Ohio.'), line(1870, 'Died in Akron.')])).quiet, [])
  // It doesn't hide a place the tree has.
  assert.deepEqual(rows(p([line(1801, 'Born.')], { places: [{ kind: 'born', year: 1801, name: 'Akron, Ohio' }] })), ['Born in Akron, Ohio.'])
})
test('a son or a daughter on their own page is one on their parents’ pages, and nobody is guessed from a first name', () => {
  const kid = (id: string, first: string, text: string) => made(id, first, 'Quill', { relation: 'First cousin', parents: [{ role: 'father', id: 'dad' }, { role: 'mother', id: 'mom' }], lines: text ? [{ text, label: 'Family story', year: null }] : [] })
  const g = familyOf(made('dad', 'Amos', 'Quill', { children: ['a', 'b', 'c', 'd'] }), made('mom', 'Ada', 'Hale', { children: ['a', 'b', 'c', 'd'] }), kid('a', 'Tom', 'Son of Ada and Amos, and a grandson of Ruth Hale.'), kid('b', 'Ruth', 'Youngest daughter of Ada and Amos.'), kid('c', 'Mary', 'Child of Ada and Amos, and a grandchild of Ruth Hale.'), kid('d', 'Robert', 'Bought a farm with the son of a neighbor.'))
  const role = (on: string, of: string) => (around(g, g.get(on)!).flat().flatMap((r) => ('more' in r ? r.rows : [r])).find((r) => r.person.id === of)!).role
  for (const on of ['dad', 'mom']) assert.deepEqual(['a', 'b', 'c', 'd'].map((x) => role(on, x)), ['Son', 'Daughter', 'Child', 'Child'])
  assert.deepEqual(['a', 'b', 'd'].map((x) => role('c', x)), ['Brother', 'Sister', 'Brother or sister'])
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

test('a name in any alphabet is found, and Norwegian letters match both ways', () => {
  const who = (id: string, full: string, place = '') => ({ ...f.beside[0], id, name: { full, short: full, first: full.split(' ')[0], last: full.split(' ')[1] ?? '', known: true }, relation: 'Cousin', living: false, spouses: [], children: [], parents: [], lines: [], pictures: [], places: place ? [{ kind: 'home', name: place, year: null, until: null }] : [] }) as unknown as Person
  const g = buildFamily({ ...site, relatives: [...site.relatives, who('el', 'Γιώργος Μέρρος'), who('ru', 'Анна Меррова'), who('he', 'רות מרו'), who('ja', '花子 メロウ'), who('hi', 'मीरा मेरो'), who('no', 'Øystein Quillstad', 'Jødal'), who('plain', 'Oystein Quillstad', 'Jodal'), who('pl', 'Đorđe Łukaszwick')] }), index = buildIndex(g)
  const found = (q: string) => search(index, q, Infinity).map((h) => h.person.id)
  for (const [q, id] of [['Γιώργος', 'el'], ['γιωργοσ', 'el'], ['Μερρ', 'el'], ['анна', 'ru'], ['меррова', 'ru'], ['רות', 'he'], ['花子', 'ja'], ['मीरा', 'hi'], ['dorde', 'pl'], ['lukaszwick', 'pl']]) assert.deepEqual(found(q), [id], q)
  for (const q of ['Oystein Quillstad', 'Øystein Quillstad', 'Jodal', 'Jødal']) assert.deepEqual(found(q).sort(), ['no', 'plain'], q)
})

test('everybody who matches comes back, however many there are', () => {
  const many = Array.from({ length: 1200 }, (_, i) => ({ ...f.beside[0], id: `m${i}`, name: { full: `Ann Quillstad ${i}`, short: `Ann Quillstad ${i}`, first: 'Ann', last: 'Quillstad', known: true }, spouses: [], children: [], parents: [], lines: [], places: [], pictures: [] })) as unknown as Person[]
  assert.equal(search(buildIndex(buildFamily({ ...site, relatives: [...site.relatives, ...many] })), 'Quillstad', Infinity).length, 1200)
})

test('a picture meant for one story stays off their own page', () => {
  const p = { pictures: [{ id: 'a' }, { id: 'b', wall: false }, { id: 'c' }] } as unknown as Person
  assert.deepEqual(picturesOf(p).map((x) => x.id), ['a', 'c'])
  assert.doesNotMatch(readFileSync(new URL('../app/src/ui/person.tsx', import.meta.url), 'utf8') + readFileSync(new URL('../app/src/ui/bits.tsx', import.meta.url), 'utf8'), /\.pictures\b/, 'a page asks picturesOf, so none slips by')
})

test('Everyone starts with Conor and any brothers and sisters, and whoever married in follows the person they married', () => {
  const kin = (id: string, name: string, relation: string, more: Partial<Person>) => ({ ...f.beside.find((p) => p.name.known)!, id, name: { full: name, short: name, first: name.split(' ')[0], last: name.split(' ')[1], known: true }, relation, parents: [], spouses: [], children: [], ...more }) as Person
  const me = site.people.find((p) => p.id === 'you')!, dad = kin('dad', 'Rowan Merrow', '', { back: 1, living: true, parents: site.people.find((p) => p.id === me.parents[0].id)!.parents, spouses: ['step'] })
  const all = buildFamily({ ...site, people: site.people.map((p) => (p.id === me.parents[0].id ? dad : p.id === 'you' ? { ...p, parents: [{ ...p.parents[0], id: 'dad' }, p.parents[1]] } : p)), relatives: [...site.relatives, kin('step', 'Ada Quill', 'Married to Rowan Merrow', { spouses: ['dad'] }), kin('sis', 'Fern Merrow', 'Sister', { parents: [{ role: 'father', id: 'dad' }] as Person['parents'] })] })
  const g = generations(all), names = (i: number) => g[i].people.map((p) => p.id)
  assert.equal(g[0].say, 'Wren and Fern'); assert.deepEqual(names(0), ['you', 'sis'])
  assert.equal(g[1].say, 'Parents'); assert.deepEqual([names(1)[0], names(1).at(-1)], ['dad', 'step'], `his two parents stand together (${names(1)})`)
  const every = g.flatMap((x) => x.people); assert.equal(new Set(every).size, every.length); assert.equal(every.length, all.shown.length + 1, 'nobody is left out or said twice')
  assert.equal(generations(f)[0].say, 'Wren')
})
test('a cousin’s child stands with that cousin, in the generation they branch off from', () => {
  const kin = (id: string, first: string, relation: string, parents: string[], more = {}) => made(id, first, 'Quill', { relation, back: null, parents: parents.map((x) => ({ role: 'parent', id: x })), ...more }), old = f.people.find((p) => p.back === 3)!
  const g = familyOf(kin('a1', 'Ruth', 'Great-aunt', [old.id], { children: ['c1', 'c2'] }), kin('c1', 'Amos', 'First cousin once removed', ['a1'], { spouses: ['w1'], children: ['k1'] }), kin('c2', 'Tom', 'First cousin once removed', ['a1']), made('w1', 'Bess', 'Hale', { relation: 'A partner of Amos Quill', spouses: ['c1'] }), kin('k1', 'Ada', 'Second cousin', ['c1', 'w1'], { children: ['k2'] }), kin('k2', 'Mary', 'Second cousin once removed', ['k1'], { children: ['k3'] }), kin('k3', 'Joel', 'A distant cousin', ['k2']))
  const at = generations(g).find((x) => x.people.some((p) => p.id === 'a1'))!, ids = at.people.map((p) => p.id).filter((x) => /^[ackw]\d$/.test(x))
  assert.deepEqual(ids, ['a1', 'c1', 'w1', 'k1', 'k2', 'k3', 'c2']); const close = ['a1', 'c1', 'k1', 'k2', 'k3'].map((x) => closeness(g, g.get(x)!)); assert.ok(close.every((x, i) => Math.floor(x) === 3 && (!i || x > close[i - 1])), String(close))
})
test('a fold in the red line says what breaks it, and each word is said once', () => {
  assert.deepEqual(wordsFor([['Probably'], ['Probably', 'Family story'], ['Family story']]), ['Probably', 'Family story', undefined])
  assert.deepEqual(wordsFor([[], ['Probably', 'Family story', 'Probably'], ['Probably']]), [undefined, 'Family story', 'Probably'], 'broken, so it’s never only Probably')
  assert.deepEqual(wordsFor([['Family story'], ['Probably', 'Family story'], ['Probably']]), ['Family story', undefined, 'Probably'], 'said already, and the fold doesn’t say the milder word in its place')
})
test('only Family story breaks a line, and Probably stays whole', () => { assert.deepEqual((['On record', 'Probably', 'Family story', 'In the family tree', "We don't know", ''] as const).map((l) => breaks(l)), [false, false, true, true, false, false]) })
test('years go first when the line under a name is about somebody else too', () => {
  const said = (relation: string, born?: number) => underName(f, { ...f.beside[0], id: 'x', relation, spouses: [], parents: [], living: true, died: undefined, born: born ? { year: born, about: false, text: `${born}` } : undefined } as unknown as Person).map((x) => x.text).join(', ')
  assert.equal(said('Married to Rowan Merrow', 1973), 'Born 1973, married to Rowan Merrow'); assert.equal(said('Aunt, Rowan’s sister', 1960), 'Born 1960, aunt, Rowan’s sister')
  assert.equal(said('Sister', 1999), 'Sister, born 1999'); assert.equal(said('A first cousin of Rowan Merrow'), 'A first cousin of Rowan Merrow')
})
test('Conor has a first and last name like everybody else, and a middle one still finds him', () => {
  const me = { ...f.get('you')!, ownName: 'Robin Amos Merrow' }, g = { ...f, get: (id: string) => (id === 'you' ? me : f.get(id)) } as typeof f
  assert.deepEqual([nameFor(g, me), callThem(me), firstName(me), middleName(g)], ['Robin Merrow', 'Robin Merrow', 'Robin', 'Robin'])
  assert.equal(nameFor(g, { ...me, ownName: 'Robin Merrow' }), 'Robin Merrow')
  assert.equal(search(buildIndex(g), 'robin amos')[0].person.id, 'you')
  const two = { ...me, ownName: 'Robin Merrow', name: { ...me.name, full: 'Robin Amos Merrow' } }, h = { ...f, get: (id: string) => (id === 'you' ? two : f.get(id)) } as typeof f
  assert.equal(nameFor(h, two), 'Robin Merrow'); assert.equal(search(buildIndex(h), 'amos')[0].person.id, 'you')
})
test('every heading on Everyone is in title case, and a caption that says it isn’t them takes no label', () => {
  for (const g of generations(f)) assert.ok(isTitled(g.say.replace(/^\d+\w\w /, '')), g.say)
  assert.ok(notThem({ caption: 'This isn’t Walter. It’s his brother.' }) && notThem({ caption: "This isn't Walter." }) && !notThem({ caption: 'Walter at home.' }))
})
test('a picture that isn’t the family’s says so, and every other kind keeps its own word', () => {
  assert.deepEqual(['From the time', 'Photo', 'Record', 'Drawing', 'Probably'].map(kindWord), ['Not from the family', 'Photo', 'Record', 'Drawing', 'Probably'])
})
test('a son or a daughter is one when a record beside a parent says so, and nobody is guessed at', () => {
  const kid = (says?: string, more = {}) => ({ ...f.beside[0], id: 'kid', name: { full: 'Ada Reed', short: 'Ada Reed', first: 'Ada', last: 'Reed', known: true }, relation: 'A first cousin of Tom Reed', children: [], parents: [{ role: 'father', id: 'p1', ...(says ? { says } : {}) }], ...more }) as unknown as Person
  assert.equal(manOrWoman(f, kid('"Reed, Tom", Head. / "ADA", Daughter, 12, born Ohio.')), 'woman'); assert.equal(manOrWoman(f, kid('"Ada B.", Son, 2.')), 'man')
  for (const says of [undefined, '"Reed, Tom", Head. / "Will", Son, 12.', '"Ada", Lodger, 12.']) assert.equal(manOrWoman(f, kid(says)), null)
  assert.equal(manOrWoman(f, kid('"Ada", Lodger, 12.', { relation: 'Married to Tom Reed' })), null); assert.equal(manOrWoman(f, f.get('you')!), 'man')
})
test('"his wife" and "her husband" with the name make a couple married, only when the line is about the two of them', () => {
  const who = (id: string, first: string, last: string, line = '', relation = 'Ancestor') => fit({ id, relation, name: { full: `${first} ${last}`.trim(), short: `${first} ${last}`.trim(), first, last, known: true }, parents: [], spouses: [], children: [], lines: line ? [{ text: line, label: 'On record', source: 'A page' }] : [] })
  const wed = (line: string, a: [string, string] = ['Amos', 'Tolliver'], b: [string, string] = ['Mary', 'Quill'], as = ['Grandfather', 'Grandmother']) => {
    const p = who('a', ...a, line, as[0]), w = who('b', ...b, '', as[1])
    return saysMarried({ site: { ...site, people: [p, w, who('c', 'Robert', 'Finch'), who('d', 'Charlotte', 'Finch')], relatives: [] } }, p, w)
  }
  const hers = (line: string) => wed(line, ['Mary', 'Quill'], ['Benjamin', 'Tolliver'], ['Grandmother', 'Grandfather'])
  for (const yes of ['He and his wife, Mary, sold a house on September 21.', 'His wife, Mary, signed with a mark.', 'The will also left his wife, Mary, a third of his land.', 'Amos and his wife Mary joined the church at Salem, Massachusetts.', 'In 1702 he and his second wife, Mary Quill, moved to New Haven, Connecticut.', 'He lived in Charlotte with his wife, Mary.', 'Amos’s will of October 9 names his wife, Mary.', 'He married Mary in 1702.', 'Mary and her husband, Amos, are on another page.']) assert.ok(wed(yes), yes)
  for (const yes of ['She and her husband, Benjamin, sold a house.', 'Her husband, Benjamin Tolliver, died first.', 'Benjamin’s will left his wife, Mary, the farm.']) assert.ok(hers(yes), yes)
  for (const no of [
    'Robert’s wife, Mary, lived next door.', 'He lived beside the wife of Mary’s brother.', 'He sold the field to Robert and his wife, Mary.', 'Robert left his wife, Mary, the farm.',
    'He worked for Robert. His wife, Mary, kept the shop.', 'His brother and his wife, Mary, came too.', 'He bought land from a neighbor and his wife, Mary.', 'His father’s second wife, Mary, raised him.',
    'His wife, Mary’s mother, came too.', 'His wife, Mary Finch, came too.', 'His wife, Ann, was Mary’s sister.', 'Obadiah and his wife, Mary, were on the next page.', 'His wife signed too. Mary is on the next line.',
  ]) assert.ok(!wed(no), no)
  // "Her" can't be him, and "his" can't be her.
  assert.ok(!hers('She worked for him and his wife, Benjamin.')); assert.ok(!wed('Her husband, Mary, is a slip of the pen.'))
})
test('two people who had children are husband and wife only when a line says so about the two of them', () => {
  const who = (id: string, first: string, last: string, more = {}) => ({ ...f.beside[0], id, name: { full: `${first} ${last}`, short: `${first} ${last}`, first, last, known: true }, relation: 'Grandparent', story: null, spouses: [], children: [], parents: [], lines: [], places: [], pictures: [], ...more }) as unknown as Person
  const kid = who('kid', 'Tom', 'Quill', { parents: [{ role: 'father', id: 'him' }, { role: 'mother', id: 'her' }] })
  const pair = (his: string, last = 'Quill', relation = 'Grandparent', hers = '') => { const line = (text: string) => (text ? [{ text, label: 'On record', year: 1850 }] : [])
    const him = who('him', 'Amos', 'Quill', { relation, spouses: ['her'], children: ['kid'], lines: line(his) }), her = who('her', 'Mary', last, { spouses: ['him'], children: ['kid'], lines: line(hers) })
    const g = buildFamily({ ...site, relatives: [...site.relatives, him, her, kid, who('x1', 'Ruth', 'Quill'), who('x2', 'Robert', 'Finch')] })
    const roles = [['him', 'her'], ['her', 'him']].map(([a, b]) => around(g, g.get(a)!).flat().find((r) => 'person' in r && r.person.id === b) as any).map((r) => /^(Husband|Wife|Spouse)$/.test(r?.role))
    assert.equal(roles[0], roles[1]); assert.equal(saysMarried(g, g.get('him')!, g.get('her')!) || saysMarried(g, g.get('her')!, g.get('him')!), roles[0]); return roles[0] }
  // They share a last name, and the line names only one of them, or somebody else who has it.
  for (const no of ['Amos Quill married in 1850.', 'Married Ruth Quill on May 8.', 'His sister Mary married Robert Finch.', 'Robert Finch married Mary Quill’s cousin.', 'Married Mary Finch on May 8.', '']) assert.ok(!pair(no), no)
  assert.ok(!pair('Married Ruth Hale on May 8.', 'Hale'), 'her sister isn’t her'); assert.ok(!pair('', 'Quill', 'Married to Ruth Quill'), 'nor is another wife')
  for (const yes of ['Married Mary Quill on May 8.', 'Married Mary on May 8.', 'He married Mary Quell in Salem.', 'After his father died, he married Mary.']) assert.ok(pair(yes), yes)
  // Only the clause that says it happened counts, and it has to name the other one.
  for (const no of ['Amos never married Mary Quill.', 'Never married Mary.', 'Amos did not marry Mary Quill.', 'He didn’t get married to Mary.', 'Amos wasn’t married to Mary Quill.', 'Engaged to Mary Quill in 1850.', 'Engaged to be married to Mary Quill.', 'He was engaged to Mary and married in 1850.',
    'Was to have married Mary Quill in May.', 'He may have married Mary.', 'There’s no record that he married Mary.', 'Nobody knows whether he married Mary Quill.', 'Mary never married Amos.', 'Amos and Mary never married.',
    'Married twice. Mary came first.', 'Married Ruth Finch. Mary was a neighbor.', 'Married Ruth Finch, a friend of Mary Quill.', 'Mary Quill saw him married to Ruth Finch.', 'Married in Salem, where Mary lived.', 'Robert Finch was married to Mary.', 'Robert Finch was married to Amos’s daughter Mary.', 'Ruth came home and married Amos, and Mary moved away.']) assert.ok(!pair(no), no)
  for (const yes of ['Amos never went to sea, and he married Mary in 1850.', 'He was engaged to Ruth Finch, but married Mary Quill.', 'Amos and Mary were married in Salem.', 'He and Mary married in 1850.', 'A minister married Amos and Mary.', 'Mary married Amos on May 8.', 'Married to Mary by November.', 'Married on May 8 in Salem to Mary Quill.', 'Married first to Mary.',
    'Living in Salem, Massachusetts, married to Mary, with Tom.', 'Married a Miss Quill, the town history says.', 'Married Rev. Mary L. Quill in Salem.', 'Two books say this is the Amos who married Mary.']) assert.ok(pair(yes), yes)
  assert.ok(pair('', 'Hale', 'Married to Mary Hale')); assert.ok(pair('', 'Hale', 'Grandparent', 'Named in her mother’s will as married to Amos Quill.'))
})
/** Somebody made up, for a family of a few */
const made = (id: string, first: string, last: string, more = {}) => ({ ...f.beside[0], id, name: { full: `${first} ${last}`.trim(), short: `${first} ${last}`.trim(), first, last, known: !!first }, relation: 'Ancestor', story: null, spouses: [], children: [], parents: [], lines: [], places: [], pictures: [], born: null, died: null, near: false, living: false, ...more }) as unknown as Person
const familyOf = (...relatives: Person[]) => buildFamily({ ...site, relatives: [...site.relatives, ...relatives] })
const rowsOf = (g: typeof f, id: string) => around(g, g.get(id)!).flat().map((r) => ('more' in r ? r.more : `${r.name}: ${r.role}`))
test('a record or a gravestone that says wife or husband makes a couple married, only when it joins the two', () => {
  const amos = made('a', 'Amos', 'Quill').name, mary = { ...made('b', 'Mary', 'Tolliver').name, full: 'Mary Philura Tolliver' }
  for (const yes of ['Ada, daughter of Amos Quill & Mary his wife, was born 17th.', '"Amos Quill and his wife, Mary", with children.', '"Amos Quill, wife Mary", with children.', 'MARY wife of AMOS QUILL, died March 13, 1865', 'PHILURA T. Wife of AMOS QUILL', 'Mary was married to Amos and had the children Tom and Ada.', 'AMOS [Q]UILL MAY 2-, 1801 FEB 12, 1882 MARY HIS WIFE FEB 28, 1804']) { assert.ok(recordWeds(yes, amos, mary), yes); assert.ok(recordWeds(yes, mary, amos), yes) }
  for (const no of ['Tom, son of Amos and Mary Quill.', 'Amos Quill. Mary, wife of Robert Finch.', 'Amos Quill, brother of Robert and his wife, Mary', 'Amos Quill and his wife, Ruth. Mary, daughter.', 'AMOS QUILL 1801 ROBERT FINCH 1802 MARY HIS WIFE', 'Mary was never married to Amos.', 'Mary was not the wife of Amos.', 'Mary did not get married to Amos.', 'Mary was engaged to Amos.', 'Mary, sister of the wife of Amos Quill', '']) assert.ok(!recordWeds(no, amos, mary), no)
  // The record is on the child's link to the two of them.
  const couple = (says?: string) => { const g = familyOf(made('him', 'Amos', 'Quill', { spouses: ['her'], children: ['kid'] }), made('her', 'Mary', 'Tolliver', { spouses: ['him'], children: ['kid'] }), made('kid', 'Tom', 'Quill', { parents: [{ role: 'father', id: 'him', says }, { role: 'mother', id: 'her' }] })); return [spouseWord(g, g.get('him')!, g.get('her')!), spouseWord(g, g.get('her')!, g.get('him')!)] }
  assert.deepEqual(couple('Tom, son of Amos Quill & Mary his wife'), ['Wife', 'Husband']); assert.deepEqual(couple('Tom, son of Amos and Mary'), ['', '']); assert.deepEqual(couple(), ['', ''])
})
test('a couple nothing proves has the dates first, so they can’t be read as the child’s', () => {
  const g = familyOf(made('him', 'Amos', 'Quill', { spouses: ['her'], children: ['kid'] }), made('her', 'Mary', 'Tolliver', { spouses: ['him'], children: ['kid'], born: { year: 1801, about: false, text: '1801' }, died: { year: 1882, about: false, text: '1882' } }), made('kid', 'Tom', 'Quill', { parents: [{ role: 'father', id: 'him' }, { role: 'mother', id: 'her' }] }), made('also', 'Mary', 'Tolliver')) // a second one, since dates are only there to tell two apart
  const row = rowsOf(g, 'him').find((r) => r.startsWith('Mary'))!
  assert.match(row, /^Mary Tolliver: .*1801.*1882.*, Tom’s mother$/)
})
test('a half-brother or a half-sister is called one', () => {
  const both = [{ role: 'father', id: 'dad' }, { role: 'mother', id: 'mum' }], one = [{ role: 'father', id: 'dad' }], kids = ['tom', 'ada', 'ben', 'eve']
  const g = familyOf(made('dad', 'Amos', 'Quill', { children: kids }), made('mum', 'Mary', 'Tolliver', { children: ['tom', 'ada'] }), made('tom', 'Tom', 'Quill', { parents: both }), made('ada', 'Ada', 'Quill', { parents: both, relation: 'A sister of Tom Quill' }),
    made('ben', 'Ben', 'Quill', { parents: one, relation: 'A half-brother of Tom Quill' }), made('eve', 'Eve', 'Quill', { parents: one, relation: 'A half-sister of Tom Quill' }))
  const say = (a: string, b: string) => siblingWord(g, g.get(a)!, g.get(b)!)
  assert.equal(say('tom', 'ada'), 'Sister'); assert.equal(say('tom', 'ben'), 'Half-brother'); assert.equal(say('tom', 'eve'), 'Half-sister')
  // His full sister is half to them too, and the two halves are plain to each other.
  assert.equal(say('ada', 'ben'), 'Half-brother'); assert.equal(say('ben', 'ada'), 'Half-sister'); assert.equal(say('ben', 'eve'), 'Sister')
  // Two mothers who are both known say it by themselves. One who isn't says nothing.
  const h = familyOf(made('dad', 'Amos', 'Quill', { children: ['tom', 'sam', 'joe'] }), made('mum', 'Mary', 'Tolliver', { children: ['tom'] }), made('ma', 'Ruth', 'Hale', { children: ['sam'] }), made('tom', 'Tom', 'Quill', { parents: both }), made('sam', 'Sam', 'Quill', { parents: [one[0], { role: 'mother', id: 'ma' }], relation: 'A brother' }), made('joe', 'Joe', 'Quill', { parents: one, relation: 'A brother' }))
  assert.equal(siblingWord(h, h.get('tom')!, h.get('sam')!), 'Half-brother'); assert.equal(siblingWord(h, h.get('tom')!, h.get('joe')!), 'Brother')
  // In a big family they fold on a line of their own.
  const many = (n: number, half: boolean) => Array.from({ length: n }, (_, i) => made(`${half ? 'h' : 'k'}${i}`, `${half ? 'Hal' : 'Kit'}${'abcdefgh'[i]}`, 'Quill', { parents: half ? one : both, relation: `A ${half ? 'half-' : ''}brother of Tom Quill` })), all = [...many(4, false), ...many(3, true)]
  const big = familyOf(made('dad', 'Amos', 'Quill', { children: ['tom', ...all.map((x) => x.id)] }), made('mum', 'Mary', 'Tolliver'), made('tom', 'Tom', 'Quill', { parents: both }), ...all)
  const folds = around(big, big.get('tom')!).flat().flatMap((r) => ('more' in r ? [r.more] : [])); assert.deepEqual(folds, ['4 Brothers', '3 Half-Brothers'])
})
test('the family’s own words for a husband or a wife win, and a file without them reads as before', () => {
  const file = (more = {}) => ({ id: 'him', relation: 'Grandfather', name: { full: 'Amos Quill', short: 'Amos Quill', first: 'Amos', last: 'Quill', known: true }, parents: [], spouses: ['w1', 'w2'], children: [], lines: [], ...more })
  assert.ok(!('spouseSays' in cleanPerson(file()))); assert.ok(!('spouseSays' in cleanPerson(file({ spouseSays: {} }))))
  assert.deepEqual(cleanPerson(file({ spouseSays: { w1: 'First wife', w2: ' Wife ', gone: 'Wife' } })).spouseSays, { w1: 'First wife', w2: 'Wife' })
  assert.deepEqual(cleanPerson(file({ spouseSays: { w1: 'First wife', w2: '' } })).spouseSays, { w1: 'First wife' })
  const g = (more = {}, line = '') => familyOf({ ...made('him', 'Amos', 'Quill'), ...fit(file(more)), lines: line ? [{ text: line, label: 'On record', source: '', year: null }] : [] } as Person, made('w1', '', '', { spouses: ['him'] }), made('w2', 'Mary', 'Tolliver', { spouses: ['him'], relation: 'Grandmother' }))
  const said = g({ spouseSays: { w1: 'First wife', w2: 'Second wife' } }), him = said.get('him')!
  assert.deepEqual(['w1', 'w2'].map((id) => spouseWord(said, him, said.get(id)!)), ['First wife', 'Second wife'])
  assert.ok(rowsOf(said, 'him').some((r) => r === 'Mary Tolliver: Second wife'), rowsOf(said, 'him').join(' | '))
  assert.equal(nameFor(said, said.get('w1')!), 'First wife of Amos Quill'); assert.equal(spouseWord(said, said.get('w2')!, him), 'Husband')
  // And where somebody is "Married to" them: search, Everyone, the Tree and the top of their own page all read this.
  const beside = familyOf({ ...made('him', 'Amos', 'Quill', { relation: 'Grandfather', spouses: ['w1', 'w2'] }), spouseSays: { w1: 'First wife' } } as Person, made('w1', 'Ruth', 'Hale', { relation: 'Married to Amos Quill', spouses: ['him'] }), made('w2', 'Mary', 'Tolliver', { relation: 'Married to Amos Quill', spouses: ['him'] }))
  assert.deepEqual(['w1', 'w2'].map((id) => kinWord(beside, beside.get(id)!)), ['First wife of Amos Quill', 'Married to Amos Quill']); assert.equal(kin(beside, beside.get('w1')!), 'First wife of Amos Quill')
  assert.equal(search(buildIndex(beside), 'first wife')[0]?.person.id, 'w1')
  // One of the two has words, and the other goes on needing a line that says so.
  const half = g({ spouseSays: { w1: 'First wife' } }); assert.equal(spouseWord(half, half.get('him')!, half.get('w2')!), '')
  const wed = g({ spouseSays: { w1: 'First wife' } }, 'Married Mary Tolliver on May 8.'); assert.equal(spouseWord(wed, wed.get('him')!, wed.get('w2')!), 'Wife')
  const old = g({}, 'Married Mary Tolliver on May 8.'); assert.equal(spouseWord(old, old.get('him')!, old.get('w2')!), 'Wife'); assert.equal(spouseWord(old, old.get('him')!, old.get('w1')!), '')
  // Words that say they never married don't make the other one a husband.
  const never = g({ spouseSays: { w2: 'Never married' } }, 'Married Mary Tolliver on May 8.'); assert.equal(spouseWord(never, never.get('w2')!, never.get('him')!), '')
})
test('what the family knows first-hand puts no doubt after a passage', () => {
  const x = (label: Label, source = 'A page') => ({ label, source }), known = x('Family story', 'The family knows this first-hand')
  assert.equal(doubtIn([x('On record'), known]), null); assert.equal(doubtIn([known, known, x('Probably')]), 'Probably')
  assert.equal(doubtIn([x('Family story', 'The family tree'), x('On record')]), 'Family story'); assert.equal(doubtIn([x('On record')]), null)
})
test('the links to a census’s pages say each year once', () => {
  const said = (year: number, ...titles: string[]) => pagesSaid({ year, pages: titles.map((title) => ({ title })) })
  assert.deepEqual(said(1830, 'The 1830 census', 'The 1830 census, the next page', 'The 1840 census', 'The 1840 census, the next page'), ['See the 1830 Page', 'The Next Page', 'See the 1840 Page', 'The Next Page'])
  assert.deepEqual(said(1850, 'The 1850 census', 'The 1850 census, the next page'), ['See the 1850 Page', 'The Next Page'])
  assert.deepEqual(said(1850, 'The 1850 census', 'The 1850 census, the next page', 'The 1850 census, the next page'), ['See the 1850 Page', 'Page 2', 'Page 3']); assert.deepEqual(said(1790, 'A page'), ['See the 1790 Page'])
})
test('a son or a daughter is named by a parent, even when a brother has the father’s name', () => {
  for (const p of [...f.people, ...f.beside]) if (/^an? (son|daughter|child) of /i.test(p.relation)) { const to = namedIn(f, p); if (to) assert.ok(p.parents.some((q) => q.id === to.id), `${p.id} is headed as a child of ${to.id}`) }
  const who = (id: string, first: string, more = {}) => ({ ...f.beside[0], id, name: { full: `${first} Quill`, short: `${first} Quill`, first, last: 'Quill', known: true }, relation: 'Somebody', spouses: [], children: [], parents: [], ...more }) as unknown as Person
  const of = (id: string) => [{ role: 'father', id }], dad = who('dad', 'Amos', { children: ['amos', 'lucy'] }), son = who('amos', 'Amos', { parents: of('dad') }), lucy = who('lucy', 'Lucy', { relation: 'A daughter of Amos Quill', parents: of('dad') })
  const g = buildFamily({ ...site, relatives: [...site.relatives, son, dad, lucy] })
  assert.equal(namedIn(g, g.get('lucy')!)?.id, 'dad')
})
test('small words: where a record is kept, a date that’s already a guess, and one period', () => {
  assert.deepEqual(['Not held', 'Printed book, not opened', 'Printed book; no original named', undefined, 'Printed book', 'The town hall'].map(keptAt), ['', '', '', '', 'Printed book', 'Kept at: The town hall'])
  const old = { ...f.people.find((p) => p.back === 4) ?? f.people.at(-1)!, living: false, near: false, born: { year: 1590, about: true, text: 'by about 1590', label: 'Probably' }, died: { year: 1665, about: true, text: 'about 1665', label: 'On record' } } as Person
  assert.deepEqual(yearsOf(old), { years: 'About 1590 to about 1665', label: '' })
  assert.deepEqual(['He sold it', 'He sold it.', 'She said “no”', 'She said “no.”', 'Is it?'].map(oneStop), ['He sold it.', 'He sold it.', 'She said “no.”', 'She said “no.”', 'Is it?'])
})
test('a month and a year are never read as a day, and "before June" stays before', () => {
  const at = (text: string, year: number): any => ({ text, year, about: /about/.test(text), label: 'On record' })
  const said = (born: any, died: any = null) => { const { dated } = lifeInOrder({ id: 'x', name: { full: 'Ann Merrow', short: 'Ann Merrow', first: 'Ann', last: 'Merrow', known: true }, born, died, lines: [], places: [], parents: [], spouses: [], children: [], pictures: [], living: false, relation: '' } as any); return dated.map((m) => `${m.when}: ${m.text}`) }
  assert.deepEqual(said(at('May 1902', 1902), at('November 1986', 1986)), ['1902: Born in May.', '1986: Died in November.'])
  assert.deepEqual(said(at('May 19, 1902', 1902), at('November 8, 1986', 1986)), ['1902: Born May 19.', '1986: Died November 8.'])
  assert.deepEqual(said(at('before June 1690', 1690), at('after July 1745', 1745)), ['before 1690: Born before June.', 'after 1745: Died after July.'])
  assert.deepEqual(said(at('about August 1771', 1771)), ['about 1771: Born about August.'])
  assert.deepEqual(said(at('baptized May 1623', 1623)), ['1623: Born, baptized in May.'])
})

test('whoever hears the map is told who stands closest: first the middle person, then theirs, by name', () => {
  const said = closestSay(f), names = [...said.matchAll(/\b[A-Z][a-z]+\b/g)].map((x) => x[0]).filter((x) => !['Closest', 'Lines'].includes(x))
  const me = f.get('you')!, up = (p: Person) => p.parents.flatMap((q) => f.get(q.id) ?? [])
  assert.equal(names[0], middleName(f)); for (const p of [...up(me), ...up(me).flatMap(up)]) if (firstName(p)) assert.ok(names.includes(firstName(p)), p.id)
  assert.match(said, /, and [A-Z][a-z]+\. Lines lead from them back/); assert.equal(closestSay({ get: () => undefined, children: () => [] } as never), '')
})
test('only the made-up family is called made up, never the real one', () => {
  assert.equal(madeUpSay(site), 'The Merrows are a made-up family.')
  for (const madeUp of [false, undefined, null, 'no', 0]) assert.equal(madeUpSay({ title: 'The Deweys', madeUp } as never), '')
  const src = new URL('../app/', import.meta.url), says = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((x) => /\.(tsx?|js|html)$/.test(x) && x !== 'design.html' && /made-up family\./.test(readFileSync(new URL(x, src), 'utf8')))
  assert.deepEqual(says, ['src/data/words.ts'], 'and the words are in one place'); assert.ok(readFileSync(new URL('src/app.tsx', src), 'utf8').includes('f.site.madeUp && <p class="made-up'))
})

test('a heading knows how wide its longest word is, so no word has to break', () => {
  assert.equal(longest('Celia Merrow'), longest('Merrow')); assert.ok(longest('Celia Merrowsdatter') > longest('Celia Merrow'))
  assert.equal(longest(''), 1); assert.equal(longest('Merrow-Celia'), longest('Merrow')); assert.ok(longest('Wm') > longest('Il'))
})
