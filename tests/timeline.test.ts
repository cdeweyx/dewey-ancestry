import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test, { after } from 'node:test'
import sharp from 'sharp'
import { buildFamily } from '../app/src/data/family.ts'
import type { Person, Picture, Site, When } from '../app/src/data/types.ts'
// @ts-expect-error a plain script
import { cleanMoments, copyMoments, keepWhole, pictured, ruleIn, shorten } from '../app/src/views/timeline/moments.mjs'
import { fitOf, partOf, staysWhole, windowOn } from '../app/src/ui/fit.ts'
import { kinWord } from '../app/src/data/words.ts'
import { frameFor, hadMoments, lastWord, loadMoments, readMoments, whoIs } from '../app/src/views/timeline/moments.ts'
import { slideFor } from '../app/src/views/timeline/room.ts'
// @ts-expect-error a plain script
import { pack as buildSite } from '../tools/site/pack.mjs'

const w = (text: string): When => ({ year: Number(/\d{4}/.exec(text)![0]), about: /about|before|after/.test(text), text })
type Bit = { born?: string; died?: string; living?: boolean; from?: [string, 'father' | 'mother', Person['parents'][0]['label']?][]; spouses?: string[]; home?: number; back?: number }
const make = (id: string, b: Bit): Person => ({
  id, name: { full: `${id} Merrow`, short: `${id} Merrow`, first: id, last: 'Merrow', known: true }, living: !!b.living, back: b.back ?? 1, relation: '', spouses: b.spouses ?? [], children: [],
  parents: (b.from ?? []).map(([id, role, label]) => ({ id, role, ...(label ? { label } : {}) })), born: b.born ? w(b.born) : null, died: b.died ? w(b.died) : null,
  places: b.home ? [{ kind: 'home', year: b.home, until: null, about: false, name: 'Akron, Ohio', lat: null, lon: null, close: null }] : [], proof: null, story: null, lines: [], pictures: [],
})
const family = (all: Record<string, Bit>) => buildFamily({ format: 1, people: Object.entries(all).map(([id, b]) => make(id, b)), relatives: [] } as unknown as Site)

