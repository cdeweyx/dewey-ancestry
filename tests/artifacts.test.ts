import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { buildFamily } from '../app/src/data/family.ts'
import type { Person, Picture, Site } from '../app/src/data/types.ts'
import { layColumns } from '../app/src/views/artifacts/columns.ts'
import { layPhone, tallOf, total, type Row as WallRow, type Shape } from '../app/src/views/artifacts/layout.ts'
import { leastOf, linesAt, wordsOf, type Type } from '../app/src/views/artifacts/measure.ts'
import { called, dated, gather, halves, hasBoth, named, only, piecesFor, saysMore, sideOf, type Piece } from '../app/src/views/artifacts/pieces.ts'
import { closerOf, firstOf, goldOf, leadOf, partOf, startOf, pageOf, rowOf, NONE, type Made, type Page, type Row } from '../app/src/views/artifacts/made.ts'
import { wholeIsOpen } from '../app/src/views/artifacts/private.ts'
import { COLUMNS, EDGE, INK, LIFT, LINES_TALL, LOOSE, PHONE, SIDEWAYS, STANDS, STRIP, THIN, UP_TO_WHITE } from '../app/src/views/artifacts/look.ts'

const pic = (id: string, width: number, height: number, more: Partial<Picture> = {}): Picture => ({ id, kind: 'Record', people: ['p1'], title: `Page ${id}`, caption: '', why: '', source: '', url: null, year: 1900, about: false, width, height, sizes: [{ w: width, src: `img/${id}.webp` }], zoom: null, reads: '', face: null, ...more })
const person = (id: string, pictures: Picture[]): Person => ({ id, name: { full: `Merrow ${id}`, short: `Merrow ${id}`, first: 'Merrow', last: id, known: true }, living: false, back: 1, relation: 'Aunt', spouses: [], children: [], parents: [], born: null, died: null, places: [], proof: null, story: null, lines: [], pictures })
const family = (people: Person[], relatives: Person[] = []) => buildFamily({ format: 1, title: 'The Merrows', madeUp: true, hosted: false, made: '', people, relatives, landings: {}, parts: { flight: null, landing: null } } as Site)

const PHONES = Array.from({ length: 27 }, (_, i) => 288 + i * 13), LOW = [640, 664, 700, 752, 800], DESKS = Array.from({ length: 24 }, (_, i) => 590 + i * 48)
/** Letters all as wide as each other, near enough to the real type. */
const TYPE = { title: (t: string) => t.length * 8.6, small: (t: string) => t.length * 7.4, lines: [21, 20.25] as [number, number] }
const shapes = (all: Piece[], desk = false): Shape[] => all.map((x) => ({ shape: x.shape, strip: x.strip, cap: x.cap, year: x.year, stone: x.stone, face: x.face, ...(desk && { words: wordsOf(x.title, x.under, TYPE) }) }))
const order = (rows: WallRow[]) => rows.flatMap((r) => r.cols.flat().map((c) => c.i))
/** Everything any wall has to be. Says what's wrong, and never who's in it. */
function holds(rows: WallRow[], pieces: Piece[], room: number, gap: number) {
  for (const [n, r] of rows.entries()) {
    const at = `row ${n} at ${room}`, wide = total(r.cols, gap)
    assert.ok(r.cols.length, at); assert.ok(wide <= room + 0.5, `${at} is ${wide.toFixed(1)} wide`)
    if (r.full && !r.slide) assert.ok(wide >= room - 0.5, `${at} stops short at ${wide.toFixed(1)}`)
    for (const c of r.cols.flat()) {
      const x = pieces[c.i]
      assert.ok(Math.abs(c.w / c.h - x.shape) < 1e-6 * x.shape + 1e-9, `${at}: a picture lost its shape`)
      assert.ok(c.w <= x.cap + 0.01, `${at}: bigger than it may be`)
      assert.ok(c.w + 2 * EDGE <= c.room + 0.01 || r.slide, `${at}: a picture leaves its place`)
    }
  }
  assert.deepEqual(order(rows).sort((a, b) => a - b), pieces.map((_, i) => i), `${room}: every picture, once`)
}
/** A phone's wall. */
function onPhone(pieces: Piece[], room: number, thinOk = 0) {
  const rows = layPhone(shapes(pieces), room); holds(rows, pieces, room, PHONE.gap)
  for (const [n, r] of rows.entries()) { const h = r.cols.map(tallOf); assert.ok(Math.max(...h) - Math.min(...h) < 1.01, `row ${n} at ${room} isn't one height`) }
  assert.ok(rows.flatMap((r) => r.cols.flat()).filter((c) => pieces[c.i].strip && c.h < THIN * 0.66 - 0.01).length <= thinOk, `thin strips at ${room}`)
}
/** The years run down the wall: nothing in a row is more than a few years newer than anything over it. */
const inTime = (rows: WallRow[], all: Shape[], at: string) => { let least = Infinity; for (const r of rows) { const y = r.cols.flat().map((c) => all[c.i].year!); assert.ok(Math.max(...y) <= least + COLUMNS.trade, `${at}: ${Math.max(...y)} under ${least}`); least = Math.min(least, ...y) } }
/** A computer's wall, or a phone's held sideways: the rule in DESIGN.md. Gives how many rows stop short of the right edge, not counting the last. A few pixels more in each gap still reach it. */
function onDesk(pieces: Piece[], room: number, sizes = COLUMNS) {
  const all = shapes(pieces, true), rows = layColumns(all, room, sizes); holds(rows, pieces, room, COLUMNS.gap)
  for (const [n, r] of rows.entries()) {
    const at = `row ${n} at ${room}`
    assert.ok(r.cols.length <= 6 && r.cols.flat().length <= 8, at)
    for (const c of r.cols) { assert.ok(c.length <= 3 && c[0].room >= sizes.narrow - 0.01, at); if (c.length > 1) assert.ok(c.every((x) => (all[x.i].shape >= sizes.stacks || all[x.i].cap / all[x.i].shape < STANDS + 1) && x.room === c[0].room), `${at}: a tall one stands alone, unless it's small`) }
  }
  for (const [n, r] of rows.entries()) assert.ok(n === 0 || r.year! <= rows[n - 1].year!, `${room}: the list of years stays in order`)
  // The first row has the newest few in any order, when there's a face to put first.
  const first = rows[0]?.cols.flat() ?? [], opens = !!first.length && !!all[first[0].i].face && first.every((c) => c.i < first.length)
  inTime(opens ? rows.slice(1) : rows, all, `${room}`)
  return rows.slice(0, -1).filter((r) => !r.full && room - total(r.cols, COLUMNS.gap) > LOOSE * (r.cols.length - 1) + 0.5).length
}

