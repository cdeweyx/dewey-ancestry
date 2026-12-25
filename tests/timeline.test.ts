import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { buildFamily } from '../app/src/data/family.ts'
import type { Person, Picture, Site, When } from '../app/src/data/types.ts'
import { allLives, apart, chain, closeFamily, pack, scaleFor, shared, together } from '../app/src/views/timeline/lives.ts'
import { frameFor, readMoments } from '../app/src/views/timeline/moments.ts'

const NOW = 2026
const w = (text: string): When => ({ year: Number(/\d+/.exec(text)![0]), about: /about|before|after/.test(text), text })
type Bit = { born?: string; died?: string; living?: boolean; from?: [string, 'father' | 'mother', Person['parents'][0]['label']?][]; spouses?: string[]; home?: number; back?: number }
const make = (id: string, b: Bit): Person => ({
  id, name: { full: `${id} Merrow`, short: `${id} Merrow`, first: id, last: 'Merrow', known: true }, living: !!b.living, back: b.back ?? 1, relation: '', spouses: b.spouses ?? [], children: [],
  parents: (b.from ?? []).map(([id, role, label]) => ({ id, role, ...(label ? { label } : {}) })), born: b.born ? w(b.born) : null, died: b.died ? w(b.died) : null,
  places: b.home ? [{ kind: 'home', year: b.home, until: null, about: false, name: 'Akron, Ohio', lat: null, lon: null, close: null }] : [], proof: null, story: null, lines: [], pictures: [],
})
const family = (all: Record<string, Bit>) => { const f = buildFamily({ format: 1, people: Object.entries(all).map(([id, b]) => make(id, b)), relatives: [] } as unknown as Site), { lives, lost } = allLives(f, NOW); return { f, lives, lost, at: new Map(lives.map((l) => [l.p.id, l])) } }

