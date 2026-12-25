import assert from 'node:assert/strict'
import test from 'node:test'
import type { Family } from '../app/src/data/family.ts'
import type { Person } from '../app/src/data/types.ts'
import { countPlaces, type Stay, slug, unplaced } from '../app/src/views/places/count.ts'
import { filesAt } from '../app/src/views/places/files.ts'
import { between, type Box, close, type Dot, edgeSpots, lay, LEAST, linesOf, roomFor, SOFT, whole } from '../app/src/views/places/lay.ts'
import { cantPlace, dims, markSay } from '../app/src/views/places/say.ts'

const dot = (id: string, x: number, y: number, more: Partial<Dot> = {}): Dot => ({ id, lead: false, n: 10, x, y, r: 8, w: 100, h: 20, ...more })
const apart = (a: Box, b: Box) => a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1]

test('no two names touch, none runs off the map, and none goes under a control', () => {
  const strip: Box = [900, 200, 980, 500]
  // Every spot on a crowded map, with long names and short ones.
  const dots = Array.from({ length: 60 }, (_, i) => dot(`p${i}`, (i * 137) % 1000, (i * 89) % 600, { n: 60 - i, w: 30 + ((i * 53) % 190), r: 4 + (i % 9), lead: i < 6, ...(i < 6 ? { under: { w: 40, h: 8 } } : {}) }))
  const sides = lay(dots, 1000, 600, [strip]), named = dots.filter((q) => !['none', 'under'].includes(sides.get(q.id)!)).map((q) => linesOf(q, sides.get(q.id)!))
  assert.ok(named.length > 10)
  for (const [i, lines] of named.entries()) for (const b of lines) {
    assert.ok(b[0] >= 6 && b[2] <= 994 && apart(b, strip))
    for (const c of named.slice(i + 1).flat()) assert.ok(apart(b, c))
  }
})
test('the biggest town gets its name, however many farms are around it', () => {
  const farms = Array.from({ length: 8 }, (_, i) => dot(`farm${i}`, 500 + Math.round(30 * Math.cos((i * Math.PI) / 4)), 300 + Math.round(30 * Math.sin((i * Math.PI) / 4)), { n: 1 + (i % 3), r: 5 }))
  const sides = lay([...farms, dot('town', 500, 300, { n: 79, r: 16 })], 1000, 600, [])
  assert.equal(sides.get('town'), 'r')
  assert.equal(sides.get('farm0'), 'under', 'a farm behind the town’s name waits')
  assert.equal(sides.size, 9, 'and every one of them can still be reached')
})
test('a place that leads goes before a bigger one that doesn’t, and its name can lean', () => {
  const lead = dot('lead', 500, 300, { lead: true, n: 2, r: 26, w: 120, lean: -26 }), sides = lay([dot('big', 500, 345, { n: 99 }), lead], 1000, 600, [])
  assert.deepEqual([sides.get('lead'), sides.get('big')], ['b', 'under'])
  assert.deepEqual(roomFor(lead, 'b'), [414, 332, 534, 352])
  assert.equal(lay([dot('edge', 990, 300)], 1000, 600, []).get('edge'), 'l')
})
test('the whole map fills any window, and never gets so small that the names collide', () => {
  const map = { x: -360, y: -230, w: 2160, h: 1360 }
  for (const [W, H] of [[1440, 900], [1280, 800], [1152, 640], [1366, 650], [1920, 1080], [2560, 1000], [1200, 1130]]) {
    const c = whole(W, H, map)
    assert.ok(c.k >= LEAST - 1e-9, `${W} by ${H}`)
    assert.ok(c.x + map.x * c.k <= 0.01 && c.y + map.y * c.k <= 0.01 && c.x + (map.x + map.w) * c.k >= W - 0.01 && c.y + (map.y + map.h) * c.k >= H - 0.01, `${W} by ${H} shows an edge`)
  }
})
test('a place past the edge goes level with where it is, or the nearest free spot, and never on anything', () => {
  const taken: Box[] = [[0, 0, 246, 80], [60, 420, 160, 520], [300, 200, 400, 300]], past = [{ id: 'low', y: 470, w: 110 }, { id: 'high', y: 20, w: 120 }, { id: 'mid', y: 250, w: 100 }, { id: 'same', y: 252, w: 90 }]
  const at = edgeSpots(past, 700, taken); assert.equal(at.get('mid'), 250); assert.equal(at.get('high'), 102); assert.equal(at.get('low'), 398)
  const rooms = past.map((q): Box => [0, at.get(q.id)! - 22, q.w, at.get(q.id)! + 22])
  for (const [i, a] of rooms.entries()) { assert.ok(a[1] >= 0 && a[3] <= 700); for (const b of [...taken, ...rooms.slice(i + 1)]) assert.ok(apart(a, b)) }
})
test('a close picture covers the window, soft edges and all, with the place in the room its page leaves', () => {
  const pic = { x: 1000, y: 200, w: 400, h: 260, focus: [1160, 310, 60, 50] as Box }
  for (const [W, H] of [[1440, 900], [1152, 640], [1920, 1080]]) {
    const room: Box = [24, 88, W - 532, H - 96], c = close(W, H, pic, room), sx = pic.w * SOFT, sy = pic.h * SOFT
    assert.ok(Math.abs(1160 * c.k + c.x - (room[0] + room[2]) / 2) < 0.01 && Math.abs(310 * c.k + c.y - (room[1] + room[3]) / 2) < 0.01)
    assert.ok(c.x + (pic.x + sx) * c.k <= 0.01 && c.y + (pic.y + sy) * c.k <= 0.01 && c.x + (pic.x + pic.w - sx) * c.k >= W - 0.01 && c.y + (pic.y + pic.h - sy) * c.k >= H - 0.01, `${W} by ${H}`)
  }
})
test('moving in goes straight there, and starts and ends where it should', () => {
  const a = { k: 1, x: 0, y: 0 }, b = { k: 8, x: -7000, y: -2100 }
  for (const [t, c] of [[0, a], [1, b]] as const) { const m = between(a, b, t); for (const k of ['k', 'x', 'y'] as const) assert.ok(Math.abs(m[k] - c[k]) < 1e-6) }
  // One spot on the map stays where it is on the screen the whole way.
  const still = (c: typeof a) => [1000 * c.k + c.x, 300 * c.k + c.y]
  for (const t of [0.2, 0.5, 0.9]) assert.ok(still(between(a, b, t)).every((v, i) => Math.abs(v - [1000, 300][i]) < 1e-6))
})
test('whoever has only a country is on no map, and is counted', () => {
  const at = (name: string, lat: number | null, close: string | null) => [{ kind: 'born', year: 1800, until: null, about: false, name, lat, lon: lat, close }]
  const people = [{ id: 'a', born: null, places: at('Norland', null, null) }, { id: 'b', born: null, places: at('Ada, Ohio', 40, 'town') }, { id: 'c', born: null, places: at('Ohio', 40, 'region') }] as unknown as Person[]
  const got = countPlaces({ shown: people, get: () => undefined })
  assert.deepEqual(unplaced(got).map((a) => a.name), ['Norland'])
  assert.equal(cantPlace(1), '1 Person Not on the Map')
  assert.equal(cantPlace(10), '10 People Not on the Map')
  assert.equal(cantPlace(13), '13 People Not on the Map')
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
const atlas = { areas: [{ id: 'dale', name: 'The Dale', country: 'Norland' }], parts: [], voyages: [] }, lands = { map: { x: 0, y: 0, w: 1, h: 1, sizes: [{ w: 1, src: 'a.webp' }] }, close: {}, land: {}, round: {}, row: {} }, words = { places: {}, moves: [], crossings: null }
const serve = async (base: string, answer: (file: string, time: number) => Response | Promise<Response>) => {
  const was = globalThis.fetch, asked: string[] = []
  globalThis.fetch = (async (u: string) => { const n = u.slice(base.length); asked.push(n); return answer(n, asked.filter((x) => x === n).length) }) as typeof fetch
  try { return { files: await filesAt(base), asked } } finally { globalThis.fetch = was }
}
const all = (n: string) => json(n === 'atlas.json' ? atlas : n === 'land.json' ? lands : words)
test('the view’s files come once, with the folder in front of each picture', async () => {
  const a = await serve('http://one/', all), again = await serve('http://one/', all)
  assert.equal(a.files.lands!.map.sizes[0].src, 'http://one/a.webp')
  assert.equal(again.asked.length, 0)
})
test('a file that fails once is asked for again', async () => {
  const { files } = await serve('http://two/', (n, time) => { if (n === 'atlas.json' && time === 1) throw new TypeError('cut off'); if (n === 'land.json' && time === 1) return json({}, 503); return all(n) })
  assert.equal(files.atlas.areas.length, 1)
  assert.ok(files.lands); assert.equal(files.failed, false)
})
test('half a file, or the wrong thing in it, never stops the view', async () => {
  const bad = () => new Response('{"areas": [', { headers: { 'content-type': 'application/json' } })
  const { files } = await serve('http://three/', (n) => (n === 'atlas.json' ? bad() : n === 'land.json' ? json(null) : json([])))
  assert.deepEqual([files.atlas.areas, files.lands, files.words.moves], [[], null, []])
  assert.equal((await serve('http://three/', all)).files.atlas.areas.length, 1, 'and the next visit asks again')
})
test('when only the map doesn’t come, that’s said, and asking again brings it', async () => {
  const { files } = await serve('http://five/', (n) => { if (n === 'land.json') throw new TypeError('cut off'); return all(n) })
  assert.deepEqual([files.failed, files.lands, files.atlas.areas.length], [true, null, 1])
  const again = (await serve('http://five/', all)).files; assert.ok(again.lands); assert.equal(again.failed, false)
})
test('a copy made without them is a real answer, so it isn’t asked twice', async () => {
  const { files, asked } = await serve('http://four/', () => new Response('<html>', { status: 200, headers: { 'content-type': 'text/html' } }))
  assert.equal(files.lands, null); assert.equal(files.failed, false)
  assert.equal(asked.length, 3)
  assert.deepEqual((await filesAt(null)).atlas.areas, [])
})