test('the wall holds for any mix of pictures at any width', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const mix = (n: number, tag: string) => Array.from({ length: n }, (_, i) => { const strip = rnd() < 0.45, shape = strip ? 2 + rnd() ** 3 * 22 : 0.35 + rnd() * 1.6, w = Math.round(140 + rnd() ** 2 * 3200); return pic(`${tag}${i}`, w, Math.max(30, Math.round(w / shape)), { year: 1600 + Math.floor(rnd() * 420), about: rnd() < 0.2, kind: rnd() < 0.3 ? 'Photo' : 'Record' }) })
  for (const n of [0, 1, 2, 7, 40, 190]) { const all = gather(family([person('p1', mix(n, `a${n}-`))])); assert.equal(all.length, n); for (const w of PHONES) onPhone(all, w); for (const w of LOW) onDesk(all, w, SIDEWAYS); for (const w of n > 100 ? DESKS.filter((_, i) => i % 4 === 0) : DESKS) onDesk(all, w) }
})
test('on a computer every row runs from edge to edge when the scans are big enough, with nothing small in it', () => {
  const all = gather(family([person('p1', Array.from({ length: 90 }, (_, n) => { const strip = n % 5 === 3, shape = strip ? 4 + (n % 3) * 2 : [1.5, 0.75, 1.33, 1, 1.4][n % 5]; return pic(`x${n}`, 2400, Math.round(2400 / shape), { year: 2010 - n * 3, kind: n % 2 ? 'Record' : 'Photo' }) }))]))
  for (const room of DESKS) {
    assert.equal(onDesk(all, room), 0, `${room}`)
    for (const r of layColumns(shapes(all, true), room).slice(0, -1)) { const h = r.cols.map(tallOf), top = Math.max(...h); assert.ok(h.every((x) => x > top * 0.85), `${room}: one height across a row`); for (const c of r.cols.flat()) assert.ok(c.h >= (all[c.i].strip ? COLUMNS.thin - 0.5 : 110), `${room}: ${c.h.toFixed(0)} tall`) }
  }
})
test('a strip as long as the wall gets a row, and small scans share a column instead of leaving a hole', () => {
  const strip = (cap: number, shape: number, year: number): Shape => ({ shape, strip: true, cap, year }), photo = (year: number): Shape => ({ shape: 1.5, strip: false, cap: 1600, year })
  const long = layColumns([strip(4000, 40, 1900)], 1000); assert.equal(long[0].cols[0][0].w, 990)
  const rows = layColumns([photo(1950), strip(500, 5, 1949), strip(500, 5, 1948), photo(1947)], 1200); assert.ok(rows.some((r) => r.cols.some((c) => c.length > 1)))
})
test('with only photos or only records dated, the wall opens on those, and there’s nothing to choose between', () => {
  const of = (...all: Picture[]) => gather(family([person('p1', all)])), photo = (year: number | null) => pic(`photo-${year}`, 900, 600, { kind: 'Photo', year }), record = (year: number | null) => pic(`record-${year}`, 900, 700, { year })
  const both = of(photo(1950), record(1900)), records = of(photo(null), record(1900)), photos = of(photo(1950), record(null)), none = of(photo(null), record(null))
  assert.deepEqual([both, records, photos, none].map(hasBoth), [true, false, false, false])
  assert.deepEqual((['all', 'photos', 'records'] as const).map((s) => [both, records, photos, none].map((all) => sideOf(all, s))), [['all', 'all', 'all', 'all'], ['photos', 'records', 'photos', 'photos'], ['records', 'records', 'photos', 'records']])
})
test('small scans hang beside others that fit, so there’s no hole and no print has more white than the rest', () => {
  const photo = (year: number, cap = 1600): Shape => ({ shape: 1.4, strip: false, cap, year }), strip = (year: number, cap: number): Shape => ({ shape: 7, strip: true, cap, year }), stone = (year: number): Shape => ({ shape: 0.62, strip: false, cap: 900, year })
  const all = Array.from({ length: 60 }, (_, i) => { const year = 2000 - i * 4; return [photo(year), strip(year, 520), stone(year), photo(year, 210), strip(year, 2400), photo(year)][i % 6] })
  for (const [sizes, rooms] of [[COLUMNS, [601, 841, 1076, 1211, 1615]], [SIDEWAYS, LOW]] as const) for (const room of rooms) {
    const rows = layColumns(all, room, sizes); let hole = 0, area = 0
    for (const r of rows.slice(0, -1)) { const h = r.cols.map(tallOf), top = Math.max(...h); area += room * top; hole += (room - total(r.cols, sizes.gap)) * top + r.cols.reduce((n, c, i) => n + c[0].room * (top - h[i]), 0) }
    assert.ok(hole / area < 0.02, `${room}: ${((hole / area) * 100).toFixed(1)}% of the wall is empty`)
    for (const c of rows.flatMap((r) => r.cols.flat())) assert.ok(c.w <= all[c.i].cap + 0.01, `${room}`)
  }
})
test('the room for the words between two pictures is worked out from where their lines turn', () => {
  assert.equal(linesAt([], 4, 100), 0); assert.equal(linesAt([50, 40], 4, 100), 1); assert.equal(linesAt([50, 50], 4, 100), 2)
  const words = wordsOf('Walter and Ada in the garden by the old wall', 'About 1995, Walter', TYPE)
  assert.equal(words(1500), COLUMNS.words); for (let w = COLUMNS.narrow, last = Infinity; w < 900; w += 3) { const h = words(w); assert.ok(h <= last && h >= COLUMNS.words); last = h }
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
test('only what has a year hangs, newest first, and a guessed year hangs in its place and says so', () => {
  const dates: [number | null, boolean][] = [[1700, false], [null, false], [1950, false], [1800, false], [2001, false], [1799, false], [null, true], [1900, true], [1606, false]]
  const mine = dates.map(([year, about], i) => pic(`x${i}`, 500, 400, { year, about })), f = family([person('p1', mine)]), all = gather(f)
  assert.deepEqual(all.map((x) => x.year), [2001, 1950, 1900, 1800, 1799, 1700, 1606]); for (const id of ['x1', 'x6']) assert.equal(named(all, id), -1, id)
  assert.match(all[named(all, 'x7')].under, /^About 1900/)
  assert.deepEqual(halves(all).map((x) => x.label), ['Since 2000', '1950 to 2000', '1900 to 1950', '1800 to 1850', '1750 to 1800', '1700 to 1750', '1600 to 1650']); assert.deepEqual(halves([]), [])
  assert.equal(piecesFor(f, [mine[1]]).length, 1, 'and one without a year still opens from somebody’s own page')
})
test('nothing is drawn past its own pixels, two to a dot on a sharp screen, and the widest size in the finds list always wins', () => {
  const f = family([person('p1', [pic('small', 400, 300), pic('marked', 3000, 200, { max: 500 }), pic('big', 3000, 2000), pic('thin', 700, 40), pic('clipping', 600, 125)])])
  for (const dense of [1, 2]) { const all = gather(f, dense), cap = (id: string) => all[named(all, id)].cap; assert.equal(cap('small'), dense === 1 ? 400 : 300, 'a small scan goes a little soft before it goes tiny'); assert.equal(cap('marked'), 500); assert.equal(cap('big'), 3000 / dense); assert.equal(cap('thin'), THIN * INK * 17.5); assert.equal(cap('clipping'), 600 * INK, 'writing goes a little soft before it goes tiny') }
  const row = layPhone([{ shape: 24, strip: true, cap: 4000 }], 358)
  assert.ok(row[0].cols[0][0].h >= THIN && row[0].cols[0][0].w > 358, 'too long for a phone, so it slides'); assert.ok(24 > STRIP)
})
test('gravestones hang with the records, and a face with no title stays off', () => {
  const all = gather(family([person('p1', [pic('p1-stone', 800, 900, { kind: 'Photo' }), pic('face-p1', 300, 400, { kind: 'Photo', title: '' }), pic('old', 800, 900, { kind: 'Photo', unsure: 'Two boys had that name.' }), pic('sure', 800, 900, { kind: 'Photo' }), pic('town', 800, 900, { kind: 'From the time' })])]))
  assert.deepEqual(only(all, 'records').map((x) => x.id), ['p1-stone']); assert.deepEqual(only(all, 'photos').map((x) => [x.id, x.under]), [['old', '1900, Merrow'], ['sure', '1900, Merrow'], ['town', '1900, Merrow']], 'and nothing on the wall says how sure we are, or where a picture is from')
})

test('the gold band goes on the row the title is about, and nowhere else', () => {
  const zoom: Picture['zoom'] = [0.1, 0.2, 0.5, 0.1]
  const all = gather(family([person('p1', [pic('read', 900, 200, { zoom }), pic('listed', 900, 1200, { zoom }), pic('all', 900, 400, { zoom: [0, 0, 1, 1] }), pic('about-it-all', 900, 500, { zoom }), pic('plain', 900, 300), pic('licensed', 900, 700, { zoom, whole: true }), pic('photo', 900, 600, { kind: 'Photo', zoom })])]))
  const made: Made = { pages: {}, starts: {}, leads: {}, lines: {}, places: {}, first: {}, together: [], rows: { read: [0, 0.6, 1, 0.2, 0.01], 'about-it-all': null } }, row = (id: string) => rowOf(made, all[named(all, id)])
  assert.deepEqual(row('read'), [0, 0.6, 1, 0.2, 0.01], 'read off by eye'); assert.deepEqual(row('listed'), [...zoom, 0], 'from the finds list')
  for (const id of ['all', 'about-it-all', 'plain', 'licensed', 'photo']) assert.equal(row(id), null, id)
})

test('a picture with a written rule opens whole: nothing marked, no closer look, no other page', () => {
  const zoom: Picture['zoom'] = [0.1, 0.2, 0.5, 0.1], x = { zoom, year: 1928 }, all = gather(family([person('p1', [pic('team', 900, 1200, x), pic('letter', 900, 700, x)])]))
  const page: Page = { width: 2000, height: 2600, sizes: [{ w: 2000, src: 'x.webp' }], at: null, lines: [] }, made: Made = { ...NONE, pages: { team: page, letter: page }, rows: { team: [0, 0.6, 1, 0.2, 0] }, together: ['team'] }
  const says = (id: string) => { const y = all[named(all, id)]; return [rowOf(made, y), closerOf(made, y).length, pageOf(made, y)] }
  assert.deepEqual(says('team'), [null, 0, null]); assert.deepEqual(says('letter'), [[...zoom, 0], 1, page], 'and any other keeps all three')
})

test('a long strip that may only be shown whole has no window on a phone, and never opens the wall in part', () => {
  const x = { year: 1928 }, all = gather(family([person('p1', [pic('team', 2400, 260, { ...x, whole: true }), pic('row', 2400, 261, x)])])), at = (id: string) => all[named(all, id)]
  assert.deepEqual([at('team').strip, at('row').strip], [false, true]); const made: Made = { ...NONE, first: { team: [0, 0.3], row: [0, 0.3] } }
  assert.deepEqual([firstOf(made, at('team'))?.part, firstOf(made, at('row'))?.part], [null, [0, 0.3]])
  for (const r of layPhone([at('team')], 350)) { assert.ok(!r.slide); for (const c of r.cols.flat()) { assert.ok(c.w <= c.room && !c.part); assert.ok(Math.abs(c.w / c.h - 2400 / 260) < 0.01) } }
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
  const page = { width: 900, height: 1400, sizes: [{ w: 900, src: 'a.webp' }], at: null, lines: [] }, made: Made = { pages: { c50: page, c40: page }, starts: {}, leads: {}, rows: {}, lines: {}, places: {}, first: {}, together: [] }
  const all = gather(family([person('p1', [pic('c50', 900, 200, { year: 1950 }), pic('c40', 900, 300, { year: 1940 })])]))
  assert.equal(pageOf(made, all[named(all, 'c50')]), null, 'even if somebody made the file'); assert.equal(pageOf(made, all[named(all, 'c40')]), page)
})

test('a picture that already shows nearly its whole page has no button for the rest', () => {
  const page = (at: Page['at'], height = 1000): Page => ({ width: 1000, height, sizes: [{ w: 1000, src: 'a.webp' }], at, lines: [] })
  const pages = { most: page([0.03, 0.02, 0.93, 0.96]), part: page([0.1, 0.1, 0.8, 0.9]), pieced: page(null), joined: page(null, 1200) }
  const all = gather(family([person('p1', Object.keys(pages).map((id) => pic(id, 960, 940)))])), has = (id: string) => !!pageOf({ ...NONE, pages }, all[named(all, id)])
  assert.deepEqual(Object.keys(pages).map(has), [false, true, false, true])
})

test('the line under a title says the year, and who, when the title leaves it out', () => {
  const who = (id: string, first: string, pictures: Picture[] = []): Person => ({ ...person(id, pictures), name: { full: `${first} Merrow`, short: `${first} Merrow`, first, last: 'Merrow', known: true } })
  const under = (title: string, more: Partial<Picture> & { people?: string[] } = {}) => { const x = gather(family([who('p1', 'Walter', [pic('x', 900, 700, { title, ...more })]), who('p2', 'Ada'), who('p3', 'Harriett')]))[0]; return [x.title, x.under] }
  assert.deepEqual(under('In the garden', { year: 2009 }), ['In the garden', '2009, Walter'])
  assert.deepEqual(under('Waving, 2003', { year: 2003, about: true }), ['Waving', 'About 2003, Walter'])
  assert.deepEqual(under('Walter in 2008', { year: 2008 }), ['Walter', '2008'])
  assert.deepEqual(under('Walter at school', { year: 1900, unsure: 'It could be a cousin.' }), ['Walter at school', '1900'])
  assert.deepEqual(under('Harriet and Ada at home', { year: 1870, people: ['p1', 'p2', 'p3'] }), ['Harriet and Ada at home', '1870'])
  assert.deepEqual(under('The baker', { year: 1916, people: ['p1', 'p2'] }), ['The baker', '1916, Walter and Ada'])
  assert.deepEqual(under('Walter\'s gravestone')[1], '1900')
  assert.deepEqual(under('Walter\'s street', { year: 1911, kind: 'From the time' })[1], '1911')
})

test('a title gives up the date at its end, however it’s said, and the line under it keeps what that says', () => {
  const at = (title: string, year: number | null = 1904, about = false) => { const x = dated(title, year, about); return `${x.title} | ${x.when}` }
  for (const [end, when] of [[', 1904', '1904'], [' in 1904', '1904'], [' (1904)', '1904'], [', about 1904', 'About 1904'], [' about 1904', 'About 1904'], [' in about 1904', 'About 1904'], [', around 1904', 'About 1904'], [', circa 1904', 'About 1904'], [', c. 1904', 'About 1904'], [' (about 1904)', 'About 1904'], [', probably 1904', '1904'], [', probably about 1904', 'About 1904'], [', before 1904', 'Before 1904'],
    [', 1904 to 1906', '1904 to 1906'], [' from 1904 to 1906', '1904 to 1906'], [', 1903-1906', '1903 to 1906'], [', 1904\u201306', '1904 to 1906'], [', about 1904 to 1906', 'About 1904 to 1906'], [' between 1900 and 1906', 'Between 1900 and 1906'], [', 1904 or 1905', '1904 or 1905'], [', June 1904', 'June 1904'], [', June 5, 1904', 'June 5, 1904'], [' in the summer of 1904', 'Summer of 1904']]) assert.equal(at(`The old river${end}`), `The old river | ${when}`)
  assert.equal(at('The old river, 1904', 1904, true), 'The old river | About 1904'); assert.equal(at('The old river, 1904 to 1906', 1904, true), 'The old river | About 1904 to 1906')
  for (const t of ['The old river, 1911', 'The old river, about 1911', 'A letter from 1904', 'The class of 1904', 'The 1904 flood', '1904', 'River lot 1904']) assert.equal(at(t), `${t} | 1904`)
  assert.equal(at('The old river, 1904', null), 'The old river, 1904 | ')
})
test('on a card everybody has the name on their own page, and the one everybody is related to has only their first', () => {
  const name = (first: string, middle: string) => ({ full: `${first} ${middle} Merrow`, short: `${first} Merrow`, first, last: 'Merrow', known: true })
  const f = family([{ ...person('you', [pic('two', 900, 700, { kind: 'Photo', title: '', people: ['you', 'p1'] })]), ownName: 'Robin Ash Merrow', living: true, back: 0 }, { ...person('p1', []), name: name('Walter', 'Lee') }, { ...person('p2', []), name: name('Ada', 'May') }, { ...person('p3', []), name: name('Ada', 'Jane') }])
  assert.deepEqual(['you', 'p1', 'p2', 'p3'].map((id) => called(f, f.get(id)!)), ['Robin', 'Walter Merrow', 'Ada May Merrow', 'Ada Jane Merrow'], 'two people with one short name keep their full ones')
  assert.equal(gather(f)[0].title, 'Robin and Walter Merrow')
  const titled = (title: string) => gather(family([{ ...person('p1', [pic('x', 900, 700, { title })]), name: name('Walter', 'Lee') }]))[0].title
  assert.equal(titled('Walter Lee Merrow at school'), 'Walter Merrow at school'); assert.equal(titled('"Walter Lee Merrow, baker"'), '"Walter Lee Merrow, baker"', 'a quote stays as it was written')
})

test('one person cut out of a photo doesn’t hang beside it, and a link to the cut opens the photo', () => {
  const why = 'Named by a cousin', all = gather(family([
    person('p1', [pic('both', 630, 470, { kind: 'Photo', year: 2003, why, caption: 'Walter and Ada at dinner, fall 2003.', people: ['p1', 'p2'] })]),
    person('p2', [pic('ada', 330, 380, { kind: 'Photo', year: 2003, why, caption: 'Ada at dinner, fall 2003.', people: ['p2'] }), pic('garden', 330, 380, { kind: 'Photo', year: 2003, why, caption: 'Ada in the garden, fall 2003.', people: ['p2'] })]),
  ]))
  assert.deepEqual(all.map((x) => x.id).sort(), ['both', 'garden']); assert.equal(named(all, 'ada'), named(all, 'both'))
})
test('a computer’s wall opens on a face, with stones and records last, and a wall of records runs newest first', () => {
  const stone = (year: number): Shape => ({ shape: 0.6, strip: false, cap: 1200, year, stone: true }), face = (year: number): Shape => ({ shape: 1.5, strip: false, cap: 2000, year, face: true }), note = (year: number): Shape => ({ shape: 5, strip: true, cap: 900, year })
  const all = [stone(2011), ...[2009, 2009].map(face), note(2009), ...[2008, 2008, 2003].map(face), stone(2002), note(2001), ...[1990, 1980, 1970].map(face)], records = all.filter((x) => !x.face)
  for (const room of [700, 1000, 1211, 1700]) {
    const wall = layColumns(all, room), read = wall[0].cols.flat().map((c) => all[c.i]); assert.ok(read[0].face && wall[0].full, `${room}`); if (read.includes(all[0])) assert.ok(!read.at(-1)!.face, `${room}`)
    assert.deepEqual(order(wall).sort((a, b) => a - b), all.map((_, i) => i)); inTime(layColumns(records, room), records, `${room}`)
  }
})
test('a phone opens on the newest photo of somebody, alone and as wide as the row, and never on a gravestone', () => {
  const photo = (shape: number, more: Partial<Shape> = {}): Shape => ({ shape, strip: false, cap: 2000, year: 2000, face: true, ...more }), first = (all: Shape[], room = 350) => layPhone(all, room)[0]
  const rest = Array.from({ length: 7 }, () => photo(1.4)), alone = first([photo(1.5), ...rest]); assert.equal(alone.cols.length, 1); assert.equal(alone.cols[0][0].w, 340)
  for (const x of [photo(1.1), photo(1.5, { face: false }), photo(1.5, { cap: 200 })]) assert.ok(first([x, ...rest]).cols.length > 1)
  assert.ok(layPhone([photo(1.5), ...rest], 350).slice(1).some((r) => r.cols.length > 1), 'and the rest hang side by side')
  const stone = photo(0.6, { face: false, stone: true, year: 2011 }); assert.equal(first([stone, ...rest]).cols[0][0].i, 1)
})
test('a caption is never narrower than its longest word, and on a phone it has room to stay short', () => {
  const type: Type = { title: (t) => t.length * 9, small: (t) => t.length * 7, lines: [21, 20] }
  assert.ok(leastOf('Beatrix Merrowsdaughter', '1885', type) >= 15 * 9); assert.ok(leastOf('A farm', '1885, Merrowsdaughter', type) >= 15 * 7)
  const long = 'Barnaby Merrow and Beatrix Merrowsdaughter Fenwick', least = leastOf(long, 'About 1885', type, PHONE.lines, 400); assert.ok(linesAt(long.split(' ').map(type.title), 9, least) <= 3); assert.equal(leastOf(long, '', type, [1, 1], 150) <= 153, true)
  const pic = (shape: number, least = 0, i = 0): Shape => ({ shape, strip: false, cap: 1200, year: 1900 - i, least })
  for (const room of [320, 335, 350, 390, 700, 1100, 1500]) for (let at = 0; at < 12; at++) {
    const all = Array.from({ length: 24 }, (_, i) => pic(0.5 + ((i * 7) % 11) / 8, i % 12 === at ? 150 : 0, i)), rows = room < 640 ? layPhone(all, room) : layColumns(all, room, room < 800 ? SIDEWAYS : COLUMNS)
    for (const c of rows.flatMap((r) => r.cols.flat())) assert.ok(c.room >= (all[c.i].least ?? 0) - 0.01, `${c.room} at ${room}`)
    for (const r of rows) assert.ok(total(r.cols, room < 640 ? PHONE.gap : COLUMNS.gap) <= room + 0.5, `past the edge at ${room}`)
  }
})
test('on a phone a small picture at the edge of a batch still finds one to share its row', () => {
  const page = (year: number, shape: number, cap = 1500): Shape => ({ shape, strip: false, cap, year }), strip = (year: number): Shape => ({ shape: 9, strip: true, cap: 2000, year })
  for (let before = 8; before < 40; before++) for (const room of [320, 335, 350]) {
    const all = [...Array.from({ length: before }, (_, i) => page(1900 - i * 0.5, 1.3)), page(1855, 1.14), page(1850, 1.69), page(1850, 0.75, 126), ...Array.from({ length: 12 }, (_, i) => strip(1848 - i)), ...Array.from({ length: 16 }, (_, i) => page(1831 - i * 4, 1.3))]
    const row = layPhone(all, room).find((r) => r.cols.flat().some((c) => c.i === before + 2))!
    assert.ok(row.cols.length > 1, `${before} before it, at ${room}`)
  }
})
test('a phone’s records open on the ones picked for it, one to a row, and a tall one shows only a part', () => {
  const strip = (year: number): Shape => ({ shape: 5, strip: true, cap: 900, year }), all = [strip(2009), strip(1906), { ...strip(1900) }, { shape: 1.14, strip: false, cap: 877, year: 1841 }]
  const rows = layPhone(all.map((x, i) => ({ ...x, lead: [undefined, { n: 1, part: null }, { n: 0, part: null }, { n: 2, part: [0, 0.25] as [number, number] }][i] })), 350)
  assert.deepEqual(order(rows), [2, 1, 3, 0]); assert.ok(rows.every((r) => r.cols.length === 1))
  const c = rows[2].cols[0][0]; assert.equal(c.w, 340); assert.ok(Math.abs(c.part![1] - c.h * 0.25) < 1e-9 && tallOf([c]) === c.part![1])
})
test('on a phone a strip that nearly fits shows whole, and a longer one is a window that hides at least a third of it', () => {
  const cell = (shape: number, room = 350) => layPhone([{ shape, strip: true, cap: 4000, year: 1900 }], room)[0].cols[0][0]
  for (const shape of [2.4, 3.8, 4.6, 5.3]) assert.ok(cell(shape).w <= 340.01, `${shape} fits`)
  for (let shape = 2; shape < 24; shape += 0.1) for (const room of [320, 350, 390]) { const { w, h } = cell(shape, room), shown = (room - 10) / w; assert.ok(shown > 0.999 || shown <= 0.661, `${shape.toFixed(1)} at ${room}: ${shown}`); assert.ok(h >= THIN - 0.01) }
})
test('the wall may start a strip at another spot, and does without one when there’s none', () => {
  const all = gather(family([person('p1', [pic('a', 900, 100), pic('b', 900, 90)])])), made: Made = { pages: {}, starts: { a: 0.5, b: 0.2 }, leads: { a: 0 }, rows: {}, lines: {}, places: {}, first: {}, together: [] }, at = (id: string) => all[named(all, id)]
  assert.deepEqual([startOf(made, at('a')), leadOf(made, at('a')), leadOf(made, at('b'))], [0.5, 0, 0.2])
})

test('a picture only one story uses is never on the wall, by its address or behind the arrows, and one with no mark is', () => {
  const both = { sizes: [{ w: 900, src: 'img/both.webp' }] }
  const all = gather(family([person('p1', [pic('list', 900, 300, { wall: false }), pic('garden', 900, 600, { kind: 'Photo', wall: false }), pic('plain', 900, 700), pic('shared', 900, 600, { ...both, wall: false })]), person('p2', [pic('shared-too', 900, 600, { ...both, people: ['p2'] })])]))
  assert.deepEqual(all.map((x) => x.id).sort(), ['plain', 'shared-too']); assert.deepEqual(all[named(all, 'shared-too')].people, ['p2'])
  for (const id of ['list', 'garden', 'shared']) assert.equal(named(all, id), -1, id)
  for (const sort of ['photos', 'records'] as const) assert.ok(only(all, sort).every((x) => x.pic.wall === undefined))
})
test('any view’s pictures open in its own order, each once, and a story keeps its own words', () => {
  const mine = [pic('b', 900, 600), pic('a', 900, 600), pic('b2', 900, 600, { sizes: [{ w: 900, src: 'img/b.webp' }] })], f = family([person('p1', mine)]), out = piecesFor(f, [mine[1], mine[0], mine[1]])
  assert.deepEqual(out.map((x) => x.id), ['a', 'b']); assert.equal(out[0], gather(f).find((x) => x.id === 'a'), 'with everything the wall says about it')
  assert.deepEqual(piecesFor(f, [{ ...mine[1], caption: 'What the story says.' }])[0].says.map((y) => y.caption), ['What the story says.'])
})
test('a page two pictures share opens under the title and the words of the one somebody came from', () => {
  const page = { sizes: [{ w: 900, src: 'img/card.webp' }] }, many = pic('many', 900, 600, { ...page, title: 'Walter and Ada on the card', caption: 'It names them both.', people: ['p1', 'p2'], zoom: [0.5, 0.1, 0.4, 0.1] }), hers = pic('hers', 900, 600, { ...page, title: 'Nell on the card', caption: 'Nell is on the fourth line.', people: ['p3'], unsure: 'Two Nells lived there.', zoom: [0, 0.3, 0.3, 0.1] })
  const named_ = (id: string, first: string, pictures: Picture[]) => ({ ...person(id, pictures), name: { full: `${first} Merrow`, short: `${first} Merrow`, first, last: 'Merrow', known: true } }), f = family([named_('p1', 'Walter', [many]), named_('p2', 'Ada', [many]), named_('p3', 'Nell', [hers])])
  const [wall] = gather(f), [a] = piecesFor(f, [hers]), [b] = piecesFor(f, [many])
  assert.equal(gather(f).length, 1); assert.equal(wall.title, many.title); assert.equal(b, wall, 'the wall has the one with the most people')
  assert.deepEqual([a.title, a.says.map((y) => y.id), a.people], [hers.title, ['hers', 'many'], ['p3', 'p1', 'p2']]); assert.equal(a.id, wall.id, 'and it’s still that place on the wall')
  assert.deepEqual(rowOf(NONE, a), [...hers.zoom!, 0], 'the gold is on their line')
  assert.deepEqual(a.says.map((y) => y.unsure), ['Two Nells lived there.', undefined], 'why we aren’t sure stays with the one it’s about')
  // Somebody with both has the page once, with the words of the one that was pressed.
  assert.deepEqual(piecesFor(f, [many, hers], 1, 'hers').map((x) => x.title), [hers.title]); assert.deepEqual(piecesFor(f, [many, hers], 1, 'many').map((x) => x.title), [many.title])
})
test('one that’s kept off Artifacts isn’t on the wall and has no address there, and still opens from somebody’s page and is their round face', () => {
  const face = { face: [{ w: 120, src: 'img/f.webp' }] }, f = family([person('p1', [pic('porch', 900, 700, { kind: 'Photo', artifacts: false, ...face }), pic('letter', 900, 700)])]), all = gather(f)
  assert.deepEqual(all.map((x) => x.id), ['letter']); assert.equal(all.some((x) => x.id === 'porch' || x.also.includes('porch')), false, 'so a link to it finds nothing')
  assert.deepEqual(piecesFor(f, f.get('p1')!.pictures).map((x) => x.id), ['porch', 'letter']); assert.equal(f.get('p1')!.pictures.find((x) => x.face)!.id, 'porch')
})
test('a picture only one story uses opens from its story, and still never hangs on the wall', () => {
  const x = pic('only', 900, 600, { kind: 'Photo', wall: false }), f = family([person('p1', [x, pic('plain', 900, 700)])])
  assert.deepEqual(piecesFor(f, [x]).map((y) => y.id), ['only']); assert.deepEqual(gather(f).map((y) => y.id), ['plain']); assert.equal(named(gather(f), 'only'), -1)
})
test('opened from any view, a whole page comes only from the list, and never from 1950 on, for a page with no year, or when its license says no changes', () => {
  const all = [pic('listed', 900, 100), pic('not-listed', 900, 100), pic('census-1950', 900, 100, { year: 1950 }), pic('undated', 900, 100, { year: null }), pic('kept-whole', 900, 100, { whole: true }), pic('one-story', 900, 100, { wall: false }), pic('one-story-listed', 900, 100, { wall: false })], f = family([person('p1', all)])
  const page: Page = { width: 2000, height: 2600, sizes: [{ w: 2000, src: 'x.webp' }], at: null, lines: [] }, pages = Object.fromEntries(['listed', 'census-1950', 'undated', 'kept-whole', 'one-story-listed'].map((id) => [id, page])), made: Made = { pages, starts: {}, leads: {}, rows: {}, lines: {}, places: {}, first: {}, together: [] }
  assert.deepEqual(piecesFor(f, all).filter((x) => pageOf(made, x)).map((x) => x.id), ['listed', 'one-story-listed'])
})
test('a record about somebody living doesn’t open from any view', () => {
  const x = pic('theirs', 900, 100), photo = pic('photo', 900, 600, { kind: 'Photo' }), f = family([{ ...person('p1', [x, photo]), living: true }])
  assert.deepEqual(piecesFor(f, [x, photo]).map((y) => y.id), ['photo'])
})
test('a very big wall doesn’t take more work than it should', () => {
  // Counts how often the layout looks at a picture, not the time, so a busy Mac gets the same answer. It's 30 and 10 million today, about a second or less of each on a quiet one.
  for (const [most, wall] of [[45e6, (all: Shape[]) => layPhone(all, 350)], [16e6, (all: Shape[]) => layColumns(all, 1211)]] as const) {
    let looks = 0; const all = Array.from({ length: 1200 }, (_, n) => new Proxy<Shape>({ shape: n % 5 === 0 ? 6 : 1.4, strip: n % 5 === 0, cap: 900, year: 2000 - Math.floor(n / 60) * 10 }, { get: (x, k) => { looks++; return Reflect.get(x, k) } }))
    assert.equal(order(wall(all)).length, 1200); assert.ok(looks > 1e6 && looks < most, `${looks} looks`)
  }
})
test('a line under a title that only says the names and the year again isn’t shown', () => {
  const had = ['Walter and Ada', 'About 2009', 'Walter Merrow', 'Ada Merrow']
  for (const t of ['Walter and Ada Merrow, 2009.', 'Ada with Walter, about 2009.', 'Walter’s photo.']) assert.equal(saysMore(t, had), false, t)
  for (const t of ['Walter and Ada at dinner, 2009.', 'Walter and Ada, 2010.', 'Walter, a baker.']) assert.equal(saysMore(t, had), true, t)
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
    assert.ok(p.wide <= w && tall <= h + 0.01, `${at}: bigger than its frame`); assert.ok(p.wide / pw <= width + 0.01, `${at}: past its own pixels`)
    assert.ok(l[3] / ph <= LINES_TALL * 1.06, `${at}: the gold is most of it`)
  }
})
test('a record’s part starts a little higher than its middle, with its lines still in it', () => {
  const l: Row = [0.1, 0.4, 0.7, 0.04, 0], page = sheetOf([[0.1, 0.4, 0.7, 0.04]]), [a, b] = [0, LIFT].map((up) => partOf(page, [l], 834, 706, false, up)!), px = (a.at[1] - b.at[1]) * 1.25 * (b.wide / b.at[2])
  assert.ok(Math.abs(px - LIFT) < 0.01, `${px}`); assert.deepEqual(a.at[3], b.at[3]); assert.ok(b.at[1] + b.at[3] >= 0.44)
})
test('a record’s part fills its frame, and stops in the white between two lines when that’s close', () => {
  const l: Row = [0.1, 0.4, 0.7, 0.04, 0], page = sheetOf([[0.1, 0.4, 0.7, 0.04]]), of = (white?: Page['white']) => partOf({ ...page, white }, [l], 834, 706, false, LIFT)!, all = of(), end = all.at[1] + all.at[3], px = all.at[2] / (1.25 * all.wide)
  assert.ok(Math.abs(all.at[3] / px - 706) < 0.01, 'as tall as its frame'); const ends = (white: Page['white']) => { const p = of(white); assert.deepEqual([p.at[0], p.at[1], p.at[2]], [all.at[0], all.at[1], all.at[2]]); return Math.round((end - p.at[1] - p.at[3]) / px) }
  assert.equal(ends([[end - 60 * px, end - 40 * px], [end - 20 * px, end - 12 * px], [end + 4 * px, end + 9 * px]]), 12, 'under the last whole line'); assert.equal(ends([[end - 5 * px, end + 5 * px]]), 0, 'already in the white')
  assert.equal(ends([[end - 90 * px, end - (UP_TO_WHITE + 1) * px]]), 0, 'too far up'); assert.equal(ends([]), 0)
})
test('a census opens on the names, and a record that is most of its page opens by itself', () => {
  const row: Row = [0.05, 0.5, 0.9, 0.02, 0], page = sheetOf([[0.05, 0.5, 0.9, 0.02]]), all = partOf(page, [row], 834, 706)!.at, names = partOf(page, [row], 834, 706, true)!.at
  assert.ok(all[2] >= 0.9); assert.ok(names[2] < 0.6 && names[0] <= 0.05 && names[0] > 0.03)
  assert.equal(partOf(page, [[0.1, 0.03, 0.8, 0.93, 0]], 834, 706), null); assert.equal(partOf(page, [], 834, 706), null)
})
test('the gold on a page is the family’s lines: read off by eye first, then the finds list, and never the head of the page', () => {
  const lines: Page['lines'] = [[0, 0, 1, 0.1], [0.1, 0.5, 0.8, 0.1]], all = gather(family([person('p1', [pic('a', 900, 200), pic('b', 900, 190), pic('c', 900, 180), pic('d', 900, 170)])])), get = (id: string) => all[named(all, id)]
  const made: Made = { pages: { a: sheetOf([lines[1]], 4000, 5000, [0.1, 0.5, 0.8, 0.1]), b: sheetOf(lines), c: sheetOf(lines), d: sheetOf(lines) }, starts: {}, leads: {}, rows: { a: [0, 0.5, 1, 0.5, 0], b: [0, 0.5, 1, 0.5, 0] }, lines: { b: [1], c: [[0.2, 0.52, 0.3, 0.02, 0]], d: [] }, places: {}, first: {}, together: [] }
  const gold = (id: string) => goldOf(made, get(id), made.pages[id])
  assert.deepEqual(gold('a'), [[0.1, 0.55, 0.8, 0.05, 0]]); assert.deepEqual(gold('b'), [[...lines[1], 0]], 'pieced together, so a row on it says nothing about the page'); assert.deepEqual(gold('c'), [[0.2, 0.52, 0.3, 0.02, 0]])
  assert.equal(pageOf(made, get('d')), null, 'none of its lines are the family’s, so it’s another page of the book')
})

// The real list, when somebody points at it: DEWEY_SITE=<data folder>/site/next/data/site.json. It prints counts and nothing else.
const real = process.env.DEWEY_SITE
for (const dense of [1, 2]) test(`the real wall, at every width, on a ${dense}x screen`, { skip: !real || !existsSync(real) }, () => {
  const all = gather(buildFamily(JSON.parse(readFileSync(real!, 'utf8')) as Site), dense), marked = all.filter((x) => x.strip && x.pic.max && x.cap / x.shape < THIN).length
  let walls = 0, short = 0
  for (const sort of ['all', 'photos', 'records'] as const) for (let w = 590; w <= 1700; w += 37) { walls++; short += onDesk(only(all, sort), w) }
  for (let w = 280; w < 640; w += 9) { onPhone(only(all, 'records'), w, marked); for (const d of halves(only(all, 'photos'))) onPhone(d.pieces, w, marked) }
  for (const w of LOW) { onDesk(only(all, 'records'), w, SIDEWAYS); for (const d of halves(only(all, 'photos'))) onDesk(d.pieces, w, SIDEWAYS) }
  assert.ok(short < walls, 'hardly any row stops short')
  console.log(`${all.length} pictures, ${all.filter((x) => x.strip).length} strips, ${marked} kept thinner by the finds list. ${short} rows stop short in ${walls} walls`)
})
