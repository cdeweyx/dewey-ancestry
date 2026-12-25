import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test, { after } from 'node:test'
import sharp from 'sharp'
import { buildFamily } from '../app/src/data/family.ts'
import type { Person, Picture, Site, When } from '../app/src/data/types.ts'
import { overlap, allLives, apart, apartFrom, beside, besideOf, called, chain, closeFamily, company, inOrder, opensOn, pack, rowWords, scaleFor, shared, shorter, together } from '../app/src/views/timeline/lives.ts'
// @ts-expect-error a plain script
import { chainMoment, cleanMoments, copyMoments, pictured, ruleIn, shorten } from '../app/src/views/timeline/moments.mjs'
import { fitOf, partOf, staysWhole, windowOn } from '../app/src/ui/fit.ts'
import { CLEAR, EDGE, floorFor, slideBy, yearCut } from '../app/src/views/timeline/slide.ts'
import { frameFor, hadMoments, lastWord, loadMoments, readMoments, type Lived } from '../app/src/views/timeline/moments.ts'
// @ts-expect-error a plain script
import { pack as buildSite } from '../tools/site/pack.mjs'

const NOW = 2026
const w = (text: string): When => ({ year: Number(/\d{4}/.exec(text)![0]), about: /about|before|after/.test(text), text })
type Bit = { born?: string; died?: string; living?: boolean; from?: [string, 'father' | 'mother', Person['parents'][0]['label']?][]; spouses?: string[]; home?: number; back?: number }
const make = (id: string, b: Bit): Person => ({
  id, name: { full: `${id} Merrow`, short: `${id} Merrow`, first: id, last: 'Merrow', known: true }, living: !!b.living, back: b.back ?? 1, relation: '', spouses: b.spouses ?? [], children: [],
  parents: (b.from ?? []).map(([id, role, label]) => ({ id, role, ...(label ? { label } : {}) })), born: b.born ? w(b.born) : null, died: b.died ? w(b.died) : null,
  places: b.home ? [{ kind: 'home', year: b.home, until: null, about: false, name: 'Akron, Ohio', lat: null, lon: null, close: null }] : [], proof: null, story: null, lines: [], pictures: [],
})
const family = (all: Record<string, Bit>) => { const f = buildFamily({ format: 1, people: Object.entries(all).map(([id, b]) => make(id, b)), relatives: [] } as unknown as Site), { lives, lost } = allLives(f, NOW); return { f, lives, lost, at: new Map(lives.map((l) => [l.p.id, l])) } }

