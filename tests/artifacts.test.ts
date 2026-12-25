import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { buildFamily } from '../app/src/data/family.ts'
import type { Person, Picture, Site } from '../app/src/data/types.ts'
import { holeOver, layWall, sizesFor, tallOf, total, type Shape } from '../app/src/views/artifacts/layout.ts'
import { called, gather, halves, named, only, type Piece } from '../app/src/views/artifacts/pieces.ts'
import { goldOf, leadOf, partOf, startOf, pageOf, rowOf, type Made, type Page, type Row } from '../app/src/views/artifacts/made.ts'
import { wholeIsOpen } from '../app/src/views/artifacts/private.ts'
import { EDGE, LINES_TALL, PART_TALL, STRIP, THIN } from '../app/src/views/artifacts/look.ts'

const pic = (id: string, width: number, height: number, more: Partial<Picture> = {}): Picture => ({ id, kind: 'Record', people: ['p1'], title: `Page ${id}`, caption: '', why: '', sure: '', source: '', url: null, year: 1900, about: false, width, height, sizes: [{ w: width, src: `img/${id}.webp` }], zoom: null, reads: '', face: null, label: null, missing: '', ...more })
const person = (id: string, pictures: Picture[]): Person => ({ id, name: { full: `Merrow ${id}`, short: `Merrow ${id}`, first: 'Merrow', last: id, known: true }, living: false, back: 1, relation: 'Aunt', spouses: [], children: [], parents: [], born: null, died: null, places: [], proof: null, story: null, lines: [], pictures })
const family = (people: Person[], relatives: Person[] = []) => buildFamily({ format: 1, title: 'The Merrows', madeUp: true, hosted: false, made: '', people, relatives, landings: {}, show: [], parts: { flight: null, landing: null } } as Site)

const WIDTHS = [...Array.from({ length: 60 }, (_, i) => 288 + i * 13), ...Array.from({ length: 40 }, (_, i) => 1070 + i * 38)]
const shapes = (all: Piece[]): Shape[] => all.map((x) => ({ shape: x.shape, strip: x.strip, cap: x.cap, year: x.year }))
/** Everything a wall has to be, at one width. Says what's wrong, and never who's in it. Gives how many rows stop short of the right edge. */
function check(pieces: Piece[], room: number, thinOk = 0) {
  const s = sizesFor(room), seen: number[] = []; let thin = 0, short = 0
  for (const [n, r] of layWall(shapes(pieces), room, s).entries()) {
    const at = `row ${n} at ${room}`, wide = total(r.cells, s.gap)
    assert.ok(r.cells.length, at)
    assert.ok(wide <= room + 0.5, `${at} is ${wide.toFixed(1)} wide`)
    if (!r.full) short++; else if (r.kind !== 'slide') assert.ok(wide >= room - 0.5, `${at} stops short at ${wide.toFixed(1)}`)
    for (const c of r.cells.flatMap((c) => (c.under ? [c, { ...c.under, room: c.room }] : [c]))) {
      const x = pieces[c.i]; seen.push(c.i)
      assert.ok(Math.abs(c.w / c.h - x.shape) < 1e-6 * x.shape + 1e-9, `${at}: a picture lost its shape`)
      assert.ok(c.w <= x.cap + 0.01, `${at}: bigger than it may be`)
      assert.ok(c.w + 2 * EDGE <= c.room + 0.01 || r.kind === 'slide', `${at}: a picture leaves its place`)
      if (x.strip && c.h < THIN - 0.01) thin++
    }
  }
  assert.deepEqual(seen.sort((a, b) => a - b), pieces.map((_, i) => i), `${room}: every picture, once`)
  assert.ok(thin <= thinOk, `${thin} strips under ${THIN} at ${room}`)
  return short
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
  assert.deepEqual(halves(all).map((x) => x.label), ['Since 2000', '1950 to 2000', '1800 to 1850', '1750 to 1800', '1700 to 1750', 'No Date']); assert.deepEqual(halves([]), [])
})
test('nothing is drawn past its own pixels, two to a dot on a sharp screen, and the widest size in the finds list always wins', () => {
  const f = family([person('p1', [pic('small', 400, 300), pic('marked', 3000, 200, { max: 500 }), pic('big', 3000, 2000), pic('thin', 700, 40), pic('clipping', 600, 125)])])
  for (const dense of [1, 2]) { const all = gather(f, dense), cap = (id: string) => all[named(all, id)].cap; assert.equal(cap('small'), 400 / dense); assert.equal(cap('marked'), 500); assert.equal(cap('big'), 3000 / dense); assert.equal(cap('thin'), THIN * 17.5); assert.equal(cap('clipping'), dense === 1 ? 600 : 120 * 4.8, 'writing goes a little soft before it goes tiny') }
  const row = layWall([{ shape: 24, strip: true, cap: 4000 }], 358)
  assert.ok(row[0].cells[0].h >= THIN && row[0].cells[0].w > 358, 'too long for a phone, so it slides'); assert.ok(24 > STRIP)
})
test('gravestones hang with the records, a face with no title stays off, and a face we aren’t sure of says so', () => {
  const all = gather(family([person('p1', [pic('p1-stone', 800, 900, { kind: 'Photo' }), pic('face-p1', 300, 400, { kind: 'Photo', title: '' }), pic('old', 800, 900, { kind: 'Photo', label: 'Probably' }), pic('sure', 800, 900, { kind: 'Photo', label: 'On record' }), pic('town', 800, 900, { kind: 'From the time', label: 'From the time' })])]))
  assert.deepEqual(only(all, 'records').map((x) => x.id), ['p1-stone']); assert.deepEqual(only(all, 'photos').map((x) => [x.id, x.label]), [['old', 'Probably'], ['sure', null], ['town', 'From the time']])
})

