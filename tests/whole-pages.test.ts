import assert from 'node:assert/strict'
import test from 'node:test'
// @ts-expect-error plain scripts
import { MOST_BYTES, onlyOf, whichPages } from '../tools/artifacts/which-pages.mjs'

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
test('what was written by hand about a find goes only when the find does', () => {
  assert.deepEqual(onlyOf({ a: 0.1, b: [0, 0.5, 1, 0.1, 0], c: null }, new Set(['a', 'c'])), { a: 0.1, c: null })
})