const aLife = (p: Person, from: number, to: number, shared = 0): Lived => ({ p, from, to, shared, open: [false, false], years: '', why: '', records: [] })
/** What each of somebody's close family says beside their name. */
const kinSays = (all: Record<string, Bit>, id: string) => { const { f, at } = family(all); return Object.fromEntries(closeFamily(f, at, id).map((k) => [k.life.p.id, apart(f, k, f.get(id)!, id)])) }
test('a file of moments that doesn’t come is a failure to try again, and is never kept as an empty list', async () => {
  const { f, at } = three(), real = globalThis.fetch, one = { id: 'mill', year: 1788, title: 'The mill burns', text: 'It burned.' }
  const say = (body: string, status = 200) => { globalThis.fetch = async () => new Response(body, { status }) }
  try {
    for (const [body, status] of [['', 404], ['', 500], ['<!doctype html><title>x</title>', 200], ['{}', 200], ['null', 200], ['{"moments": [', 200]] as const) { say(body, status); await assert.rejects(loadMoments(f, 'a/', at), `${status} ${body}`); assert.equal(hadMoments(f, 'a/'), null) }
    say('{"moments": []}'); assert.deepEqual(await loadMoments(f, 'a/', at), []); assert.equal(hadMoments(f, 'a/'), null, 'an empty one is asked for again')
    say(JSON.stringify({ moments: [one] })); assert.equal((await loadMoments(f, 'a/', at)).length, 1); assert.equal(hadMoments(f, 'a/')?.[0].id, 'mill'); assert.equal(hadMoments(f, 'b/'), null)
  } finally { globalThis.fetch = real }
})
test('an age is counted from both dates, and with only the years to go by it says "about"', () => {
  const born = (ma: string, kit: string) => kinSays({ Kit: { born: kit, died: '1950', from: [['Ma', 'mother']] }, Ma: { born: ma, died: '1940' } }, 'Kit').Ma
  assert.equal(born('December 31, 1870', 'January 1, 1900'), '29 when Kit was born'); assert.equal(born('January 1, 1870', 'January 1, 1900'), '30 when Kit was born'); assert.equal(born('June 5, 1870', 'June 4, 1900'), '29 when Kit was born')
  for (const [ma, kit] of [['1870', '1900'], ['1870', 'January 1, 1900'], ['December 31, 1870', '1900'], ['December 1870', 'January 1, 1900'], ['about 1870', 'January 1, 1900'], ['December 32, 1870', 'January 1, 1900']]) assert.equal(born(ma, kit), 'About 30 when Kit was born', `${ma} and ${kit}`)
  assert.equal(born('January 5, 1690', 'January 1, 1720'), 'About 30 when Kit was born', 'a day before March 25 could be in either of two years back then'); assert.equal(born('June 5, 1690', 'June 1, 1720'), '29 when Kit was born')
  const ma = kinSays({ Kit: { born: 'January 1, 1900', died: '1950', from: [['Ma', 'mother']] }, Ma: { born: 'December 31, 1870', died: '1940' } }, 'Ma'); assert.equal(ma.Kit, 'Born when Ma was 29')
})
test('nobody can work out a living person’s birthday: their years are all that’s counted, whatever the file has', () => {
  const all = (living: boolean): Record<string, Bit> => ({ you: { born: 'January 1, 2000', living: true, back: 0, from: [['Ma', 'mother'], ['Pa', 'father']] }, Pa: { born: 'May 1, 1960', died: 'November 1, 1999' }, Sib: { born: 'May 3, 1996', living: true, from: [['Ma', 'mother']] }, Ma: { born: 'December 31, 1970', died: living ? undefined : 'March 1, 2020', living, from: [['Gran', 'mother']] }, Gran: { born: 'June 9, 1940', died: 'May 1, 2001' } })
  for (const living of [true, false]) {
    assert.deepEqual(kinSays(all(living), 'you'), { Ma: 'About 30 when you was born', Pa: 'Died the year before you was born', Sib: 'About 4 years older', Gran: 'About 60 when you was born' })
    assert.equal(kinSays(all(living), 'Ma').you, 'Born when Ma was about 30'); assert.equal(kinSays(all(living), 'Gran').you, 'Born when Gran was about 60')
  }
  assert.equal(kinSays(all(true), 'Ma').Gran, 'About 30 when Ma was born'); assert.equal(kinSays(all(false), 'Ma').Gran, '30 when Ma was born', 'two people who’ve died, both dates known')
  const { f, at } = family({ you: { born: 'May 3, 1996', living: true, back: 0, from: [['Pa', 'father', 'On record']] }, Pa: { born: 'March 4, 1950', died: '2020', from: [['Old', 'father', 'On record']] }, Old: { born: '1900', died: '1990', back: 2, from: [['Far', 'father', 'On record']] }, Far: { born: '1830', died: '1920', back: 3 } })
  const told = readMoments(f, { moments: [{ id: 'chain', year: 1996, title: 'x', text: 'x', chain: 'On record' }] }, at)[0].chain!; assert.equal(told[0].years, 'born 1996'); assert.ok(told.every((l) => !/May|March/.test(l.years)))
  assert.equal(overlap(aLife(family(all(true)).f.get('Gran')!, 1940, 2001, 5), aLife(family(all(true)).f.get('Sib')!, 1996, NOW)), 'about 5 years')
})
test('years older, and years before a birth, are counted the same way', () => {
  const pair = (kit: string, sib: string) => kinSays({ Kit: { born: kit, died: '1990', from: [['Pa', 'father']] }, Sib: { born: sib, died: '1980', from: [['Pa', 'father']] }, Pa: { born: '1860', died: '1950' } }, 'Kit').Sib
  assert.deepEqual([['May 1, 1900', 'June 1, 1896'], ['May 1, 1900', 'April 1, 1896'], ['1900', '1896'], ['1900', '1899'], ['January 9, 1900', 'March 1, 1899'], ['1900', '1901'], ['1900', '1900'], ['1900', 'about 1900']].map(([a, b]) => pair(a, b)), ['3 years older', '4 years older', 'About 4 years older', 'About a year older', 'Less than a year older', 'About a year younger', 'Born the same year', 'About the same age'])
  const pa = (kit: string, died: string) => kinSays({ Kit: { born: kit, died: '1990', from: [['Pa', 'father']] }, Pa: { born: 'May 1, 1860', died } }, 'Kit').Pa
  assert.deepEqual([['May 1, 1900', 'June 1, 1899'], ['May 1, 1900', 'January 1, 1900'], ['1900', '1899'], ['1900', 'about 1899'], ['1900', '1897'], ['May 1, 1900', 'March 1, 1897'], ['May 1, 1900', 'May 1, 1900']].map(([a, b]) => pa(a, b)), ['Died less than a year before Kit was born', 'Died less than a year before Kit was born', 'Died the year before Kit was born', 'Died about a year before Kit was born', 'Died about 3 years before Kit was born', 'Died 3 years before Kit was born', '40 when Kit was born'])
})
test('a whole date draws a line as solid as a plain year does, and two lives in a chain say how long they overlapped', () => {
  const { f, at } = family({ Ann: { born: 'March 4, 1850', died: 'May 1920' }, Bo: { born: '1850 or 1851', died: 'before May 1920' }, Cy: { born: 'June 1, 1910', died: '1990' }, Di: { born: '1800', died: 'May 1, 1920' } })
  const ends = (id: string) => [at.get(id)!.start, at.get(id)!.end]; assert.deepEqual(ends('Ann'), ['known', 'known']); assert.deepEqual(ends('Bo'), ['dots', 'dots'])
  const l = (id: string, shared = 0) => aLife(f.get(id)!, at.get(id)!.from, at.get(id)!.to, shared)
  assert.equal(overlap(l('Di', 10), l('Cy')), '9 years'); assert.equal(overlap(l('Ann', 10), l('Cy')), 'about 10 years'); assert.equal(overlap(l('Ann', 1), l('Cy')), 'about a year')
})