test('a line is solid only between years somebody was surely living, and every other end is marked', () => {
  const { at, lost } = family({
    you: { born: '1990', living: true, back: 0 }, Ann: { born: '1900', died: '1970' }, Bo: { born: 'about 1850', died: 'before 1920', home: 1880 }, Cy: { born: '1800' }, Di: { died: 'after 1702' }, Ed: { home: 1640 },
  })
  const line = (id: string) => { const l = at.get(id)!; return [l.from, l.to, l.start, l.end] }
  assert.deepEqual(line('you'), [1990, NOW, 'known', 'today']); assert.deepEqual(line('Ann'), [1900, 1970, 'known', 'known'])
  assert.deepEqual(line('Bo'), [1850, 1880, 'dots', 'dots']); assert.deepEqual(line('Cy'), [1800, 1800, 'known', 'dots'])
  assert.deepEqual(line('Di'), [1702, 1702, 'dots', 'dots']); assert.deepEqual(line('Ed'), [1640, 1640, 'dots', 'dots']); assert.equal(lost.length, 0)
})
test('a child’s birth says a mother was living that year and a father the year before', () => {
  const { at } = family({ you: { born: '1990', living: true, back: 0 }, Kid: { born: '1850', died: '1900', from: [['Ma', 'mother'], ['Pa', 'father']] }, Ma: { born: '1820' }, Pa: { born: '1815' } })
  assert.equal(at.get('Ma')!.to, 1850); assert.equal(at.get('Pa')!.to, 1849)
})
test('somebody with only a name sits near their family, all in dots, and nobody goes missing', () => {
  const { at, lives, lost } = family({ you: { born: '1990', living: true, back: 0 }, Kid: { born: 'about 1700', from: [['Gran', 'mother']] }, Gran: {}, Alone: {} })
  assert.ok(at.get('Gran')!.guess && at.get('Gran')!.from < 1700); assert.equal(shared(at.get('Gran')!, at.get('Kid')!), 0)
  assert.deepEqual(lost.map((p) => p.id), ['Alone']); assert.equal(lives.length + lost.length, 4)
})
test('no two lines in a row touch, and a year is in one place whatever the row', () => {
  const site = JSON.parse(readFileSync(new URL('../samples/family.json', import.meta.url), 'utf8'))
  const f = buildFamily({ ...site, people: site.people.map((p: any) => ({ ...p, name: p.name ?? { full: 'Living', short: 'Living', first: '', last: '', known: false }, born: p.born ?? null, died: p.died ?? null, places: p.places ?? [], lines: [], pictures: [] })), relatives: [] }), { lives, lost } = allLives(f, NOW)
  assert.equal(lives.length + lost.length, f.people.length)
  for (const width of [1360, 700, 320]) {
    const s = scaleFor(lives, width, NOW, [13, 2]), k = { dots: 11, gap: 4, least: 3 }, { bars, rows } = pack(lives, s, k), last = new Array(rows).fill(-Infinity)
    assert.equal(bars.length, lives.length)
    for (const b of [...bars].sort((m, n) => m.a - n.a)) { assert.ok(b.a >= last[b.row] + k.gap - 1e-9); last[b.row] = b.z; if (b.life.end !== 'today') assert.equal(b.x0, s.x(b.life.from)) }
  }
})
const three = () => family({
  you: { born: '1990', living: true, back: 0, from: [['Ma', 'mother']] }, Ma: { born: '1960', living: true, from: [['Gran', 'mother', 'On record']] }, Gran: { born: '1910', died: '2000', back: 2, from: [['Old', 'father', 'Probably']] },
  Old: { born: '1830', died: '1920', back: 3, from: [['Far', 'father', 'Family story']] }, Far: { born: '1750', died: '1840', back: 4 },
})
test('lives that reach back go as far as the links allow, and each says how sure its line is', () => {
  const { f, at } = three(), go = (l: any) => chain(f, at, l).map((x) => [x.life.p.id, x.shared, x.label])
  assert.deepEqual(go('On record'), [['you', 0, 'On record'], ['Gran', 10, 'On record']])
  assert.deepEqual(go('Probably').at(-1), ['Old', 10, 'Probably']); assert.deepEqual(go('Family story').at(-1), ['Far', 10, 'Family story'])
})
test('close family comes nearest first, with how far apart they were in plain words', () => {
  const { f, at } = three(), kin = closeFamily(f, at, 'Gran'), me = f.get('Gran')!
  assert.deepEqual(kin.map((k) => [k.life.p.id, k.word]), [['Old', 'Father'], ['Ma', 'Child'], ['you', 'Grandchild']])
  assert.deepEqual(kin.map((k) => apart(f, k, me, 'Gran')), ['80 when Gran was born', 'Born when Gran was 50', 'Born when Gran was 80'])
  assert.ok(together(at.get('Gran')!, at.get('you')!) && !together(at.get('Old')!, at.get('Ma')!))
})
test('moments come oldest first, and a picture or a person this family doesn’t have is left out', () => {
  const { f, at } = three(), m = (id: string, year: number, more = {}) => ({ id, year, title: 'A title', text: 'Some words.', ...more })
  const got = readMoments(f, { moments: [m('b', 1900, { people: ['Gran', 'nobody', 'Gran'], picture: 'gone', label: 'We don’t know' }), m('a', 1800), m('a', 1850), { id: 'bad' }] }, at)
  assert.deepEqual(got.map((x) => x.id), ['a', 'b']); assert.deepEqual(got[1].people.map((p) => p.id), ['Gran']); assert.equal(got[1].pic, null); assert.equal(got[1].label, "We don't know")
  assert.deepEqual(readMoments(f, null, at), [])
  const back = readMoments(f, { moments: [m('c', 1990, { chain: 'Probably', title: '{Lives} lives back to {year}' })] }, at)
  assert.equal(back[0].title, 'Three lives back to 1830')
})
test('a picture that may not be cut is always shown whole', () => {
  const x = (width: number, height: number, more = {}) => ({ width, height, kind: 'Record', zoom: null, ...more }) as unknown as Picture
  for (const small of [true, false]) { const w = frameFor(x(2000, 3000, { whole: true }), small); assert.equal(w.ratio, 2 / 3); assert.equal(w.cut, null) }
  assert.equal(frameFor(x(3000, 400), false).how, 'strip'); assert.equal(frameFor(x(300, 435), false).how, 'small')
  assert.equal(frameFor(x(2000, 3000, { zoom: [0, 0.95, 1, 0.05] }), false).at, '50% 100%')
})
