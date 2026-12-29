import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { buildFamily, suggestions } from '../app/src/data/family.ts'
import { buildIndex, matched, nearest, search } from '../app/src/data/search.ts'
import type { Person, Site } from '../app/src/data/types.ts'
// @ts-expect-error a plain script
import { split } from '../tools/site/split.mjs'
// @ts-expect-error a plain script
import { cleanPerson } from '../tools/site/pack.mjs'

// Find Someone, over the made-up Merrows and a few more made-up people beside them.
const raw = JSON.parse(readFileSync(new URL('../samples/family.json', import.meta.url), 'utf8'))
const fit = (p: unknown): Person => ({ ...cleanPerson(p), pictures: [] })
const base = { format: 1, title: 'The Merrows', madeUp: true, hosted: false, made: '', people: raw.people.map(fit), relatives: raw.relatives.map(fit), landings: {}, parts: { flight: null, landing: null } } as Site
const made = (id: string, full: string, relation: string, more = {}): Person => { const w = full.split(' '); return fit({ id, back: null, relation, name: { full, short: w.length > 2 ? `${w[0]} ${w.at(-1)}` : full, first: w[0], last: w.at(-1), known: true }, parents: [], spouses: [], children: [], places: [], lines: [], ...more }) }
const indexOf = (...more: Person[]) => buildIndex(buildFamily({ ...base, relatives: [...base.relatives, ...more] }))
const ids = (index: ReturnType<typeof indexOf>, q: string, limit = 9999) => search(index, q, limit).map((h) => h.person.id)

const index = indexOf(
  made('torvald', 'Torvald Nordahl Bjørkås', 'Second cousin'), made('ase', 'Åse Sæther', 'A sister of Torvald Bjørkås'), made('zelda', 'Zelda Quimby Farrow', 'First cousin'),
  made('ida', 'Ida Farrow', '3rd great-aunt'), made('elias', 'Elias Farrow', 'Second cousin'), made('nikos', 'Νίκος Φάρος', 'First cousin'),
)