test('the gold band goes on the row the title is about, and nowhere else', () => {
  const zoom: Picture['zoom'] = [0.1, 0.2, 0.5, 0.1]
  const all = gather(family([person('p1', [pic('read', 900, 200, { zoom }), pic('listed', 900, 1200, { zoom }), pic('all', 900, 400, { zoom: [0, 0, 1, 1] }), pic('about-it-all', 900, 500, { zoom }), pic('plain', 900, 300), pic('licensed', 900, 700, { zoom, whole: true }), pic('photo', 900, 600, { kind: 'Photo', zoom })])]))
  const made: Made = { pages: {}, starts: {}, leads: {}, lines: {}, places: {}, rows: { read: [0, 0.6, 1, 0.2, 0.01], 'about-it-all': null } }, row = (id: string) => rowOf(made, all[named(all, id)])
  assert.deepEqual(row('read'), [0, 0.6, 1, 0.2, 0.01], 'read off by eye'); assert.deepEqual(row('listed'), [...zoom, 0], 'from the finds list')
  for (const id of ['all', 'about-it-all', 'plain', 'licensed', 'photo']) assert.equal(row(id), null, id)
})

// Somebody living may be on these, so they're checked here with made-up ones.
test('a record about somebody living is never shown, and their photos are', () => {
  const alive = { ...person('p2', [pic('wedding', 900, 1200, { year: 1995, people: ['p2', 'p1'] }), pic('party', 900, 600, { kind: 'Photo', year: 1995, people: ['p2'] })]), living: true }
  // It's found through the other person on it too.
  const all = gather(family([person('p1', [pic('wedding', 900, 1200, { year: 1995, people: ['p2', 'p1'] }), pic('old', 900, 600)]), alive]))
  assert.deepEqual(all.map((x) => x.id).sort(), ['old', 'party'])
})
test('a census page from 1950 or later is never shown whole', () => {
  for (const year of [1950, 1951, 2009, null, undefined]) assert.equal(wholeIsOpen(year), false, `${year}`)
  for (const year of [1949, 1940, 1642]) assert.equal(wholeIsOpen(year), true, `${year}`)
  const page = { width: 10, height: 10, sizes: [{ w: 10, src: 'a.webp' }], at: null, lines: [] }, made: Made = { pages: { c50: page, c40: page }, starts: {}, leads: {}, rows: {}, lines: {}, places: {} }
  const all = gather(family([person('p1', [pic('c50', 900, 200, { year: 1950 }), pic('c40', 900, 300, { year: 1940 })])]))
  assert.equal(pageOf(made, all[named(all, 'c50')]), null, 'even if somebody made the file'); assert.equal(pageOf(made, all[named(all, 'c40')]), page)
})

