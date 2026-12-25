import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { buildFamily } from '../app/src/data/family.ts'
import type { Person, Picture, Site } from '../app/src/data/types.ts'
import { layStretch, sizesFor, type Shape } from '../app/src/views/artifacts/layout.ts'
import { gather, named, only, stretches, type Piece } from '../app/src/views/artifacts/pieces.ts'
import { STRIP, THIN } from '../app/src/views/artifacts/look.ts'

const pic = (id: string, width: number, height: number, more: Partial<Picture> = {}): Picture => ({ id, kind: 'Record', people: ['p1'], title: `Page ${id}`, caption: '', why: '', sure: '', source: '', url: null, year: 1900, about: false, width, height, sizes: [{ w: width, src: `img/${id}.webp` }], zoom: null, reads: '', face: null, label: null, missing: '', ...more })
const person = (id: string, pictures: Picture[]): Person => ({ id, name: { full: `Merrow ${id}`, short: `Merrow ${id}`, first: 'Merrow', last: id, known: true }, living: false, back: 1, relation: 'Aunt', spouses: [], children: [], parents: [], born: null, died: null, places: [], proof: null, story: null, lines: [], pictures })
const family = (people: Person[], relatives: Person[] = []) => buildFamily({ format: 1, title: 'The Merrows', madeUp: true, hosted: false, made: '', people, relatives, landings: {}, show: [], parts: { flight: null, landing: null } } as Site)

const WIDTHS = [...Array.from({ length: 60 }, (_, i) => 288 + i * 13), ...Array.from({ length: 40 }, (_, i) => 1070 + i * 38)]
/** Everything a wall has to be, at one width. Says what's wrong, and never who's in it. */
function check(pieces: Piece[], room: number, thinOk = 0) {
  const s = sizesFor(room), out: number[] = []; let thin = 0
  for (const part of stretches(pieces)) {
    const got = layStretch(part.pieces.map((x) => ({ shape: x.shape, strip: x.strip, cap: x.cap, year: x.year })), room), seen: number[] = []
    for (const [n, r] of got.entries()) {
      const at = `row ${n} of ${part.id} at ${room}`, wide = r.cells.reduce((a, c) => a + c.room, 0) + s.gap * (r.cells.length - 1)
      assert.ok(r.cells.length, at)
      assert.ok(wide <= room + 0.5, `${at} is ${wide.toFixed(1)} wide`)
      if (r.full) assert.ok(wide >= room - 0.5, `${at} stops short at ${wide.toFixed(1)}`)
      if (r.beside.length) assert.ok(wide + s.gap + Math.max(...r.beside.map((c) => c.w)) <= room + 0.5, `${at}: what’s beside it doesn’t fit`)
      for (const c of [...r.cells, ...r.beside]) {
        const x = part.pieces[c.i]; seen.push(c.i)
        assert.ok(Math.abs(c.w / c.h - x.shape) < 1e-6 * x.shape + 1e-9, `${at}: a picture lost its shape`)
        assert.ok(c.w <= x.cap + 0.01, `${at}: bigger than it may be`)
        assert.ok(c.w <= c.room + 0.01 || (x.strip && r.cells.length === 1), `${at}: a picture leaves its place`)
        if (x.strip && c.h < THIN - 0.01) thin++
      }
    }
    assert.deepEqual([...seen].sort((a, b) => a - b), part.pieces.map((_, i) => i), `${part.id} at ${room}: every picture, once`)
    out.push(...seen)
  }
  assert.equal(out.length, pieces.length)
  assert.ok(thin <= thinOk, `${thin} strips under ${THIN} at ${room}`)
}

test('the wall holds for any mix of pictures at any width', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const mix = (n: number, tag: string) => Array.from({ length: n }, (_, i) => { const strip = rnd() < 0.45, shape = strip ? 2 + rnd() ** 3 * 22 : 0.35 + rnd() * 1.6, w = Math.round(140 + rnd() ** 2 * 3200); return pic(`${tag}${i}`, w, Math.max(30, Math.round(w / shape)), { year: rnd() < 0.08 ? null : 1600 + Math.floor(rnd() * 420), kind: rnd() < 0.3 ? 'Photo' : 'Record' }) })
  for (const n of [0, 1, 2, 7, 40, 190]) { const all = gather(family([person('p1', mix(n, `a${n}-`))])); assert.equal(all.length, n); for (const w of WIDTHS) check(all, w) }
})
test('a picture two people share is on the wall once, with both of them', () => {
  const same = { sizes: [{ w: 900, src: 'img/one.webp' }], width: 900, height: 600 }
  const f = family([person('p1', [pic('one', 900, 600, same)]), person('p2', [pic('one-p2', 900, 600, { ...same, people: ['p2'], reads: 'The other half' })])], [person('p3', [pic('three', 400, 300, { people: ['p3'] })])])
  const all = gather(f); assert.equal(all.length, 2)
  assert.deepEqual(all[named(all, 'one-p2')].people, ['p1', 'p2']); assert.equal(all[named(all, 'one-p2')].says.length, 2)
  assert.equal(named(all, 'nothing'), -1)
})
test('a face cut out of a picture of two people isn’t shown beside it', () => {
  const all = gather(family([person('p1', [pic('face-p1', 300, 400), pic('with-p1-p2', 800, 600, { people: ['p1', 'p2'] })]), person('p2', [pic('face-p2', 300, 400, { people: ['p2'] })])]))
  assert.deepEqual(all.map((x) => x.id), ['with-p1-p2'])
})
test('newest first, and what nobody has dated comes last', () => {
  const years = [1700, null, 1950, 1800, 2001, 1799], all = gather(family([person('p1', years.map((year, i) => pic(`x${i}`, 500, 400, { year })))]))
  assert.deepEqual(all.map((x) => x.year), [2001, 1950, 1800, 1799, 1700, null])
  assert.equal(stretches(all).at(-1)!.id, 'no-year'); assert.deepEqual(stretches([]), [])
})
test('a small scan stays small, and the widest size in the finds list always wins', () => {
  const all = gather(family([person('p1', [pic('small', 400, 300), pic('marked', 3000, 200, { max: 500 }), pic('big', 3000, 2000)])])), cap = (id: string) => all[named(all, id)].cap
  assert.ok(cap('small') < 400); assert.equal(cap('marked'), 500); assert.equal(cap('big'), 3000)
  const row = layStretch([{ shape: 24, strip: true, cap: 4000 } satisfies Shape], 358)
  assert.ok(row[0].cells[0].h >= THIN && row[0].cells[0].w > 358, 'too long for a phone, so it slides'); assert.ok(24 > STRIP)
})

// The real list, when somebody points at it: DEWEY_SITE=<data folder>/site/next/data/site.json. It prints counts and nothing else.
const real = process.env.DEWEY_SITE
test('the real wall, at every width', { skip: !real || !existsSync(real) }, () => {
  const all = gather(buildFamily(JSON.parse(readFileSync(real!, 'utf8')) as Site)), marked = all.filter((x) => x.strip && x.pic.max && x.cap / x.shape < THIN).length
  for (const sort of ['all', 'photos', 'records'] as const) for (let w = 280; w <= 2600; w += 7) check(only(all, sort), w, marked)
  console.log(`${all.length} pictures, ${all.filter((x) => x.strip).length} strips, ${marked} kept thinner by the finds list`)
})