test('a file of moments that doesn’t come is a failure to try again, and is never kept as an empty list', async () => {
  const f = three(), real = globalThis.fetch, one = { id: 'mill', year: 1788, title: 'The mill burns', text: 'It burned.' }
  const say = (body: string, status = 200) => { globalThis.fetch = async () => new Response(body, { status }) }
  try {
    for (const [body, status] of [['', 404], ['', 500], ['<!doctype html><title>x</title>', 200], ['{}', 200], ['null', 200], ['{"moments": [', 200]] as const) { say(body, status); await assert.rejects(loadMoments(f, 'a/'), `${status} ${body}`); assert.equal(hadMoments(f, 'a/'), null) }
    say('{"moments": []}'); assert.deepEqual(await loadMoments(f, 'a/'), []); assert.equal(hadMoments(f, 'a/'), null, 'an empty one is asked for again')
    say(JSON.stringify({ moments: [one] })); assert.equal((await loadMoments(f, 'a/')).length, 1); assert.equal(hadMoments(f, 'a/')?.[0].id, 'mill'); assert.equal(hadMoments(f, 'b/'), null)
  } finally { globalThis.fetch = real }
})
const three = () => family({
  you: { born: '1990', living: true, back: 0, from: [['Ma', 'mother']] }, Ma: { born: '1960', living: true, from: [['Gran', 'mother', 'On record']] }, Gran: { born: '1910', died: '2000', back: 2, from: [['Old', 'father', 'Probably']] },
  Old: { born: '1830', died: '1920', back: 3, from: [['Far', 'father', 'Family story']] }, Far: { born: '1750', died: '1840', back: 4 },
})
test('moments come oldest first, and a picture or a person this family doesn’t have is left out', () => {
  const f = three(), m = (id: string, year: number, more = {}) => ({ id, year, title: 'A title', text: 'Some words.', ...more })
  const got = readMoments(f, { moments: [m('b', 1900, { people: ['Gran', 'nobody', 'Gran'], picture: 'gone', label: 'We don’t know' }), m('a', 1800), m('a', 1850), { id: 'bad' }] })
  assert.deepEqual(got.map((x) => x.id), ['a', 'b']); assert.deepEqual(got[1].people.map((p) => p.id), ['Gran']); assert.equal(got[1].pic, null); assert.equal(got[1].label, "We don't know")
  assert.deepEqual(readMoments(f, null), [])
})
test('everybody in a story has who they are to Conor, and two with one name have their years too', () => {
  const f = three(), [a] = readMoments(f, { moments: [{ id: 'a', year: 1900, title: 'A title', text: 'Some words.', people: ['Gran', 'Ma'] }] })
  assert.deepEqual(a.says, a.people.map((p) => kinWord(f, p))); assert.ok(a.says.every((x) => x && !/\byour?\b/i.test(x)))
  const p = f.get('Gran')!; assert.equal(whoIs(f, p, true), `${kinWord(f, p)}, 1910 to 2000`); assert.equal(whoIs(f, f.get('you')!, false), '')
})
test('“Probably” is said once, by the words or by the label', () => {
  const say = (text: string, label: string) => readMoments(three(), { moments: [{ id: 'a', year: 1900, title: 'A title', text, label }] })[0].label
  assert.equal(say('He was probably her brother. We don’t know what came after.', 'Probably'), null); assert.equal(say('Probably her brother.', 'Probably'), null)
  assert.equal(say('We can’t be sure it’s him.', 'Probably'), 'Probably'); assert.equal(say('He was probably her brother.', 'Family story'), 'Family story')
})
test('a story gets clear of an open page: all of the moment when there’s room, then over the names, then narrower too', () => {
  const at = (w: number) => { const edge = Math.max(w * .0778, w / 2 - 608), from = edge + Math.min(380, w * .264); return { edge, from, to: Math.min(from + 700, w - 127) } }, page = (w: number) => slideFor(at(w), w - 532 - 24, 136)
  assert.deepEqual(slideFor(at(1440), Infinity, 136), { by: 0, whole: true, wide: null })
  for (const w of [1728, 1920]) { const s = page(w); assert.ok(s.whole && !s.wide && at(w).edge - s.by >= 16) }
  for (const w of [1280, 1440]) { const s = page(w); assert.ok(!s.whole && !s.wide && at(w).from - s.by >= 16); assert.equal(Math.round(at(w).to - s.by), w - 556) }
  const small = page(1000); assert.equal(Math.round(at(1000).from - small.by + small.wide!), 1000 - 556)
  assert.equal(slideFor(at(768), 768 - 556, 272).by, 0) // text at twice the size has no room there
})
test('a picture’s marked part goes with its moment, and never with a cut strip or a picture that has to stay whole', () => {
  const f = three(), p = f.people.find((q) => q.id === 'Gran')!, was = p.pictures, look = [0.1, 0.1, 0.5, 0.2], x = { id: 'x', kind: 'Record', width: 3000, height: 1000, sizes: [], zoom: null, line: null, url: null }
  const one = (more = {}, pic = {}) => { p.pictures = [{ ...x, ...pic }] as unknown as Picture[]; try { return readMoments(f, { moments: [{ id: 'a', year: 1900, title: 'A title', text: 'Some words.', picture: 'x', look, phone: [look], mark: [0, 0.5], ...more }] })[0] } finally { p.pictures = was } }
  assert.deepEqual([one().part, one().phone, one().mark], [look, [look], [0, 0.5]])
  for (const o of [one({ show: 'strip' }), one({}, { whole: true })]) { assert.ok(o.pic); assert.deepEqual([o.part, o.phone, o.mark], [null, null, null]) }
  assert.equal(one({ look: undefined }).mark, null, 'a mark is a place in the part')
  // The small picture in a phone's row looks at one spot, inside a cut strip too, or says its year when there's nothing to cut.
  const small = [0.1, 0.2, 0.5]
  assert.deepEqual([one({ small }), one({ small: false }), one(), one({ small, show: 'strip' }), one({ small }, { whole: true })].map((o) => o.small), [small, false, null, small, null])
})
test('a picture with a rule against cutting it is whole at every size, and a cut of one stops the copy', () => {
  const rules = { rules: [{ id: 'x', rule: 'Don’t crop, circle or point to one face.' }] }, m = { id: 'a', year: 1900, title: 'A title', text: 'Some words.', picture: 'x' }
  const f = three(), p = f.people.find((q) => q.id === 'Gran')!, was = p.pictures; p.pictures = [{ id: 'x', kind: 'Photo', width: 1200, height: 800, sizes: [], zoom: [0.1, 0.1, 0.2, 0.2], line: null, url: null }] as unknown as Picture[]
  try {
    const [plain, kept] = [[m], keepWhole([m], rules)].map((moments) => readMoments(f, { moments })[0]); assert.ok(!plain.pic!.whole)
    assert.equal(kept.pic!.whole, true); assert.deepEqual([kept.pic!.zoom, kept.part, kept.phone, kept.mark, kept.small], [null, null, null, null, null]); assert.deepEqual(frameFor(kept.pic!), { ratio: 1.5, at: '50% 50%', cut: null })
  } finally { p.pictures = was }
  for (const more of [{ look: [0, 0, 1, 0.5] }, { phone: [[0, 0, 1, 0.5]] }, { small: [0, 0, 0.5] }]) assert.throws(() => keepWhole([{ ...m, ...more }], rules), /never be cut/)
  assert.deepEqual(keepWhole([{ ...m, picture: 'y' }], rules), [{ ...m, picture: 'y' }]); assert.throws(() => keepWhole([m], {}), /no list of rules/)
})
test('a phone gets a source and a place in fewer words, and the full ones without them', () => {
  const f = three(), m = { id: 'a', year: 1900, title: 'A title', text: 'Some words.', place: 'A Town, A County, A State', source: 'A long book, 1900, page 12' }
  const [a, b] = shorten([m, { ...m, id: 'b' }], { a: { from: 'A long book, 1900', place: 'A County' } }), got = readMoments(f, { moments: [a, b] })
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
writeFileSync(path.join(dist, 'index.html'), '<!doctype html><html lang="en"><title>x</title><script type="module" src="./a.js"></script>'); writeFileSync(path.join(dist, 'a.js'), '')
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
  return { site, file, moments: file ? readMoments(f, JSON.parse(readFileSync(file, 'utf8'))) : null }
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
  assert.equal(readMoments(f, { moments: [said('wed', { show: 'words', picture: 'up' })] })[0].pic, null)
  assert.equal(readMoments(f, { moments: [said('wed', { show: 'something new', picture: 'up' })] })[0].pic, null)
})
test('a page with somebody living on it shows only its cut strip, with no way to the whole page', async () => {
  assert.equal(ruleIn(CENSUS), 'strip'); assert.equal(ruleIn('Use only the cut strip.'), 'strip'); assert.equal(ruleIn('Show only this picture, never the whole page. Somebody else on it may still be living.'), 'strip'); assert.equal(ruleIn('We can’t tell which face it is.'), null)
  assert.throws(() => ruleIn('Show it small.'), /doesn't know/)
  const f = buildFamily((await build(false)).site), one = (picture: string) => readMoments(f, { moments: [said('census', { show: 'strip', picture })] })[0].pic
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