test('a strip never shares a row of writing with one from another age', () => {
  const strip = (year: number): Shape => ({ shape: 5, strip: true, cap: 900, year }), photo = (year: number): Shape => ({ shape: 1.4, strip: false, cap: 2000, year, face: true })
  const all = [strip(2009), ...[2008, 2006, 2005, 2003].map(photo), ...[1920, 1920, 1918, 1910, 1910, 1906, 1900].map(strip)].sort((a, b) => b.year! - a.year!)
  for (const room of [700, 1000, 1211, 1500]) for (const r of layWall(all, room)) {
    const years = r.cells.map((c) => all[c.i].year!)
    assert.ok(Math.max(...years) - Math.min(...years) <= 25, `${room}: ${years.join(', ')}`)
  }
})

test('the line under a title says the year, and who, when the title leaves it out', () => {
  const who = (id: string, first: string, pictures: Picture[] = []): Person => ({ ...person(id, pictures), name: { full: `${first} Merrow`, short: `${first} Merrow`, first, last: 'Merrow', known: true } })
  const under = (title: string, more: Partial<Picture> & { people?: string[] } = {}) => { const x = gather(family([who('p1', 'Walter', [pic('x', 900, 700, { title, ...more })]), who('p2', 'Ada'), who('p3', 'Harriett')]))[0]; return [x.title, x.under] }
  assert.deepEqual(under('In the garden', { year: 2009 }), ['In the garden', '2009, Walter'])
  assert.deepEqual(under('Waving, 2003', { year: 2003, about: true }), ['Waving', 'About 2003, Walter'])
  assert.deepEqual(under('Walter in 2008', { year: 2008 }), ['Walter', '2008'])
  assert.deepEqual(under('Walter at school', { year: 1900, label: 'Probably' }), ['Walter at school', '1900\u00a0 Probably Walter'])
  assert.deepEqual(under('Harriet and Ada at home', { year: 1870, label: 'Probably', people: ['p1', 'p2', 'p3'] }), ['Harriet and Ada at home', '1870\u00a0 Probably Harriett and Ada'])
  assert.deepEqual(under('The baker', { year: 1916, label: 'Probably', people: ['p1', 'p2'] }), ['The baker', '1916\u00a0 Probably Walter and Ada'])
  assert.deepEqual(under('Walter, probably, rowing a boat', { year: 1935, label: 'Probably' })[1], '1935', 'said once')
  assert.deepEqual(under('Bess Tull, from Walter\'s home', { kind: 'Photo', year: 1927, label: 'Probably' })[1], '1927', 'a photo of somebody else never says it’s Walter')
  assert.deepEqual(under('Walter\'s gravestone', { label: 'Probably' })[1], '1900\u00a0 Probably Walter')
  assert.deepEqual(under('Walter\'s street', { year: 1911, label: 'From the time' })[1], '1911\u00a0 From the time')
})

test('on a card everybody has the name on their own page, and the one everybody is related to has only their first', () => {
  const name = (first: string, middle: string) => ({ full: `${first} ${middle} Merrow`, short: `${first} Merrow`, first, last: 'Merrow', known: true })
  const f = family([{ ...person('you', [pic('two', 900, 700, { kind: 'Photo', title: '', people: ['you', 'p1'] })]), ownName: 'Robin Ash Merrow', living: true, back: 0 }, { ...person('p1', []), name: name('Walter', 'Lee') }, { ...person('p2', []), name: name('Ada', 'May') }, { ...person('p3', []), name: name('Ada', 'Jane') }])
  assert.deepEqual(['you', 'p1', 'p2', 'p3'].map((id) => called(f, f.get(id)!)), ['Robin', 'Walter Merrow', 'Ada May Merrow', 'Ada Jane Merrow'], 'two people with one short name keep their full ones')
  assert.equal(gather(f)[0].title, 'Robin and Walter Merrow')
  const titled = (title: string) => gather(family([{ ...person('p1', [pic('x', 900, 700, { title })]), name: name('Walter', 'Lee') }]))[0].title
  assert.equal(titled('Walter Lee Merrow at school'), 'Walter Merrow at school'); assert.equal(titled('"Walter Lee Merrow, baker"'), '"Walter Lee Merrow, baker"', 'a quote stays as it was written')
})