test('a full name finds one person, in any order, in small letters or capitals', () => {
  for (const q of ['Zelda Farrow', 'farrow zelda', 'ZELDA FARROW', '  Zelda   Farrow ', 'Zelda Quimby Farrow']) assert.deepEqual(ids(index, q), ['zelda'], q)
})
test('part of a name finds everybody it starts', () => {
  assert.deepEqual(ids(index, 'farr').sort(), ['elias', 'ida', 'zelda']); assert.deepEqual(ids(index, 'zel far'), ['zelda']); assert.deepEqual(ids(index, 'ida f'), ['ida'])
  // A middle name finds them too, and asks for the whole name, so what matched can be seen.
  const [hit] = search(index, 'quimby'); assert.equal(hit.person.id, 'zelda'); assert.ok(hit.whole); assert.ok(!search(index, 'zelda')[0].whole)
  assert.deepEqual(matched('Zelda Farrow', 'zel'), ['', 'Zel', 'da Farrow'])
  // The end of a name isn't the start of one.
  assert.deepEqual(ids(index, 'arrow'), [])
})
test('somebody the family enslaved is found by name, on the page that names them', () => {
  const named = indexOf(made('amos', 'Amos Farrow', '3rd great-uncle', { enslaved: [{ name: 'Silas', says: 'enslaved Silas' }, { name: 'Juno', says: 'enslaved Juno' }] }))
  for (const [q, say] of [['Silas', 'enslaved Silas'], ['juno', 'enslaved Juno'], ['sila', 'enslaved Silas']]) { const [hit] = search(named, q); assert.equal(hit?.person.id, 'amos', q); assert.equal(hit.also, say) }
  assert.equal(search(named, 'amos')[0].also, '')
})
test('another way a name is written finds them, and the row says so', () => {
  const written = indexOf(made('cath', 'Catherine Farrow', '9th great-grandmother', { spelled: ['Katrin Farrough'] }))
  for (const q of ['katrin', 'Katrin Farrow', 'Katrin Farrough']) { const [hit] = search(written, q); assert.equal(hit?.person.id, 'cath', q); assert.equal(hit.also, 'also written Katrin Farrough') }
  assert.equal(search(written, 'catherine')[0].also, '')
})
test('Norwegian letters are found typed plainly, and typed as they are', () => {
  for (const q of ['bjorkas', 'Bjørkås', 'BJØRKÅS', 'bjørkas']) assert.equal(ids(index, q)[0], 'torvald', q)
  for (const q of ['ase saether', 'Åse Sæther', 'åse', 'saeth']) assert.equal(ids(index, q)[0], 'ase', q)
  assert.deepEqual(matched('Åse Sæther', 'saet'), ['Åse ', 'Sæt', 'her'])
  // Å typed as a letter and a ring looks the same and is found the same.
  assert.equal(ids(index, 'A\u030ase')[0], 'ase')
})
test('a name in another alphabet is found', () => {
  assert.equal(ids(index, 'Νίκος')[0], 'nikos'); assert.equal(ids(index, 'φαρος')[0], 'nikos')
})
test('more than 300 people with one name are all found, closest first', () => {
  const many = indexOf(...Array.from({ length: 450 }, (_, i) => made(`w${i}`, `Wendell${i} Oakhurst`, 'A cousin of Zelda Farrow')), made('sis', 'Willa Oakhurst', 'Sister'))
  const all = ids(many, 'oakhurst', Infinity); assert.equal(all.length, 451); assert.equal(new Set(all).size, 451); assert.equal(all[0], 'sis')
  assert.equal(ids(many, 'oakhurst', 6).length, 6)
})
test('nothing found is nothing, and a near miss says which name it was near', () => {
  for (const q of ['xqzvw', 'Zelda Xqzvw', '', '   ', '…', '-']) assert.deepEqual(ids(index, q), [], q)
  assert.equal(nearest(index, 'xqzvwk'), null)
  assert.equal(nearest(index, 'Torwalt'), 'Torvald')
})
test('a relation finds everybody it fits, and nobody else', () => {
  assert.deepEqual(ids(index, 'second cousin').sort(), index.filter((e) => /\bsecond cousin\b/i.test(e.person.relation)).map((e) => e.person.id).sort())
  for (const id of ['torvald', 'elias']) assert.ok(ids(index, 'second cousin').includes(id)); for (const id of ['zelda', 'nikos', 'ida']) assert.ok(!ids(index, 'second cousin').includes(id), id)
  assert.deepEqual(ids(index, 'elias second cousin'), ['elias'])
  // A short count, like 3rd, is part of the relation too.
  assert.equal(ids(index, '3rd great-aunt')[0], 'ida'); assert.ok(ids(index, '3rd great-grandmother').length); assert.ok(search(index, '3rd great-grandmother', 9999).every((h) => /3rd great-grandmother/i.test(h.person.relation) || h.person.back === 5))
})

test('desktop suggestions travel only in the first download and leave search and phone order alone', () => {
  const plain = buildFamily(base), selected = plain.shown.filter((p) => p.name.known).slice(0, 10).reverse()
  const order = selected.map((p) => p.id)
  const portrait = (p: Person) => ({ ...p, pictures: [{ kind: 'Photo', face: [{ w: 80, src: 'sample.webp' }], people: [p.id] }] })
  const site = { ...base, people: base.people.map(portrait), relatives: base.relatives.map(portrait) }
  const { first, rest } = split(site, order), f = buildFamily(first)
  assert.deepEqual(suggestions(f, false).map((p) => p.id), order)
  assert.deepEqual(suggestions(f, true).map((p) => p.id), suggestions(plain, true).map((p) => p.id))
  assert.deepEqual(f.shown.map((p) => p.id), plain.shown.map((p) => p.id))
  assert.deepEqual(ids(buildIndex(f), 'Merrow'), ids(buildIndex(plain), 'Merrow'))
  assert.equal(split(site).first.desktopSuggestions, undefined)
  assert.deepEqual(rest, split(site).rest)
  for (const invalid of [order.slice(1), ['you', ...order.slice(1)], ['missing', ...order.slice(1)], [order[1], ...order.slice(1)], selected]) {
    assert.throws(() => split(site, invalid), /[Dd]esktop/)
  }
  assert.throws(() => split(base, order), /portrait/)
  const pic = site.people.find((p) => p.id === order[0])!.pictures[0]
  pic.people.push(order[1])
  assert.throws(() => split(site, order), /portrait/)
})
