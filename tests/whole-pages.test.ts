import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
// @ts-expect-error plain scripts
import { listPictures } from '../tools/site/pack.mjs'
// @ts-expect-error plain scripts
import { DATA } from '../tools/site/data-folder.mjs'
// @ts-expect-error plain scripts
import { inkIn, whiteRows } from '../tools/artifacts/between-lines.mjs'
// @ts-expect-error plain scripts
import { mayGo, MOST_BYTES, onlyOf, pageOf, cutOuts, ruled, whichPages } from '../tools/artifacts/which-pages.mjs'

// Made-up finds. A whole page goes in the hosted copy, so this decides what leaves this Mac.
const find = (id: string, more = {}) => ({ id, year: 1880, where: 'hosted too', ...more })
const whole = (id: string, more = {}) => ({ id, status: 'ready', alreadyWhole: false, rights: 'public', pages: [{ file: `pages/${id}.jpg` }], lines: [{ page: 1, box: [0, 0, 1, 0.1] }], ...more })
const ids = (f: object[], w: object[]) => whichPages(f, w).map((x: { id: string }) => x.id)

test('the page of a find that stays on this Mac is left out', () => {
  assert.deepEqual(ids([find('a'), find('b', { where: 'this Mac only' }), find('c', { where: undefined }), find('d', { hosting: 'ask first' })], ['a', 'b', 'c', 'd', 'nobody'].map((x) => whole(x))), ['a'])
  assert.deepEqual(ids([find('a'), find('b'), find('c')], [whole('a'), whole('b', { hosting: 'ask first' }), whole('c', { rights: 'Keep on this Mac' })]), ['a'])
})
test('a page two finds share stays when either of them does', () => {
  const pages = [{ file: 'pages/both.jpg' }]
  assert.deepEqual(ids([find('a'), find('b', { where: 'this Mac only' }), find('c')], [whole('a', { pages }), whole('b', { pages, status: 'hold' }), whole('c')]), ['c'])
  assert.deepEqual(ids([find('a'), find('b')], [whole('a', { pages }), whole('b', { pages })]), ['a', 'b'])
})
test('a census page from 1950 on, one that isn’t ready and one with no page never go', () => {
  assert.deepEqual(ids([find('a', { year: 1950 }), find('b', { year: null }), find('c'), find('d'), find('e')], [whole('a'), whole('b'), whole('c', { status: 'hold' }), whole('d', { pages: [] }), whole('e')]), ['e'])
  assert.equal(MOST_BYTES, 26214400)
})
test('a page we held back goes only with a yes, and only as its covered copy', () => {
  const held = (id: string, online?: object, more = {}) => whole(id, { status: 'cover first', online, ...more }), covered = { go: true, file: 'finds/whole/a.jpg' }
  const all = [held('a', covered), held('b'), held('c', { go: false, file: 'finds/whole/c.jpg' }), held('d', { go: true }), whole('e', { online: { go: false } }), whole('f', { status: 'hold', online: { go: 'yes', file: 'finds/whole/f.jpg' } })]
  assert.deepEqual(ids(['a', 'b', 'c', 'd', 'e', 'f'].map((x) => find(x)), all), ['a'])
  assert.equal(pageOf(all[0]).file, 'finds/whole/a.jpg', 'never the page with nothing covered')
  assert.deepEqual(ids([find('a'), find('g', { where: 'this Mac only' })], [all[0], whole('g', { pages: all[0].pages })]), [], 'and not when somebody else’s find on it stays here')
})
test('a whole page goes online only with a yes: every other mark, a new one and none at all are a no', () => {
  const here = find('x'), mac = find('x', { where: 'this Mac only' }), ok = (f: object | undefined, more: object) => mayGo(f, whole('x', more)), yes = { go: true, file: 'finds/whole/x.jpg' }
  assert.equal(ok(here, {}), true); assert.equal(ok(here, { status: 'cover first', online: yes }), true)
  for (const status of ['hold', 'keep cut down', 'no whole page', 'cover first', 'a mark nobody has seen', '', null, undefined]) assert.equal(ok(here, { status }), false, `${status}`)
  assert.equal(ok(mac, {}), false, 'ready, but its find stays on this Mac'); assert.equal(ok(undefined, {}), false, 'no find at all'); assert.equal(ok(here, { online: { go: false } }), false)
  for (const online of [{ go: true }, { file: yes.file }, { go: 'true', file: yes.file }, null]) assert.equal(ok(here, { status: 'cover first', online }), false, JSON.stringify(online))
})
// The real lists, on the Mac that has them. A count says nothing about anybody. When it changes, look at what came or went before changing it here.
const lists = ['finds.json', 'whole-pages.json'].map((n) => path.join(DATA, 'finds', n))
test('112 whole pages may go online', { skip: !lists.every((f) => existsSync(f)) }, () => {
  const [finds, pages] = lists.map((f) => JSON.parse(readFileSync(f, 'utf8')).items), of = new Map(finds.map((x: { id: string }) => [x.id, x]))
  assert.equal(pages.filter((x: { id: string }) => mayGo(of.get(x.id), x)).length, 112)
  assert.ok(whichPages(finds, pages).every((x: { id: string }) => mayGo(of.get(x.id), x)))
})
test('a find only one story uses gets no Whole Page here', () => {
  assert.deepEqual(ids([find('a'), find('b', { wall: false }), find('c', { wall: true })], ['a', 'b', 'c'].map((x) => whole(x))), ['a', 'c'])
})
test('the mark that keeps a find off the wall gets to the site, and nothing else changes', async () => {
  const item = (id: string, more = {}) => ({ id, kind: 'Record', people: ['a'], title: id, caption: id, file: `ready/${id}.jpg`, where: 'hosted too', ...more })
  const all = await listPictures([{ id: 'a', name: { short: 'a' } }], { items: [item('will', { wall: false }), item('letter'), item('deed', { wall: true })] }, { photos: '/f', finds: '/g' })
  assert.deepEqual(all.map((x: { id: string; wall?: boolean }) => [x.id, x.wall]), [['will', false], ['letter', undefined], ['deed', undefined]])
})
test('what was written by hand about a find goes only when the find does', () => {
  assert.deepEqual(onlyOf({ a: 0.1, b: [0, 0.5, 1, 0.1, 0], c: null }, new Set(['a', 'c'])), { a: 0.1, c: null })
})
test('a list of picture rules that can’t be read stops the build', () => {
  const two = { rules: [{ id: 'team', rule: 'Don’t point to one face.' }, { id: 'book', rule: "Don't show the whole page. Only the cut-out of Ada may be shown." }] }
  assert.deepEqual(ruled(two), ['team', 'book']); assert.deepEqual(cutOuts(two), ['book'])
  for (const bad of [null, {}, { rules: 'team' }, { rules: [{ rule: 'no id' }] }]) assert.throws(() => ruled(bad), /no list of rules/)
})
// Where nobody can tell which face is the family's, no build may cut one out.
const RULES = path.join(DATA, 'site-content/picture-rules.json'), INDEX = path.join(DATA, 'parts/views/artifacts/index.json')
test('no face is cut from a picture with a rule against it, and it only opens whole', { skip: ![...lists, RULES, INDEX].every((f) => existsSync(f)) }, () => {
  const read = (f: string) => JSON.parse(readFileSync(f, 'utf8')), finds = read(lists[0]).items, made = read(INDEX), rules: { id: string; rule: string }[] = read(RULES).rules
  assert.ok(rules.some((x) => /one face/.test(x.rule)))
  for (const { id, rule } of rules) {
    const x = finds.find((y: { id: string }) => y.id === id); assert.ok(x, 'the find is there')
    if (/one face/.test(rule)) assert.ok(!x.face, 'no face cut out')
    assert.ok(!(id in made.pages), 'no whole page'); if (x.where === 'hosted too') assert.ok(made.together.includes(id), 'it only opens whole')
  }
})
test('the white between the lines of a page is found, on dark paper too, and a gap inside a letter isn’t', async () => {
  const words = [20, 60, 100].map((y) => Array.from({ length: 18 }, (_, i) => `<rect x="${20 + i * 20}" y="${y}" width="9" height="16"/>`).join('')).join(''), page = (paper: string) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="140"><rect width="400" height="140" fill="${paper}"/>${words}</svg>`)
  for (const paper of ['#fff', '#b9a070']) assert.deepEqual(whiteRows(await inkIn(page(paper))), [[0, 19], [36, 59], [76, 99], [116, 139]], paper)
  assert.deepEqual(whiteRows([0.3, 0.3, 0, 0, 0.3, 0.3, 0.3, 0, 0, 0, 0.3]), [[7, 9]])
})