test('newest first: read left to right and then down, the years never go back up', () => {
  const all = Array.from({ length: 70 }, (_, n) => 2011 - Math.floor(n * 0.7) - (n > 20 ? 30 : 0)).map((year, n): Shape => ({ shape: [0.6, 1.5, 1.4, 0.8, 1.9][n % 5], strip: false, cap: [300, 2000, 900][n % 3], year }))
  for (const room of [350, 700, 1000, 1211, 1500, 2000]) {
    const years = layWall(all, room).map((r) => r.cells.map((c) => all[c.i].year!))
    for (const [n, y] of years.entries()) { assert.deepEqual(y, [...y].sort((a, b) => b - a), `${room}`); if (n) assert.ok(y[0] <= years[n - 1].at(-1)!, `${room}: ${years[n - 1]} over ${y}`) }
  }
})

test('rows of pictures and rows of writing keep close to each other in time', () => {
  const all = Array.from({ length: 80 }, (_, n): Shape => ({ year: 2000 - n * 2, strip: n % 3 === 0, shape: n % 3 === 0 ? 5 : [1.5, 0.8, 1.3][n % 3], cap: 1600 }))
  for (const room of [350, 1000, 1211, 1500]) {
    let least = Infinity
    for (const r of layWall(all, room)) for (const c of r.cells) { const y = all[c.i].year!; assert.ok(y - least <= 14, `${room}: ${y} comes after ${least}`); least = Math.min(least, y) }
  }
})

test('one person cut out of a photo doesn’t hang beside it, and a link to the cut opens the photo', () => {
  const why = 'Named by a cousin', all = gather(family([
    person('p1', [pic('both', 630, 470, { kind: 'Photo', year: 2003, why, caption: 'Walter and Ada at dinner, fall 2003.', people: ['p1', 'p2'] })]),
    person('p2', [pic('ada', 330, 380, { kind: 'Photo', year: 2003, why, caption: 'Ada at dinner, fall 2003.', people: ['p2'] }), pic('garden', 330, 380, { kind: 'Photo', year: 2003, why, caption: 'Ada in the garden, fall 2003.', people: ['p2'] })]),
  ]))
  assert.deepEqual(all.map((x) => x.id).sort(), ['both', 'garden']); assert.equal(named(all, 'ada'), named(all, 'both'))
})
test('a gravestone never opens a wall: faces do, in a full row, or else the newest record that isn’t one', () => {
  const stone = (year: number): Shape => ({ shape: 0.6, strip: false, cap: 1200, year, stone: true }), face = (year: number): Shape => ({ shape: 1.5, strip: false, cap: 2000, year, face: true }), note = (year: number): Shape => ({ shape: 5, strip: true, cap: 400, year })
  const all = [stone(2011), note(2009), ...[2009, 2009, 2008, 2008, 2003].map(face), stone(2002), note(2001), ...[1990, 1980, 1970].map(face)], records = all.filter((x) => !x.face)
  for (const room of [350, 700, 1000, 1211, 1700]) {
    const wall = layWall(all, room), list = layWall(records, room)
    assert.ok(wall[0].cells.every((c) => all[c.i].face), `${room}`); if (room > 640) assert.ok(wall[0].full, `${room}`)
    assert.equal(all[wall[0].cells[0].i].year, 2009); assert.equal(records[list[0].cells[0].i].year, 2009); assert.ok(list[0].cells.every((c) => !records[c.i].stone))
    assert.deepEqual(wall.flatMap((r) => r.cells.map((c) => c.i)).sort((a, b) => a - b), all.map((_, i) => i))
  }
})
test('on a phone a strip that nearly fits shows whole, and a longer one is a window onto its start', () => {
  const strip = (shape: number) => ({ shape, strip: true, cap: 4000, year: 1900 }), cell = (shape: number) => layWall([strip(shape)], 350)[0].cells[0]
  for (const shape of [2.4, 3.8, 4.6]) assert.ok(cell(shape).w <= 340.01, `${shape} fits`)
  assert.ok(cell(4.6).h >= 72); assert.ok(cell(6).w > 340)
})
test('the wall may start a strip at another spot, and does without one when there’s none', () => {
  const all = gather(family([person('p1', [pic('a', 900, 100), pic('b', 900, 90)])])), made: Made = { pages: {}, starts: { a: 0.5, b: 0.2 }, leads: { a: 0 }, rows: {}, lines: {}, places: {} }, at = (id: string) => all[named(all, id)]
  assert.deepEqual([startOf(made, at('a')), leadOf(made, at('a')), leadOf(made, at('b'))], [0.5, 0, 0.2])
})

