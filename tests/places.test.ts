import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { buildFamily } from '../app/src/data/family.ts'
import type { Person, Site, Spot } from '../app/src/data/types.ts'
import { areaFor, countPlaces, during, inOrder, inTurn, km, leaders, NO_ATLAS, type Atlas } from '../app/src/views/places/count.ts'
import type { Move } from '../app/src/views/places/files.ts'
import { type Dot, fitFor, lay, leanFor, type Own, whole } from '../app/src/views/places/lay.ts'
import { aboard, afterName, cantPlace, leaving, nearest, nextSay, opening, sailings, shipShown, shipsSay, shotParts, whoSay, yearsBrief, yearsSay } from '../app/src/views/places/say.ts'
import { offered } from '../app/src/data/search.ts'
// @ts-expect-error a plain script
import { ashore, shipsAshore } from '../tools/places/water.mjs'
// @ts-expect-error a plain script
import { cleanPerson } from '../tools/site/pack.mjs'

const read = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'))
const raw = read('../samples/family.json'), sampleAtlas: Atlas = read('../samples/views/places/atlas.json')
const fit = (p: unknown): Person => ({ ...cleanPerson(p), pictures: [] })
const merrows = buildFamily({ format: 1, title: 'The Merrows', madeUp: true, hosted: false, made: '', people: raw.people.map(fit), relatives: raw.relatives.map(fit), landings: {}, parts: { flight: null, landing: null } } as Site)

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
test('a place with a picture leads before a bigger one without, and the one to read first opens the list', () => {
  const at = (n: number, state: string) => Array.from({ length: n }, (_, i) => person(`${state}${i}`, spot('born', 1800, `Ada, ${state}`)))
  const rule = (state: string) => ({ id: state.toLowerCase(), name: state, country: 'America', ends: [state], pictures: [{ id: 'a' }] })
  const got = count({ ...NO_ATLAS, areas: [rule('Iowa'), rule('Utah')], first: 'utah' }, ...at(5, 'Ohio'), ...at(3, 'Iowa'), ...at(2, 'Utah'))
  assert.deepEqual(leaders(got, 2).map((a) => a.name), ['Iowa', 'Utah'])
  assert.deepEqual(leaders(got, 3).map((a) => a.name), ['Ohio', 'Iowa', 'Utah'])
  assert.equal(inTurn(got)[0].name, 'Utah')
})
test('a county is never drawn as a town, even when the file says it’s one', () => {
  const got = count(NO_ATLAS, person('a', spot('home', 1800, 'Stark County, Ohio')), person('b', spot('home', 1800, 'Ada, Ohio', 'town', 40, -83)))
  assert.deepEqual(got.areas[0].parts.map((p) => [p.name, p.around]), [['Ada', false], ['Stark County', true]])
})
test('the biggest place comes first, and the rest from the oldest', () => {
  const at = (n: number, state: string, year: number | null) => Array.from({ length: n }, (_, i) => person(`${state}${i}`, spot('born', year, `Ada, ${state}`)))
  const got = count(NO_ATLAS, ...at(5, 'Ohio', 1850), ...at(4, 'Iowa', 1900), ...at(3, 'Utah', null), ...at(2, 'Maine', 1650))
  assert.deepEqual(inTurn(got).map((a) => a.name), ['Ohio', 'Maine', 'Iowa', 'Utah'])
  assert.deepEqual(inTurn(count(NO_ATLAS)), [])
})
const move = (from: string, to: string, ...people: string[]): Move => ({ from, to, words: `${from} to ${to}`, label: 'On record', people })
test('a checked move with a stop on the way is told once, with the stop and the end', () => {
  const life = [spot('born', 1900, 'Ada, Ohio'), spot('home', 1920, 'Beloit, Iowa'), spot('died', 1950, 'Provo, Utah')], got = count(NO_ATLAS, person('a', ...life), person('b', ...life))
  const [one, ...more] = leaving(got, NO_ATLAS, [move('Ada, Ohio', 'Provo, Utah', 'a', 'b')], 'ohio', null, got.byId.get('ohio')!.stays)
  assert.equal(more.length, 0, 'two who left together are one entry')
  assert.deepEqual([one.who.map((s) => s.person.id), one.to], [['a', 'b'], [['iowa'], ['utah']]])
})
test('a move whose stop the family file doesn’t have still shows, and leads to the end', () => {
  const got = count(NO_ATLAS, person('a', spot('born', 1900, 'Ada, Ohio'), spot('died', 1950, 'Provo, Utah')))
  assert.deepEqual(leaving(got, NO_ATLAS, [move('Ada, Ohio', 'Beloit, Iowa', 'a')], 'ohio', null, got.byId.get('ohio')!.stays)[0].to, [['iowa']])
})
test('the moves we can tell come before the ones known only by where somebody was next', () => {
  const life = [spot('born', 1800, 'Ada, Ohio'), spot('died', 1850, 'Beloit, Iowa')], later = [spot('born', 1900, 'Ada, Ohio'), spot('died', 1950, 'Provo, Utah')], got = count(NO_ATLAS, person('early', ...life), person('late', ...later))
  assert.deepEqual(leaving(got, NO_ATLAS, [move('Ada, Ohio', 'Provo, Utah', 'late')], 'ohio', null, got.byId.get('ohio')!.stays).map((l) => l.who[0].person.id), ['late', 'early'])
})
test('a move inside one district belongs to the town, and nobody else gets it', () => {
  const got = count(NO_ATLAS, person('a', spot('born', 1900, 'Ada, Ohio', 'town', 40, -83), spot('died', 1950, 'Lima, Ohio', 'town', 41, -84)), person('b', spot('born', 1900, 'Ada, Ohio', 'town', 40, -83))), ohio = got.byId.get('ohio')!, moves = [move('Ada, Ohio', 'Lima, Ohio', 'a')]
  assert.deepEqual(leaving(got, NO_ATLAS, moves, 'ohio', null, ohio.stays), [])
  const ada = ohio.parts.find((p) => p.name === 'Ada')!, lima = ohio.parts.find((p) => p.name === 'Lima')!
  assert.deepEqual(leaving(got, NO_ATLAS, moves, 'ohio', ada.id, ada.stays).map((l) => [l.who[0].person.id, l.to]), [['a', [['ohio', lima.id]]]])
  assert.deepEqual(leaving(got, NO_ATLAS, moves, 'ohio', lima.id, lima.stays), [])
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
test('two towns with one name in the same area each say their state', () => {
  const both: Atlas = { areas: [{ id: 'coast', name: 'The Coast', country: 'United States', ends: ['Ohio', 'Iowa'] }], parts: [], voyages: [] }
  const got = count(both, person('a', spot('home', 1700, 'Ada, Ohio', 'town', 10, 20)), person('b', spot('home', 1710, 'Ada, Iowa', 'town', 12, 25)), person('c', spot('home', 1720, 'Bell, Iowa', 'town', 13, 26)))
  assert.deepEqual(got.byId.get('coast')!.parts.map((p) => p.name).sort(), ['Ada, Iowa', 'Ada, Ohio', 'Bell'])
})
test('a name leans a little to clear a control, and stays put when that isn’t enough', () => {
  const mark = { x: 100, y: 50, r: 20, w: 60, h: 40, lean: -3 }
  assert.equal(leanFor(mark, []), -3)
  assert.equal(leanFor(mark, [[120, 0, 160, 200]]), -11)
  assert.equal(leanFor(mark, [[100, 0, 160, 200]]), -3)
  assert.equal(leanFor(mark, [[120, 0, 160, 40]]), -3)
  // Its name starts at 67, so it leans in to start at 80, and doesn't try when the edge is too far.
  assert.equal(leanFor(mark, [], 80), 10); assert.equal(leanFor(mark, [], 60), -3); assert.equal(leanFor(mark, [], 100), -3)
})
test('a ship names whoever Conor comes from, and says how many more there were', () => {
  const p = (id: string, back: number | null, ...parents: string[]) => ({ id, back, parents: parents.map((q) => ({ id: q })) }) as unknown as Person
  const two = [p('father', 6), p('mother', 6)], kids = [p('ann', null, 'father', 'mother'), p('ben', null, 'father')], say = (all: Person[]) => { const got = aboard(all); return [got.named.map((x) => x.id).join(), got.more] }
  assert.deepEqual(say([...two, ...kids]), ['father,mother', '2 Children'])
  assert.deepEqual(say([...two, kids[0], p('cora', 5, 'father', 'mother'), kids[1]]), ['father,mother,cora', '2 More Children'])
  // One more is named, and somebody who isn't their child is never called one.
  assert.deepEqual(say([p('dan', 4), p('eve', null, 'nobody here')]), ['dan,eve', ''])
  assert.deepEqual(say([p('dan', 4), p('eve', null, 'nobody here'), p('fay', null, 'dan')]), ['dan', '2 More People'])
})
test('a ship’s line reads on after a name', () => {
  assert.equal(afterName('Had a ticket to Boston on the sailing ship Swift.'), 'had a ticket to Boston on the sailing ship Swift.')
  assert.equal(afterName('Listed to sail on the Swift.'), 'was listed to sail on the Swift.')
  assert.equal(afterName('Sailed on the Swift with Hannah.'), 'sailed on the Swift with Hannah.')
})
test('years on their own wait for the place’s page when there’s a longer run', () => {
  assert.equal(yearsSay([[1500, 1671], [1760, 1760]]), '1500 to 1671 and 1760')
  assert.equal(yearsSay([[1671, 1695], [1780, 1782], [2007, 2009]]), '1671 to 1695, 1780 to 1782 and 2007 to 2009')
  assert.equal(yearsBrief([[1500, 1671], [1760, 1760]]), '1500 to 1671')
  assert.equal(yearsBrief([[1545, 1545], [1670, 1670]]), '1545 and 1670')
  assert.equal(yearsSay([]), '')
})
test('past the great-grandparents, the people Conor comes from go before their brothers and sisters', () => {
  const kin = (id: string, back: number | null, relation = '', ...parents: string[]) => ({ id, back, relation, places: [], spouses: [], parents: parents.map((q) => ({ id: q })) }) as unknown as Person
  const all = [kin('sister of an ancestor', null, '', 'far'), kin('far', 7), kin('old', 6), kin('aunt', null, '', 'grand'), kin('grand', 2), kin('great', 3)]
  const got = nearest({ get: (id) => all.find((p) => p.id === id) }, all.map((p) => ({ person: p, spots: [], from: null, to: null, next: null })))
  assert.deepEqual(got.map((s) => s.person.id), ['grand', 'aunt', 'great', 'old', 'far', 'sister of an ancestor'])
})
test('a picture that isn’t the family’s says so, with a year or without', () => {
  const look = (title: string, label: string | null) => ({ pic: { title, label, kind: 'From the time' }, shot: null, land: null }) as unknown as Parameters<typeof shotParts>[0]
  for (const title of ['The harbor in the 1890s', 'The harbor']) for (const label of ['From the time', null]) assert.equal(shotParts(look(title, label)).length, 2)
  assert.deepEqual(shotParts(look('The harbor in 1890', 'Probably')), ['The harbor in 1890', 'Probably'])
})
test('no ship’s line crosses land, in any size of window', () => {
  // A made-up island in the middle of a made-up sea, with a harbor on each side.
  const land = (x: number, y: number) => (x > 180 && x < 220 && y < 130) || x < 100 || x > 300
  const straight: [number, number][] = [[96, 100], [200, 100], [304, 100]], round: [number, number][] = [[96, 100], [150, 150], [200, 160], [250, 150], [304, 100]]
  assert.ok(ashore(straight, true, land).length > 0); assert.deepEqual(ashore(round, true, land), [])
  // One that landed nowhere we know of has no harbor to end in, so a line that runs up the beach is caught.
  assert.ok(ashore(round, false, land).length > 0)
  const ship = (line: object) => ({ voyages: [{ id: 'swift', landed: true, line }] })
  assert.deepEqual(shipsAshore(ship({ way: round }), land), []); assert.equal(shipsAshore(ship({ way: round, narrow: { way: straight } }), land).length, 1)
  assert.equal(shipsAshore(ship({ way: round, drop: -40 }), land).length, 1)
})
test('beside a page, the map moves until all of somebody’s places show, and zooms out only when it must', () => {
  const map = { x: -360, y: -230, w: 2160, h: 1360 }, spot = (x: number, y: number, r = 20): Own => ({ x, y, needs: [r, r, r, r] })
  for (const [W, H] of [[1440, 900], [1280, 800], [1366, 768], [1180, 820], [1194, 834], [1152, 640], [1920, 1080]]) {
    const home = whole(W, H, map), room: [number, number, number, number] = [0, 88, W - 532, H - 96]
    const at = (...own: Own[]) => { const c = fitFor(own, room, home, H, map); for (const q of own) { const x = q.x * c.k + c.x, y = q.y * c.k + c.y; assert.ok(x - 20 >= -0.01 && x + 20 <= room[2] + 0.01 && y - 20 >= room[1] - 0.01 && y + 20 <= room[3] + 0.01, `${W} by ${H}: ${q.x} is at ${x}, ${y}`) } return c }
    assert.deepEqual(fitFor([], room, home, H, map), home)
    // One place that already shows moves nothing. One under the page only slides over.
    assert.deepEqual(at(spot(500, 400)), home)
    assert.equal(at(spot(1280, 300)).k, home.k)
    // A life on both sides of the ocean, and the way between.
    const far = at(spot(270, 280), spot(780, 200), spot(1290, 340)); assert.ok(far.k <= home.k)
    assert.ok(far.x + map.x * far.k <= 0.01 && far.y + map.y * far.k <= 36.01 && far.y + (map.y + map.h) * far.k >= H - 0.01, `${W} by ${H} shows an edge`)
  }
  // A window too tall to zoom out that far keeps the picture whole, and the places to the west.
  const tall = fitFor([spot(270, 280), spot(1290, 340)], [0, 88, 620, 1000], whole(1152, 1090, map), 1090, map)
  assert.ok(tall.y + (map.y + map.h) * tall.k >= 1090 - 0.01 && 270 * tall.k + tall.x >= 19.99)
})
test('a small dot right against a bigger one waits, and a name keeps clear of a picture', () => {
  const dot = (id: string, x: number, y: number, n: number, more: Partial<Dot> = {}): Dot => ({ id, lead: false, n, x, y, r: 5, w: 60, h: 20, ...more })
  const near = lay([dot('big', 300, 300, 40, { r: 15 }), dot('close', 306, 277, 3), dot('apart', 306, 230, 3)], 1000, 800, [])
  assert.equal(near.get('close'), 'under'); assert.notEqual(near.get('apart'), 'under')
  assert.notEqual(lay([dot('big', 300, 300, 40, { r: 15 }), dot('patch', 280, 306, 20, { soft: true, r: 4 })], 1000, 800, []).get('patch'), 'under')
  // To the right there'd be 5 between its name and the picture, so the name goes to the left.
  assert.equal(lay([dot('picture', 440, 300, 40, { lead: true, r: 60 }), dot('small', 304, 300, 6)], 1000, 800, []).get('small'), 'l')
})
test('the ships in the order they sailed, with where each was going', () => {
  const v = (id: string, year: number, landed: boolean) => ({ id, ship: id, year, landed, label: 'On record', people: [], from: { name: 'Ashport', at: [1, 1] }, to: { name: 'Newhaven', at: [2, 2] } })
  const got = sailings({ voyages: [v('Swift', 1850, true), v('Heron', 1700, false)], ships: [{ id: 'Gull', ship: 'Gull', year: 1800, label: 'Probably', people: [] }] } as unknown as Atlas)
  assert.deepEqual(got.map((s) => [s.ship, s.way]), [['Heron', 'From Ashport, bound for Newhaven'], ['Gull', ''], ['Swift', 'Ashport to Newhaven']])
})
test('a long opening stops where a sentence does', () => {
  const one = 'Hannah Merrow was six months old in the spring of that year, when a list made in Ashport put the baby on a ship.', two = 'Her parents were 29 and 26, and her brother was two and a half.'
  assert.deepEqual(opening(`${one} ${two}`), [one, two]); assert.deepEqual(opening(two), [two, '']); assert.deepEqual(opening(`${one} The end.`), [`${one} The end.`, ''])
})
test('people we can’t place, with the number', () => { assert.equal(cantPlace(1), '1 Person Not on the Map'); assert.equal(cantPlace(10), '10 People Not on the Map') })
test('a place is offered first when its name is typed', () => {
  const rows = [{ name: 'Mistvale' }, { name: 'North Mistvale' }, { name: 'Somewhere in Norway', as: 'Norway' }, { name: 'Ashport' }]
  assert.deepEqual(offered(rows, 'mis').map((r) => r.name), ['Mistvale', 'North Mistvale']); assert.deepEqual(offered(rows, 'm'), []); assert.deepEqual(offered(rows, 'nor').map((r) => r.name), ['North Mistvale', 'Somewhere in Norway'])
  assert.deepEqual(offered(rows, 'some'), []); assert.deepEqual(offered(rows, 'north mist').map((r) => r.name), ['North Mistvale']); assert.deepEqual(offered(null, 'mis'), [])
})

test('where somebody went reads as a sentence, in a place we can name and in one we only know roughly', () => {
  const went = (kind: string, year: number | null) => ({ next: { kind, year } }) as unknown as Parameters<typeof nextSay>[0]
  assert.equal(nextSay(went('home', 1827), 'Ohio'), 'in Ohio by 1827')
  assert.equal(nextSay(went('home', 1827), 'somewhere in Ohio'), 'somewhere in Ohio by 1827')
  assert.equal(nextSay(went('died', 1840), 'somewhere in Ohio'), 'died somewhere in Ohio, 1840')
  assert.equal(nextSay(went('buried', null), 'Ohio'), 'buried in Ohio')
})
test('the crossings say they’re ships, and show one before any list', () => {
  assert.equal(shipsSay([{ year: 1868 }, { year: 1635 }]), 'Ships, 1635\u00a0to\u00a01868')
  assert.deepEqual([shipsSay([{ year: 1868 }]), shipsSay([])], ['Ships, 1868', 'Ships'])
  const voyage = { id: 'swift', ship: 'Swift', year: 1868, pictures: ['list', 'gone'], from: { name: 'A' }, to: { name: 'B' } }
  const shown = (...pictures: { id: string; kind: string }[]) => shipShown({ site: {}, people: [{ pictures }], beside: [] } as never, { atlas: { areas: [], parts: [], voyages: [voyage] }, words: { crossings: { chapter: { pictures: [{ find: 'list' }, { find: 'ship' }] } } } } as never)?.id
  assert.equal(shown({ id: 'list', kind: 'Record' }, { id: 'ship', kind: 'From the time' }), 'ship')
  assert.equal(shown({ id: 'list', kind: 'Record' }), 'list')
  assert.equal(shown(), undefined, 'and none at all is only the words')
})
test('somebody beside a place says who they are to Conor, in the words Artifacts uses, and never “you”', () => {
  const all = [...merrows.people, ...merrows.beside], said = all.map((p) => whoSay(merrows, p))
  assert.ok(said.some((x) => /^\p{Lu}.+, great-grandfather$/u.test(x)), said.join(' | '))
  for (const x of said) assert.doesNotMatch(x, /\byour?\b|, $|^,|undefined/i)
  for (const p of all.filter((p) => !p.name.known)) assert.equal(new Set(whoSay(merrows, p).toLowerCase().split(', ')).size, whoSay(merrows, p).split(', ').length, 'nobody is said twice')
})
