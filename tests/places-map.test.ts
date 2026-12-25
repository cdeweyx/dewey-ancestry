import assert from 'node:assert/strict'
import test from 'node:test'
import type { Family } from '../app/src/data/family.ts'
import type { Person } from '../app/src/data/types.ts'
import { type Stay, slug } from '../app/src/views/places/count.ts'
import { filesAt } from '../app/src/views/places/files.ts'
import { type Box, type Dot, heir, lay } from '../app/src/views/places/lay.ts'
import { dims, markSay } from '../app/src/views/places/say.ts'

const dot = (id: string, x: number, y: number, more: Partial<Dot> = {}): Dot => ({ id, area: id, level: 0, n: 10, on: true, x, y, r: 8, w: 100, ...more })
/** The room a name takes, once a side is picked. */
const box = (q: Dot, side: string): Box => {
  const h = q.level === 0 ? 15 : 12, g = q.r + 7
  return side === 'r' ? [q.x + g, q.y - h, q.x + g + q.w, q.y + h] : side === 'l' ? [q.x - g - q.w, q.y - h, q.x - g, q.y + h] : side === 'b' ? [q.x - q.w / 2, q.y + q.r + 3, q.x + q.w / 2, q.y + q.r + 3 + 2 * h] : [q.x - q.w / 2, q.y - q.r - 3 - 2 * h, q.x + q.w / 2, q.y - q.r - 3]
}
const apart = (a: Box, b: Box) => a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1]

test('no two names touch, none runs off the map, and none goes under a control', () => {
  const strip: Box = [900, 200, 980, 500]
  // Every spot on a crowded map, with long names and short ones.
  const dots = Array.from({ length: 60 }, (_, i) => dot(`p${i}`, (i * 137) % 1000, (i * 89) % 600, { n: 60 - i, w: 30 + ((i * 53) % 190), r: 4 + (i % 9) }))
  const sides = lay(dots, 1000, 600, [strip]), named = dots.filter((q) => !['none', 'away', 'off'].includes(sides.get(q.id)!)).map((q) => box(q, sides.get(q.id)!))
  assert.ok(named.length > 10)
  for (const [i, b] of named.entries()) {
    assert.ok(b[0] >= 8 && b[2] <= 992 && apart(b, strip))
    for (const c of named.slice(i + 1)) assert.ok(apart(b, c))
  }
})
test('a place that isn’t in sight can still be reached, and one with nobody in those years can’t', () => {
  const sides = lay([dot('here', 500, 300), dot('far', 5000, 300), dot('small', 200, 200, { level: 1, on: false }), dot('empty', 300, 400, { n: 0 }), dot('ship', 100, 100, { level: 3, area: '', n: 1, on: false }), dot('here/town', 500, 310, { level: 2, area: 'here', on: false })], 1000, 600, [])
  assert.deepEqual(Object.fromEntries(sides), { here: 'r', far: 'away', small: 'away', empty: 'off', ship: 'away', 'here/town': 'off' })
})
test('a place hands over to its towns once they show, and so does the focus', () => {
  const dots = [dot('dale', 500, 300, { on: false }), dot('dale/a', 300, 300, { level: 2, area: 'dale', n: 3 }), dot('dale/b', 700, 300, { level: 2, area: 'dale', n: 7 }), dot('isle', 5000, 300, { on: false }), dot('isle/a', 5000, 300, { level: 2, area: 'isle' })]
  const sides = lay(dots, 1000, 600, [])
  assert.equal(sides.get('dale'), 'off')
  assert.equal(heir('dale', dots, sides), 'dale/b', 'the biggest town')
  assert.equal(sides.get('isle'), 'away', 'its towns are off the screen, so it stands for them')
  assert.equal(heir('isle/a', dots, sides), null)
  assert.equal(heir('nobody', dots, sides), null)
})
test('a place says its people aloud, and one person by name', () => {
  const stay = (id: string, short: string) => ({ person: { id, name: { known: true, short, full: `${short} the Elder` } } as unknown as Person }) as Stay, a = stay('a', 'Ada Merrow'), b = stay('b', 'Ben Merrow'), f = { shared: new Set(['Ben Merrow']) } as unknown as Family
  assert.equal(markSay(f, 'The Dale', false, [a, b], [a, b]), 'The Dale, 2 people')
  assert.equal(markSay(f, 'The Dale', true, [a], [a, b]), 'Around the Dale, 1 person')
  assert.equal(markSay(f, 'Reno', false, [a], [a]), 'Reno, Ada Merrow')
  assert.equal(markSay(f, 'Reno', false, [b], [b]), 'Reno, Ben Merrow the Elder', 'two people share the short name')
})
test('a place fades only while somebody is looked for and nobody there matches', () => {
  const stays = [{ person: { id: 'a' } }] as Stay[]
  assert.deepEqual([dims(null, stays), dims(new Set(['a']), stays), dims(new Set(['b']), stays), dims(new Set(), stays)], [false, false, true, true])
})
test('a name in any alphabet makes an address of its own', () => {
  assert.deepEqual(['Østdal', 'Kraków', 'Łódź', 'Львів', 'St. Mary’s'].map(slug), ['ostdal', 'krakow', 'łodz', 'львів', 'st-mary-s'])
})

const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { 'content-type': 'application/json' } })
const atlas = { areas: [{ id: 'dale', name: 'The Dale', country: 'Norland' }], parts: [], voyages: [] }, lands = { base: { a: { piece: 'a', x: 0, y: 0, w: 1, h: 1, sizes: [{ w: 1, src: 'a.webp' }] } }, map: {}, land: {}, borders: [] }, words = { places: {}, moves: [], crossings: null }
const serve = async (base: string, answer: (file: string, time: number) => Response | Promise<Response>) => {
  const was = globalThis.fetch, asked: string[] = []
  globalThis.fetch = (async (u: string) => { const n = u.slice(base.length); asked.push(n); return answer(n, asked.filter((x) => x === n).length) }) as typeof fetch
  try { return { files: await filesAt(base), asked } } finally { globalThis.fetch = was }
}
const all = (n: string) => json(n === 'atlas.json' ? atlas : n === 'land.json' ? lands : words)
test('the view’s files come once, with the folder in front of each picture', async () => {
  const a = await serve('http://one/', all), again = await serve('http://one/', all)
  assert.equal(a.files.lands!.base.a.sizes[0].src, 'http://one/a.webp')
  assert.equal(again.asked.length, 0)
})
test('a file that fails once is asked for again', async () => {
  const { files } = await serve('http://two/', (n, time) => { if (n === 'atlas.json' && time === 1) throw new TypeError('cut off'); if (n === 'land.json' && time === 1) return json({}, 503); return all(n) })
  assert.equal(files.atlas.areas.length, 1)
  assert.ok(files.lands)
})
test('half a file, or the wrong thing in it, never stops the view', async () => {
  const bad = () => new Response('{"areas": [', { headers: { 'content-type': 'application/json' } })
  const { files } = await serve('http://three/', (n) => (n === 'atlas.json' ? bad() : n === 'land.json' ? json(null) : json([])))
  assert.deepEqual([files.atlas.areas, files.lands, files.words.moves], [[], null, []])
  assert.equal((await serve('http://three/', all)).files.atlas.areas.length, 1, 'and the next visit asks again')
})
test('a copy made without them is a real answer, so it isn’t asked twice', async () => {
  const { files, asked } = await serve('http://four/', () => new Response('<html>', { status: 200, headers: { 'content-type': 'text/html' } }))
  assert.equal(files.lands, null)
  assert.equal(asked.length, 3)
  assert.deepEqual((await filesAt(null)).atlas.areas, [])
})
