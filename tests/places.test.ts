import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { buildFamily } from '../app/src/data/family.ts'
import type { Person, Site, Spot } from '../app/src/data/types.ts'
import { areaFor, countPlaces, during, inOrder, km, leaders, NO_ATLAS, type Atlas } from '../app/src/views/places/count.ts'
// @ts-expect-error a plain script
import { cleanPerson } from '../tools/site/pack.mjs'

const read = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'))
const raw = read('../samples/family.json'), sampleAtlas: Atlas = read('../samples/views/places/atlas.json')
const fit = (p: unknown): Person => ({ ...cleanPerson(p), pictures: [] })
const merrows = buildFamily({ format: 1, title: 'The Merrows', madeUp: true, hosted: false, made: '', people: raw.people.map(fit), relatives: raw.relatives.map(fit), landings: {}, show: [], parts: { flight: null, landing: null } } as Site)

const spot = (kind: Spot['kind'], year: number | null, name: string, close: Spot['close'] = 'town', lat: number | null = 10, lon: number | null = 20): Spot => ({ kind, year, until: null, about: false, name, close, lat, lon })
const person = (id: string, ...places: Spot[]) => ({ id, places, born: null } as unknown as Person)
const count = (atlas: Atlas, ...people: Person[]) => countPlaces({ shown: people, get: (id) => people.find((p) => p.id === id) }, atlas)
// A made-up valley: farms the file knows only by their parish, beside a town it knows exactly.
const valley: Atlas = {
  areas: [
    { id: 'isle', name: 'The Isle', country: 'Norland', is: ['Farholm, Westmark, Norland'] },
    { id: 'westmark', name: 'Westmark', country: 'Norland', is: ['Westmark, Norland'], close: ['region'], wide: true },
    { id: 'dale', name: 'The Dale', country: 'Norland', ends: ['Westmark, Norland'], within: [10, 20, 30] },
    { id: 'norland', name: 'Norland', country: 'Norland', ends: ['Norland'], wide: true },
  ],
  parts: [{ area: 'dale', id: 'church', name: 'Churchtown', at: [10.1, 20.1], around: true, same: [[10.5, 20.5]] }], voyages: [],
}