test('a line is solid only between years somebody was surely living, and every other end is marked', () => {
  const { at, lost } = family({
    you: { born: '1990', living: true, back: 0 }, Ann: { born: '1900', died: '1970' }, Bo: { born: 'about 1850', died: 'before 1920', home: 1880 }, Cy: { born: '1800' }, Di: { died: 'after 1702' }, Ed: { home: 1640 },
  })
  const line = (id: string) => { const l = at.get(id)!; return [l.from, l.to, l.start, l.end] }
  assert.deepEqual(line('you'), [1990, NOW, 'known', 'today']); assert.deepEqual(line('Ann'), [1900, 1970, 'known', 'known'])
  assert.deepEqual(line('Bo'), [1850, 1880, 'dots', 'dots']); assert.deepEqual(line('Cy'), [1800, 1800, 'known', 'dots'])
  assert.deepEqual(line('Di'), [1702, 1702, 'dots', 'dots']); assert.deepEqual(line('Ed'), [1640, 1640, 'dots', 'dots']); assert.equal(lost.length, 0)
})
test('a year only the family tree gives is drawn like any other, and its age reads like any other', () => {
  const { f } = family({ Kit: { born: '1830', died: '1900', from: [['Ma', 'mother']] }, Ma: { born: '1800', died: '1870' } }), ma = f.get('Ma')!, kit = f.get('Kit')!
  ma.born!.label = 'Family story'; ma.died!.label = 'Probably'; kit.born!.label = 'Probably'
  const { lives } = allLives(f, NOW), at = new Map(lives.map((l) => [l.p.id, l])), l = at.get('Ma')!
  assert.deepEqual([l.from, l.to, l.start, l.end], [1800, 1870, 'known', 'known']); assert.equal(apart(f, closeFamily(f, at, 'Kit')[0], kit, 'Kit'), 'About 30 when Kit was born')
  ma.born!.label = "We don't know"; assert.equal(allLives(f, NOW).lives[0].start, 'dots')
})
test('a living person’s line is always solid, and their age carries no doubt from a label', () => {
  const { f, at } = family({ you: { born: '1990', living: true, back: 0, from: [['Ma', 'mother']] }, Ma: { born: 'about 1960', living: true }, Sib: { living: true } })
  for (const l of at.values()) assert.deepEqual([l.start, l.end, l.guess], ['known', 'today', false], l.p.id)
  assert.equal(at.get('Sib')!.from, NOW, 'with no birth year, only the year we’re sure of')
  f.get('you')!.born!.label = 'Family story'; const ma = f.get('Ma')!; ma.born = { ...ma.born!, about: false, text: '1960', label: 'Family story' }
  assert.equal(apart(f, closeFamily(f, at, 'you').find((k) => k.life.p === ma)!, f.get('you')!, 'Kit'), 'About 30 when Kit was born')
})
test('no line runs past today: a death we aren’t sure of, but this recent, ends at its year', () => {
  const { at } = family({ Gran: { born: '1939', died: `about ${NOW}` }, Old: { born: '1880', died: 'about 1950' } })
  assert.deepEqual([at.get('Gran')!.end, at.get('Gran')!.to], ['known', NOW]); assert.equal(at.get('Old')!.end, 'dots')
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
  assert.deepEqual(kin.map((k) => [k.life.p.id, k.word]), [['Old', 'Father'], ['Ma', 'Daughter'], ['you', 'Grandson']])
  assert.deepEqual(kin.map((k) => apart(f, k, me, 'Gran')), ['About 80 when Gran was born', 'Born when Gran was about 50', 'Born when Gran was about 80'])
  assert.ok(together(at.get('Gran')!, at.get('you')!) && !together(at.get('Old')!, at.get('Ma')!))
})
test('the few beside somebody are the first born and the last born, then whoever is furthest from them, and only on the family line', () => {
  const { lives, at } = three(), say = (id: string, most?: number) => company(lives, at.get(id)!, most).map((k) => k.life.p.id)
  assert.deepEqual(say('Gran'), ['Old', 'you', 'Ma']); assert.deepEqual(say('Gran', 2), ['Old', 'you']); assert.deepEqual(say('Gran', 1), ['Old'])
  const g = family({ Kit: { born: '1900', died: '1980' }, Sam: { born: '1870', died: '1940' }, Lee: { born: '1950', living: true }, Brief: { born: '1978', living: true }, Lost: {} }), few = company(g.lives, g.at.get('Kit')!)
  assert.deepEqual(few.map((k) => k.life.p.id), ['Sam', 'Lee'], 'two years together is too few to name')
  assert.deepEqual(few.map((k) => apart(g.f, k, g.f.get('Kit')!, 'Kit')), ['About 30 when Kit was born', 'Born when Kit was about 50'])
})
test('a row says who somebody is: to the picked person in a family, and to Conor among people alive at the same time', () => {
  const { f, lives, at } = three(), gran = f.get('Gran')!, say = (k: any) => rowWords(f, k, gran, 'Gran', apartFrom('1910 to 2000', 'Family story'))
  assert.deepEqual(closeFamily(f, at, 'Gran').map((k) => say(k)[0]), ['Father, about 80 when Gran was born', 'Daughter, born when Gran was about 50', 'Grandson, born when Gran was about 80'])
  const [old, you] = company(lives, at.get('Gran')!).map(say); assert.match(old[0], /’s .*, about 80 when Gran was born$/); assert.equal(old[1], 'About 80 when Gran was born', 'with no room it gives up who they are'); assert.equal(you[0], 'Born when Gran was about 80')
  const me = { life: at.get('Gran')!, word: '', near: 0 }; assert.equal(say(me)[0], '1910 to 2000\u2002Family story'); assert.equal(say(closeFamily(f, at, 'Gran')[0])[1], 'Father'); assert.match(say({ ...me, only: true })[0], /’s .*, 1910 to 2000\u2002Family story$/)
  // How sure we are never follows a comma on the page. A screen reader still gets the pause.
  const sure = { ...me, only: true }; assert.match(rowWords(f, sure, gran, 'Gran', 'Probably 1910 to 2000')[0], /[^,]\u2002Probably 1910 to 2000$/); assert.match(beside(f, sure, gran, apartFrom('1910 to 2000', 'Family story'), { a: 900, z: 950 }, 1000, 20, 'before').whole, /1910 to 2000, Family story$/)
})
test('a long name gives up its middle before it gives up who somebody is, and Conor is one word', () => {
  const { f, at } = three(), old = f.get('Old')!, me = { life: at.get('Old')!, word: '', near: 0, only: true }
  old.name = { ...old.name, short: 'Obadiah Fairweather Merrow', first: 'Obadiah', last: 'Merrow' }
  assert.equal(shorter(f, old), 'Obadiah Merrow'); assert.equal(shorter(f, f.get('Ma')!), 'Ma Merrow'); assert.ok(!called(f, f.get('you')!).includes(' '))
  const at_ = (room: number) => beside(f, me, old, '1830 to 1920', { a: room, z: 1000 }, 1000, 20, 'before'), who = /grandfather, 1830 to 1920$/
  const wide = at_(900); assert.equal(wide.name, 'Obadiah Fairweather Merrow'); assert.match(wide.small, who)
  const less = at_(wide.long - 1); assert.equal(less.name, 'Obadiah Merrow'); assert.match(less.small, who); assert.ok(less.fits)
  assert.deepEqual([at_(220).small, at_(220).fits], ['', true]); assert.match(at_(220).whole, /^Obadiah Fairweather Merrow, .*grandfather, 1830 to 1920$/)
  const least = at_(320); assert.deepEqual([least.name, least.small, least.fits], ['Obadiah Merrow', '1830 to 1920', true])
})
test('when one row has no room for whose relative somebody is, every row can leave it out', () => {
  const { f, at } = three(), old = f.get('Old')!, me = { life: at.get('Old')!, word: '', near: 0, only: true }, row = (bare: boolean, room = 900) => beside(f, me, old, '1830 to 1920', { a: room, z: 1000 }, 1000, 20, 'before', 1, bare)
  assert.match(row(false).small, /’s .*grandfather, 1830/); assert.match(row(true).small, /^[^’]*grandfather, 1830/i); assert.equal(row(true).whole, row(false).whole, 'a screen reader still hears whose')
  const tight = beside(f, me, old, '1830 to 1920', { a: 900, z: 1000 }, 1000, 20, 'before', 1, false, 900 - row(false).long + 40); assert.ok(!tight.full && 900 - tight.long >= 900 - row(false).long + 40, 'its words start no farther left than they may')
  assert.ok(row(false).full && !row(false, row(false).long - 40).full && row(true).long < row(false).long)
})
test('whoever has no dates comes after the brothers and sisters who do', () => {
  const k = (id: string, from: number, near: number, guess = false) => ({ life: { p: { id }, from, to: from + 1, guess } as any, word: '', near })
  const say = (l: ReturnType<typeof k>[]) => inOrder(l).map((r) => r.life.p.id).join(' ')
  assert.equal(say([k('me', 1797, 0), k('dad', 1756, 1), k('lost', 1779, 1.3, true), k('lost2', 1779, 1.3, true), k('bro', 1782, 1.3), k('sis', 1788, 1.3), k('kid', 1845, 1.2)]), 'dad bro sis lost lost2 me kid')
  assert.equal(say([k('me', 1797, 0), k('lost', 1779, 1.3, true)]), 'lost me'); assert.equal(say([k('me', 1797, 0), k('lost', 1825, 1.2, true)]), 'me lost')
})
test('Lives makes room for a page: the person and every name first, then the last line, and never past the edge of the screen', () => {
  const r = (left: number, a: number, z: number) => ({ left, right: a - 20, a, z }), dad = r(300, 700, 900), me = r(420, 800, 940), kid = r(500, 900, 1102), free = 908
  assert.equal(slideBy([dad, me, kid], me, free), 1102 + CLEAR - free, 'on until the last line is clear')
  assert.equal(slideBy([r(100, 400, 500)], undefined, free), 0, 'nothing in the way, nothing moves'); assert.equal(slideBy([], undefined, free), 0)
  assert.equal(slideBy([r(120, 600, 700), me, kid], me, free), 120 - EDGE, 'the first name stops it')
  const far = r(500, 960, 1100); assert.equal(slideBy([r(40, 600, 700), far], far, free), 940 + CLEAR - free, 'but the words of the person whose page it is are always clear')
  // A family's words are cut to fit beside a page before one opens, so nothing changes as it does.
  const at = floorFor(1266, 1440); assert.equal(1266 + CLEAR - (at - EDGE), free); assert.equal(floorFor(500, 1440), 0)
  assert.ok(yearCut(900, 20, free) && yearCut(30, 20, free) && !yearCut(855, 20, free))
})
test('it opens on whoever was alive with you and with somebody born the longest ago', () => {
  assert.equal(opensOn(three().lives)?.p.id, 'Gran'); assert.equal(opensOn([]), null)
  assert.equal(opensOn(family({ Kit: { born: '1900', died: '1980' }, Sam: { born: '1870', died: '1940' } }).lives)?.p.id, 'Sam', 'with nobody to start from, somebody still')
})
test('moments come oldest first, and a picture or a person this family doesn’t have is left out', () => {
  const { f, at } = three(), m = (id: string, year: number, more = {}) => ({ id, year, title: 'A title', text: 'Some words.', ...more })
  const got = readMoments(f, { moments: [m('b', 1900, { people: ['Gran', 'nobody', 'Gran'], picture: 'gone', label: 'We don’t know' }), m('a', 1800), m('a', 1850), { id: 'bad' }] }, at)
  assert.deepEqual(got.map((x) => x.id), ['a', 'b']); assert.deepEqual(got[1].people.map((p) => p.id), ['Gran']); assert.equal(got[1].pic, null); assert.equal(got[1].label, "We don't know")
  assert.deepEqual(readMoments(f, null, at), [])
  const back = readMoments(f, { moments: [m('c', 1990, { chain: 'Probably', title: '{Lives} lives back to {year}' })] }, at)
  assert.equal(back[0].title, 'Three lives back to 1830'); assert.equal(back[0].label, 'Probably', 'how sure it is, said once for all of it'); assert.deepEqual(back[0].chain!.map((l) => l.shared), [0, 10, 10])
})
test('a picture’s marked part goes with its moment, and never with a cut strip or a picture that has to stay whole', () => {
  const { f, at } = three(), p = f.people.find((q) => q.id === 'Gran')!, was = p.pictures, look = [0.1, 0.1, 0.5, 0.2], x = { id: 'x', kind: 'Record', width: 3000, height: 1000, sizes: [], zoom: null, line: null, url: null }
  const one = (more = {}, pic = {}) => { p.pictures = [{ ...x, ...pic }] as unknown as Picture[]; try { return readMoments(f, { moments: [{ id: 'a', year: 1900, title: 'A title', text: 'Some words.', picture: 'x', look, phone: [look], mark: [0, 0.5], ...more }] }, at)[0] } finally { p.pictures = was } }
  assert.deepEqual([one().part, one().phone, one().mark], [look, [look], [0, 0.5]])
  for (const o of [one({ show: 'strip' }), one({}, { whole: true })]) { assert.ok(o.pic); assert.deepEqual([o.part, o.phone, o.mark], [null, null, null]) }
  assert.equal(one({ look: undefined }).mark, null, 'a mark is a place in the part')
  // The small picture in a phone's row looks at one spot, inside a cut strip too, or says its year when there's nothing to cut.
  const small = [0.1, 0.2, 0.5]
  assert.deepEqual([one({ small }), one({ small: false }), one(), one({ small, show: 'strip' }), one({ small }, { whole: true })].map((o) => o.small), [small, false, null, small, null])
})
test('a phone gets a source and a place in fewer words, and the full ones without them', () => {
  const { f, at } = three(), m = { id: 'a', year: 1900, title: 'A title', text: 'Some words.', place: 'A Town, A County, A State', source: 'A long book, 1900, page 12' }
  const [a, b] = shorten([m, { ...m, id: 'b' }], { a: { from: 'A long book, 1900', place: 'A County' } }), got = readMoments(f, { moments: [a, b] }, at)
  assert.deepEqual(got.map((x) => [x.near, x.brief, x.place]), [['A County', 'A long book, 1900', m.place], [m.place, m.source, m.place]])
  assert.throws(() => shorten([m], { z: { from: 'A book' } }), /isn't there/); assert.throws(() => shorten([m], { a: { from: 'https://a.example' } }), /can't go on the site/); assert.throws(() => shorten([m], { a: { place: '' } }))
})
test('a small window on a scan keeps the ink its own shape and never leaves the scan', () => {
  for (const [at, ratio] of [[[0, 0.035, 0.95], 3], [[0.9, 0, 1], 8], [[0.2, 0.5, 0.8], 0.6]] as [[number, number, number], number][]) {
    const [x, y, w, h] = windowOn(at, ratio, 96 / 74)
    assert.ok(Math.abs((w * ratio) / h - 96 / 74) < 1e-9); assert.ok(x >= 0 && y >= 0 && x + w <= 1 + 1e-9 && y + h <= 1 + 1e-9)
  }
})
test('every number is the even kind, since `font:` puts the old kind back', () => {
  for (const file of ['app/src/views/timeline/timeline.css', 'app/src/styles/picture-row.css']) for (const [rule] of readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/[^{}]+\{[^{}]*\bfont:[^{}]*\}/g)) assert.match(rule, /\bfont:[^;]+;[^}]*lining-nums/, file)
})