test('two strips close in time share a column, so nothing near the top of the wall leaves a hole', () => {
  const strip = (year: number, shape: number, cap: number): Shape => ({ shape, strip: true, cap, year }), face = (year: number, shape = 1.5): Shape => ({ shape, strip: false, cap: 1600, year, face: true })
  const stone: Shape = { shape: 0.6, strip: false, cap: 1200, year: 2011, stone: true }, all = [stone, strip(2009, 4.9, 590), ...[2009, 2009, 2009, 2008, 2008].map((y) => face(y)), face(2008, 0.8), strip(2006, 6.5, 390), ...[2006, 2003, 2001, 1990, 1985, 1970].map((y) => face(y))]
  let stacked = 0
  for (let room = 700; room <= 1560; room += 20) for (const [n, r] of layWall(all, room).entries()) {
    const tall = Math.max(...r.cells.map(tallOf)); if (n < 2) assert.ok(!r.cells.some((c) => holeOver(c, tall)), `row ${n} at ${room}`)
    for (const c of r.cells) if (c.under) { stacked++; assert.deepEqual([all[c.i].year, all[c.under.i].year], [2009, 2006], 'the newer one on top') }
  }
  assert.ok(stacked > 5); assert.ok(layWall([strip(2009, 5, 600), face(2009), strip(1990, 5, 600), face(1990)], 1000).every((r) => r.cells.every((c) => !c.under)), 'never from two different times')
})
test('a picture only one story uses is never on the wall, by its address or behind the arrows, and one with no mark is', () => {
  const both = { sizes: [{ w: 900, src: 'img/both.webp' }] }
  const all = gather(family([person('p1', [pic('list', 900, 300, { wall: false }), pic('garden', 900, 600, { kind: 'Photo', wall: false }), pic('plain', 900, 700), pic('shared', 900, 600, { ...both, wall: false })]), person('p2', [pic('shared-too', 900, 600, { ...both, people: ['p2'] })])]))
  assert.deepEqual(all.map((x) => x.id).sort(), ['plain', 'shared-too']); assert.deepEqual(all[named(all, 'shared-too')].people, ['p2'])
  for (const id of ['list', 'garden', 'shared']) assert.equal(named(all, id), -1, id)
  for (const sort of ['photos', 'records'] as const) assert.ok(only(all, sort).every((x) => x.pic.wall === undefined))
})
test('a very big wall is laid out while nobody notices, with long rows of the same year in it', () => {
  const all = Array.from({ length: 1200 }, (_, n): Shape => ({ shape: n % 5 === 0 ? 6 : 1.4, strip: n % 5 === 0, cap: 900, year: 2000 - Math.floor(n / 60) * 10 })), t = performance.now(), wall = layWall(all, 1211)
  assert.ok(performance.now() - t < 1500); assert.equal(wall.flatMap((r) => r.cells.flatMap((c) => (c.under ? [c, c.under] : [c]))).length, 1200)
})
test('no `font:` in this view’s styles, since it puts back the old numbers where a 1 looks like an I', () => {
  assert.doesNotMatch(readFileSync(new URL('../app/src/views/artifacts/artifacts.css', import.meta.url), 'utf8'), /font:(?! inherit)/)
})