test('somebody born, living and buried in one district counts once there', () => {
  const got = count(NO_ATLAS, person('a', spot('born', 1800, 'Ada, Ohio'), spot('home', 1830, 'Stark County, Ohio', 'county'), spot('buried', null, 'Ada, Ohio')))
  assert.equal(got.areas.length, 1)
  assert.equal(got.areas[0].stays.length, 1)
  assert.deepEqual([got.areas[0].from, got.areas[0].to], [1800, 1830])
})
test('a place is its state or its country until the atlas has a better name', () => {
  assert.deepEqual(areaFor(NO_ATLAS, spot('born', 1, 'Ada, Ohio')), { id: 'ohio', name: 'Ohio', country: 'America' })
  assert.deepEqual(areaFor(NO_ATLAS, spot('born', 1, 'Ludlow, Shropshire, England')), { id: 'england', name: 'England', country: 'England' })
  assert.equal(areaFor(valley, spot('born', 1, 'Oldfarm, Westmark, Norland', 'county')).id, 'dale')
  assert.equal(areaFor(valley, spot('born', 1, 'Farholm, Westmark, Norland', 'region')).id, 'isle')
  assert.equal(areaFor(valley, spot('born', 1, 'Notwestmark, Norland', 'region')).id, 'norland', 'a name has to end at a comma')
})
test('a farm known only by its parish or district still counts', () => {
  const got = count(valley,
    person('town', spot('born', 1700, 'Bigtown, Westmark, Norland')),
    person('near', spot('born', 1700, 'Hillfarm, Westmark, Norland', 'near')),
    person('parish', spot('born', 1700, 'Oldfarm, Westmark, Norland', 'county', 10.5, 20.5)),
    person('district', spot('born', 1700, 'Lostfarm, Westmark, Norland', 'region', 11, 21)))
  const dale = got.byId.get('dale')!
  assert.equal(dale.stays.length, 4)
  // The town gives the farm beside it its spot. The parish is "around", and the last one gets no spot at all.
  assert.deepEqual(dale.parts.map((p) => [p.name, p.around, p.stays.length]), [['Bigtown', false, 2], ['Churchtown', true, 1]])
})
test('only a town can be measured, since a county’s middle says nothing about where in it somebody lived', () => {
  assert.equal(areaFor(valley, spot('born', 1, 'Elsewhere', 'town')).id, 'dale')
  assert.equal(areaFor(valley, spot('born', 1, 'Elsewhere', 'county')).id, 'elsewhere')
})
test('a whole country holds only the people with nowhere better in it', () => {
  const got = count(valley,
    person('both', spot('born', 1700, 'Norland', null, null, null), spot('died', 1750, 'Bigtown, Westmark, Norland')),
    person('vague', spot('born', 1700, 'Norland', null, null, null)),
    person('left', spot('born', 1700, 'Westmark, Norland', 'region'), spot('died', 1750, 'Ada, Ohio')))
  assert.deepEqual(got.byId.get('norland')!.stays.map((s) => s.person.id), ['vague'])
  assert.deepEqual(got.byId.get('westmark')!.stays.map((s) => s.person.id), ['left'])
  assert.ok(!leaders(got).some((a) => a.wide))
})
test('two towns with one name stay two', () => {
  const got = count({ ...NO_ATLAS, areas: [{ id: 'east', name: 'The East', country: 'America', ends: ['Maine', 'Vermont'] }] },
    person('a', spot('born', 1800, 'Newport, Maine', 'town', 44, -69)), person('b', spot('born', 1800, 'Newport, Vermont', 'town', 45, -72)))
  assert.equal(got.areas[0].parts.length, 2)
})
test('where they went next is the next district, never one we can’t put in order', () => {
  const moved = person('a', spot('died', 1870, 'Reno, Nevada'), spot('home', null, 'Waco, Texas'), spot('born', 1800, 'Ada, Ohio'), spot('home', 1830, 'Lima, Ohio'), spot('buried', null, 'Bend, Oregon'))
  assert.deepEqual(inOrder(moved.places).map((s) => s.name), ['Ada, Ohio', 'Lima, Ohio', 'Reno, Nevada', 'Bend, Oregon'])
  const got = count(NO_ATLAS, moved), next = (id: string) => got.byId.get(id)!.stays[0].next
  assert.deepEqual(next('ohio'), { area: 'nevada', year: 1870, kind: 'died' })
  assert.deepEqual(next('nevada'), { area: 'oregon', year: null, kind: 'buried' })
  assert.equal(next('texas'), null)
  assert.equal(next('oregon'), null)
})
test('a long gap splits the years, and nobody is put in a year we don’t know', () => {
  const got = count(NO_ATLAS, person('a', spot('born', 1700, 'Ada, Ohio'), spot('died', 1740, 'Ada, Ohio')), person('b', spot('home', 1990, 'Ada, Ohio')), person('c', spot('born', null, 'Ada, Ohio')))
  const ohio = got.areas[0]
  assert.deepEqual(ohio.runs, [[1700, 1740], [1990, 1990]])
  assert.deepEqual(during(ohio.stays, 1720, 1730).map((s) => s.person.id), ['a'])
  assert.deepEqual(during(ohio.stays, 1741, 1989), [])
  assert.equal(ohio.stays.length, 3)
})
test('the places that lead never split a tie', () => {
  const at = (n: number, state: string) => Array.from({ length: n }, (_, i) => person(`${state}${i}`, spot('born', 1800, `Ada, ${state}`)))
  const got = count(NO_ATLAS, ...at(4, 'Ohio'), ...at(3, 'Iowa'), ...at(3, 'Utah'), ...at(1, 'Maine'))
  assert.deepEqual(leaders(got, 2).map((a) => a.name), ['Ohio'])
  assert.deepEqual(leaders(got).map((a) => a.name), ['Ohio', 'Iowa', 'Utah'], 'one person isn’t a place that leads')
})
test('everybody in the made-up family with a place is counted, and once in each district', () => {
  for (const atlas of [NO_ATLAS, sampleAtlas]) {
    const got = countPlaces(merrows, atlas), seen = new Set(got.areas.flatMap((a) => a.stays.map((s) => s.person.id)))
    assert.equal(seen.size, got.placed)
    assert.ok(got.placed > 100)
    for (const a of got.areas) {
      assert.equal(new Set(a.stays.map((s) => s.person.id)).size, a.stays.length, a.name)
      for (const p of a.parts) assert.ok(p.stays.length <= a.stays.length)
      for (const s of a.stays) assert.ok(!s.next || (s.next.area !== a.id && got.byId.has(s.next.area)))
    }
  }
})
test('distance is in kilometers', () => assert.ok(Math.abs(km(51.5, 0, 48.85, 2.35) - 340) < 10))