test('a name goes beside its line, on the side with the room', () => {
  assert.equal(besideOf({ a: 600, z: 700 }, 1000, 300, 'before'), 'before')
  assert.equal(besideOf({ a: 200, z: 300 }, 1000, 300, 'before'), 'after')
  assert.equal(besideOf({ a: 700, z: 900 }, 1000, 300, 'after'), 'before')
  assert.equal(besideOf({ a: 200, z: 700 }, 1000, 400, 'before'), 'after', 'neither fits, so the roomier side')
})

const lived = (id: string, name: string, born: number | string, last_alive: string, shared: number | null, died = false) => ({ id, name, born, last_alive, shared_years_with_previous: shared, text: `${name} was there in 1850. More words.`, claims: died ? [{ says: `${name} died ${last_alive}`, label: 'On record' }] : [], where: '/Users/somebody/x.jpg' })
const written = (more = {}) => ({ slug: 'three', title: 'Three lives', label: 'Probably', status: 'Passed its second read, 2026-01-01', people: [lived('you', 'Kit', 1990, 'living', null), lived('Gran', 'Gran', 1920, 'May 2, 2000', 9, true), lived('Old', 'Old', 'by about 1830', 'June 1925', 5)], on_record_chain: { slug: 'two', title: 'Two lives', label: 'On record', people: [lived('you', 'Kit', 1990, 'living', null), lived('Gran', 'Gran', 1920, 'May 2, 2000', 10, true)] }, ...more })
test('a written chain keeps its own years, and an end nobody knows is open', () => {
  const who = new Set(['you', 'Gran', 'Old']), m = chainMoment(written(), who)
  assert.equal(m.year, 1990); assert.deepEqual(m.chain.map((l: any) => [l.years, l.open]), [['born 1990', [false, false]], ['1920 to 2000', [false, false]], ['born by about 1830, alive in 1925', [true, true]]])
  assert.doesNotMatch(JSON.stringify(m), /Users|claims|where/); assert.match(m.text, /alive at the same time/)
  const { f, at } = three(), [got] = readMoments(f, { moments: [m] }, at)
  assert.deepEqual([got.label, got.chain!.length, got.other!.label, got.other!.chain!.length], ['Probably', 3, 'On record', 2])
  assert.deepEqual(readMoments(f, { moments: [{ ...m, chain: [...m.chain, { id: 'nobody', from: 1700, to: 1840, years: '' }] }] }, at), [], 'never a chain with somebody missing')
})
test('a written chain says how we know, with the records its claims name and no others', () => {
  const who = new Set(['you', 'Gran', 'Old']), d = written(), why = 'Both are in the 1925 census.', url = 'https://example.org/page/9'
  Object.assign(d.people[1], { step_why: why, claims: [...((d.people[1] as any).claims ?? []), { says: 'x', where: url }, { says: 'y', where: '/somewhere/else/card.jpg' }] })
  const pictures = new Map([['page', { file: 'ready/a.jpg', people: ['Gran'], url }], ['card', { file: 'ready/card.jpg', people: ['Gran', 'Old'] }], ['theirs', { file: 'ready/b.jpg', people: ['Old'], url }], ['none', { file: 'ready/c.jpg', people: ['Gran'] }]])
  const m = chainMoment(d, who, pictures); assert.deepEqual([m.chain[1].why, m.chain[1].records], [why, ['page', 'card']]); assert.equal(m.chain[0].why, undefined)
  assert.ok(!/example\.org|somewhere/.test(JSON.stringify(m)), 'an address never goes with it')
  const { f, at } = three(), got = readMoments(f, { moments: [m] }, at)[0]; assert.equal(got.chain![1].why, why); assert.deepEqual(got.chain![1].records, [], 'a record that isn’t in this build is left out')
  Object.assign(d.people[1], { step_why: 'They knew each other.' }); assert.throws(() => chainMoment(d, who, pictures), /knew/)
})
test('a chain that isn’t finished, doesn’t overlap or says people knew each other stops the copy', () => {
  const who = new Set(['you', 'Gran', 'Old'])
  assert.throws(() => chainMoment(written({ status: 'Draft' }), who), /second read/)
  assert.throws(() => chainMoment(written({ people: [lived('you', 'Kit', 1990, 'living', null), lived('Gran', 'Gran', 1900, 'May 2, 1980', 9, true)] }), who), /overlap/)
  assert.throws(() => chainMoment(written({ title: 'They knew each other' }), who), /knew/)
  assert.throws(() => chainMoment(written(), new Set(['you', 'Gran'])), /isn't in the family file/)
})

test('a caption names what the picture shows, and leaves out what only backs up the words', () => {
  assert.equal(pictured('Marriage record 12, and Ann’s death notice, 1909'), 'Marriage record 12')
  assert.equal(pictured('Ship list no. 3, 1868. The year is from the port’s own list'), 'Ship list no. 3, 1868')
  assert.equal(pictured('Town history, 1875, pages 3, 4 and 28'), 'Town history, 1875, pages 3, 4 and 28')
  assert.equal(pictured('1920 census. Town directory no. 3, 1931', 1931), 'Town directory no. 3, 1931', 'the record from that year')
  assert.equal(pictured('Ship book no. 3, page 19. 1900 census, Oslo', 1870), 'Ship book no. 3, page 19'); assert.equal(pictured('1870 and 1880 censuses, Ohio', 1870), '1870 census, Ohio')
})

test('a picture that may not be cut is always shown whole', () => {
  const x = (width: number, height: number, more = {}) => ({ width, height, kind: 'Record', zoom: null, ...more }) as unknown as Picture
  { const w = frameFor(x(2000, 3000, { whole: true })); assert.equal(w.ratio, 2 / 3); assert.equal(w.cut, null) }
  assert.equal(frameFor(x(300, 435)).ratio, 300 / 435, 'a small print is whole')
  assert.equal(frameFor(x(2000, 3000, { zoom: [0, 0.95, 1, 0.05] })).at, '50% 100%')
  // A marked block of rows is about all that shows, so nobody else's rows stand beside the words.
  { const w = frameFor(x(1000, 2400, { zoom: [0.05, 0.8, 0.6, 0.14] })), tall = 1000 / 2400 / w.ratio, top = Number(/ (\d+)%/.exec(w.at)![1]) / 100 * (1 - tall); assert.ok(top <= 0.8 && top + tall >= 0.94 && tall < 0.2, `${top} ${tall}`) }
  assert.equal(frameFor(x(1700, 1000, { zoom: [0.6, 0.7, 0.3, 0.2] })).ratio, 1.7, 'a page that fits is shown whole')
  assert.equal(frameFor(x(3000, 750)).ratio, 4, 'a strip that isn’t too thin keeps its last column on a phone')
  assert.equal(frameFor(x(3000, 200, { zoom: [0.5, 0, 0.2, 1] })).at, '63% 50%', 'a long strip on a phone opens at its own part'); assert.equal(frameFor(x(3000, 200)).at, '0% 50%')
})

// ---- What never goes on screen, on a made-up family with made-up records

const box = mkdtempSync(path.join(os.tmpdir(), 'dewey-moments-'))
after(() => rmSync(box, { recursive: true, force: true }))
const samples = path.resolve(import.meta.dirname, '../samples'), data = path.join(box, 'data'), finished = path.join(data, 'stories/finished'), dist = path.join(box, 'dist')
for (const d of [dist, finished, ...['family', 'finds/ready', 'site'].map((x) => path.join(data, x))]) mkdirSync(d, { recursive: true })
writeFileSync(path.join(dist, 'index.html'), '<!doctype html><title>x</title><script type="module" src="./a.js"></script>'); writeFileSync(path.join(dist, 'a.js'), '')
const draw = (n: string, width: number, height: number, background: string) => sharp({ create: { width, height, channels: 3, background } }).jpeg().toFile(path.join(data, `finds/ready/${n}.jpg`))
const drawn = Promise.all([draw('up', 900, 700, '#a33'), draw('home', 900, 700, '#3a3'), draw('strip', 1500, 200, '#33a'), draw('page', 900, 1200, '#aa3')])
const find = (id: string, more = {}) => ({ id, file: `ready/${id}.jpg`, kind: 'Record', people: ['p2'], title: id, caption: '', label: 'On record', rights: 'Public domain', where: 'hosted too', url: 'https://example.org/whole-page', ...more })
const finds = { items: [find('up'), find('home', { where: 'this Mac only' }), find('strip'), find('page')] }
const said = (id: string, more = {}) => ({ id, year: 1900, title: 'A title', text: 'Some words.', people: ['p2'], label: 'On record', where: '/Users/somebody/private.jpg', url: 'https://example.org/record', source: 'A private record', ...more })
const WEDDING = 'It has private details about living people, so never show it or link it.', CENSUS = 'Don’t show the whole page. Somebody on it may still be living.'
const put = (moments: object[]) => writeFileSync(path.join(finished, 'moments-1.json'), JSON.stringify({ moments }))
writeFileSync(path.join(data, 'family/family.json'), readFileSync(path.join(samples, 'family.json'))); writeFileSync(path.join(data, 'finds/finds.json'), JSON.stringify(finds))
const build = async (hosted: boolean, list: object = finds) => {
  await drawn
  const out = path.join(data, 'site', hosted ? 'hosted' : 'mac')
  await buildSite({ family: JSON.parse(readFileSync(path.join(samples, 'family.json'), 'utf8')), finds: list, title: 'T', dirs: { photos: path.join(samples, 'pictures'), finds: path.join(data, 'finds') }, parts: { views: path.join(data, 'parts/views') }, dist, out, hosted })
  const site = JSON.parse(readFileSync(path.join(out, 'data/site.json'), 'utf8')), f = buildFamily(site), file = site.views.timeline ? path.join(out, site.views.timeline, 'moments.json') : null
  return { site, file, moments: file ? readMoments(f, JSON.parse(readFileSync(file, 'utf8')), new Map()) : null }
}

test('a record of living people is never shown and never linked, on this Mac or online', async () => {
  assert.equal(ruleIn(WEDDING), 'words')
  assert.throws(() => cleanMoments([said('wed', { note: WEDDING, picture: 'up' })], new Set(['p2']), new Map([['up', {}]])), /never to show/)
  await build(true); put([said('wed', { note: WEDDING })]); copyMoments(data)
  for (const hosted of [false, true]) {
    const { file, moments } = await build(hosted)
    assert.equal(moments![0].pic, null); assert.doesNotMatch(readFileSync(file!, 'utf8'), /https?:|Users|private|note|source|where/i)
  }
  // Even a file that slipped a picture in shows none.
  const f = buildFamily((await build(false)).site)
  assert.equal(readMoments(f, { moments: [said('wed', { show: 'words', picture: 'up' })] }, new Map())[0].pic, null)
  assert.equal(readMoments(f, { moments: [said('wed', { show: 'something new', picture: 'up' })] }, new Map())[0].pic, null)
})
test('a page with somebody living on it shows only its cut strip, with no way to the whole page', async () => {
  assert.equal(ruleIn(CENSUS), 'strip'); assert.equal(ruleIn('Use only the cut strip.'), 'strip'); assert.equal(ruleIn('Show only this picture, never the whole page. Somebody else on it may still be living.'), 'strip'); assert.equal(ruleIn('We can’t tell which face it is.'), null)
  assert.throws(() => ruleIn('Show it small.'), /doesn't know/)
  const f = buildFamily((await build(false)).site), one = (picture: string) => readMoments(f, { moments: [said('census', { show: 'strip', picture })] }, new Map())[0].pic
  assert.equal(one('page'), null, 'a whole page is left out even when the file names it')
  const strip = one('strip')!
  assert.equal(strip.id, 'strip'); assert.equal(strip.url, null); assert.equal(strip.line, null); assert.equal(strip.zoom, null)
  assert.ok(f.get('p2')!.pictures.find((x) => x.id === 'strip')!.url, 'only the timeline’s own copy lost its address')
})
test('a picture that stays on this Mac isn’t in the hosted copy, and its moment is there in words alone', async () => {
  await build(true); put([said('a', { picture: 'up' }), said('b', { picture: 'home' })])
  const r = copyMoments(data); assert.deepEqual(r.macOnly, ['b']); assert.ok(existsSync(path.join(data, 'parts/views/timeline/hosted-ok')))
  assert.deepEqual((await build(false)).moments!.map((m) => m.pic?.id), ['up', 'home'])
  const online = (await build(true)).moments!
  assert.deepEqual(online.map((m) => m.pic?.id), ['up', undefined]); assert.equal(online[1].text, 'Some words.')
})
test('the moments aren’t marked for hosting while a picture that stays here is in the hosted build', async () => {
  put([said('b', { picture: 'home' })])
  await build(true, { items: finds.items.map((x) => ({ ...x, where: 'hosted too' })) }) // built before it was marked
  assert.deepEqual(copyMoments(data).held, ['home']); assert.ok(!existsSync(path.join(data, 'parts/views/timeline/hosted-ok')))
  assert.equal((await build(true)).moments, null, 'so they stay out of the next one')
  assert.throws(() => copyMoments(path.join(box, 'elsewhere')), /stories\/finished/)
})

test('where to look on a big page comes from the shared marks, and only for the scan it was marked on', async () => {
  await drawn
  const of = createHash('sha256').update(readFileSync(path.join(data, 'finds/ready/page.jpg'))).digest('hex').slice(0, 12), marks = path.join(finished, 'summary-looks.json'), look = [0.1, 0.8, 0.6, 0.14]
  const go = (more: object) => { put([said('p', { picture: 'page' })]); writeFileSync(marks, JSON.stringify({ page: { look, of, ...more } })); return copyMoments(data).moments.find((m: any) => m.id === 'p').look }
  assert.deepEqual(go({}), look); assert.equal(go({ of: 'somebodyelse' }), undefined); assert.equal(go({ look: [0, 0, 1, 1] }), undefined); assert.equal(go({ look: [0, 2, 1, 1] }), undefined)
  // This page's own marks win. A phone's part can come in a few pieces, and a mark on the whole scan is told from the top of the part.
  const own = path.join(data, 'parts/views/timeline-cuts.json'), mine = [0, 0, 1, 0.5], two = [[0, 0, 0.5, 0.1], [0.5, 0, 0.5, 0.1]]
  writeFileSync(marks, JSON.stringify({ page: { look, phone: look, mark: [0.1, 0.835, 0.6, 0.035], of } })); writeFileSync(own, JSON.stringify({ page: { look: mine, phone: two, mark: [0, 0, 1, 0.1], of } }))
  const got = () => { const m: any = copyMoments(data).moments.find((m: any) => m.id === 'p'); return [m.look, m.phone, m.mark] }
  assert.deepEqual(got(), [mine, two, [0, 0.2]]); writeFileSync(own, JSON.stringify({ page: { phone: [0, 0, 1, 1], of } })); assert.deepEqual(got(), [look, [[0, 0, 1, 1]], [0.25, 0.25]])
  writeFileSync(own, JSON.stringify({ page: { look: mine, of: 'somebodyelse' } })); assert.deepEqual(got(), [look, [look], [0.25, 0.25]], 'made on another scan')
  const spot = (small: unknown, by = of) => { writeFileSync(own, JSON.stringify({ page: { small, of: by } })); return copyMoments(data).moments.find((m: any) => m.id === 'p').small }
  assert.deepEqual([spot([0, 0.1, 0.5]), spot(false), spot([0, 2, 1]), spot(false, 'somebodyelse')], [[0, 0.1, 0.5], false, undefined, undefined]); rmSync(own)
  rmSync(marks)
})

test('a print beside the year is as wide as the column or half of it, and never past its own pixels', () => {
  assert.deepEqual([fitOf(3000, 800).half, fitOf(3000, 800).width], [false, 690])
  assert.equal(fitOf(3000, 2200).width, 340, 'too tall to fill it at 400 high, so it takes half')
  assert.equal(fitOf(300, 90).width, 306); assert.equal(fitOf(1200, 300, 280).width, 280, 'its widest size'); assert.equal(fitOf(3000, 2200, null, 560).half, false)
  assert.deepEqual(partOf([0.25, 0.5, 0.5, 0.25]), { '--dw-x': '-50%', '--dw-y': '-200%', '--dw-w': '200%', '--dw-h': '400%' })
})
test('the last word keeps the label beside it, and an initial stays with its name', () => {
  assert.deepEqual(lastWord('She signed as Ann B. Then she left.'), ['She signed as Ann\u00a0B. Then she ', 'left.'])
  assert.deepEqual(lastWord('The roll has her as Ann B.'), ['The roll has her as ', 'Ann\u00a0B.']); assert.deepEqual(lastWord('Kit’s great-grandmother.'), ['Kit’s great-', 'grandmother.']); assert.deepEqual(lastWord('Gone.'), ['', 'Gone.'])
})
test('a short hyphenated word stays in one piece, and a long one may break', () => {
  assert.deepEqual(['Ninety-eight', 'Winston-Salem,', 'great-grandmother', 'hours', '-', 'extraordinarily-long-word', '“Ninety-eight'].map(staysWhole), [true, true, false, false, false, false, true])
})