const sheetOf = (lines: Page['lines'], width = 4000, height = 5000, at: Page['at'] = null): Page => ({ width, height, sizes: [{ w: width, src: 'a.webp' }], at, lines })
test('a record opens on the part of its page around the family’s lines, all of them in it, with the page around them', () => {
  for (const [w, h] of [[834, 706], [400, 560], [1324, 886], [834, 300]]) for (const l of [[0.1, 0.2, 0.55, 0.03], [0.05, 0, 0.9, 0.04], [0.6, 0.97, 0.3, 0.03], [0.8, 0.5, 0.05, 0.01], [0.1, 0.4, 0.4, 0.15]] as const) for (const width of [900, 4000]) {
    const page = sheetOf([[...l]], width, width * 1.25), p = partOf(page, [[...l, 0]], w, h)!, at = `${l} in ${w} by ${h}`; if (!p) { assert.ok(l[3] >= 0.15, at); continue }
    const [x, y, pw, ph] = p.at, tall = (ph * 1.25 * p.wide) / pw
    assert.ok(x >= 0 && y >= 0 && x + pw <= 1.000001 && y + ph <= 1.000001, `${at}: past the page`)
    assert.ok(l[0] >= x - 1e-9 && l[1] >= y - 1e-9 && l[0] + l[2] <= x + pw + 1e-9 && l[1] + l[3] <= y + ph + 1e-9, `${at}: a line is cut off`)
    assert.ok(p.wide <= w && tall <= h * PART_TALL + 0.01, `${at}: bigger than its frame`); assert.ok(p.wide / pw <= width + 0.01, `${at}: past its own pixels`)
    assert.ok(l[3] / ph <= LINES_TALL * 1.06, `${at}: the gold is most of it`)
  }
})
test('a census opens on the names, and a record that is most of its page opens by itself', () => {
  const row: Row = [0.05, 0.5, 0.9, 0.02, 0], page = sheetOf([[0.05, 0.5, 0.9, 0.02]]), all = partOf(page, [row], 834, 706)!.at, names = partOf(page, [row], 834, 706, true)!.at
  assert.ok(all[2] >= 0.9); assert.ok(names[2] < 0.6 && names[0] <= 0.05 && names[0] > 0.03)
  assert.equal(partOf(page, [[0.1, 0.03, 0.8, 0.93, 0]], 834, 706), null); assert.equal(partOf(page, [], 834, 706), null)
})
test('the gold on a page is the family’s lines: read off by eye first, then the finds list, and never the head of the page', () => {
  const lines: Page['lines'] = [[0, 0, 1, 0.1], [0.1, 0.5, 0.8, 0.1]], all = gather(family([person('p1', [pic('a', 900, 200), pic('b', 900, 190), pic('c', 900, 180), pic('d', 900, 170)])])), get = (id: string) => all[named(all, id)]
  const made: Made = { pages: { a: sheetOf([lines[1]], 4000, 5000, [0.1, 0.5, 0.8, 0.1]), b: sheetOf(lines), c: sheetOf(lines), d: sheetOf(lines) }, starts: {}, leads: {}, rows: { a: [0, 0.5, 1, 0.5, 0], b: [0, 0.5, 1, 0.5, 0] }, lines: { b: [1], c: [[0.2, 0.52, 0.3, 0.02, 0]], d: [] }, places: {} }
  const gold = (id: string) => goldOf(made, get(id), made.pages[id])
  assert.deepEqual(gold('a'), [[0.1, 0.55, 0.8, 0.05, 0]]); assert.deepEqual(gold('b'), [[...lines[1], 0]], 'pieced together, so a row on it says nothing about the page'); assert.deepEqual(gold('c'), [[0.2, 0.52, 0.3, 0.02, 0]])
  assert.equal(pageOf(made, get('d')), null, 'none of its lines are the family’s, so it’s another page of the book')
})

// The real list, when somebody points at it: DEWEY_SITE=<data folder>/site/next/data/site.json. It prints counts and nothing else.
const real = process.env.DEWEY_SITE
for (const dense of [1, 2]) test(`the real wall, at every width, on a ${dense}x screen`, { skip: !real || !existsSync(real) }, () => {
  const all = gather(buildFamily(JSON.parse(readFileSync(real!, 'utf8')) as Site), dense), marked = all.filter((x) => x.strip && x.pic.max && x.cap / x.shape < THIN).length
  let walls = 0, short = 0
  for (const sort of ['all', 'photos', 'records'] as const) for (let w = 280; w <= 2600; w += 17) { walls++; short += check(only(all, sort), w, marked) }
  for (let w = 280; w < 640; w += 9) for (const d of halves(only(all, 'photos'))) check(d.pieces, w, marked)
  console.log(`${all.length} pictures, ${all.filter((x) => x.strip).length} strips, ${marked} kept thinner by the finds list. ${short} rows stop short in ${walls} walls`)
})
