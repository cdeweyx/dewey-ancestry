import assert from 'node:assert/strict'
import { test } from 'node:test'
import { h, render } from 'preact'

// Just enough of a page for one component that draws nothing: an address, and somebody to hear it change.
const page = new EventTarget(), at = { hash: '' }
Object.assign(globalThis, { location: at, document: {}, addEventListener: page.addEventListener.bind(page), removeEventListener: page.removeEventListener.bind(page) })
const to = (hash: string, heard = true) => { at.hash = hash; if (heard) page.dispatchEvent(new Event('hashchange')) }
const settled = () => new Promise((ok) => setTimeout(ok, 120))

test('an address that changes between the first drawing and the listener is still followed', async () => {
  const { useRoute, href } = await import('../app/src/route.ts'), drawn: string[] = []
  const Probe = () => { drawn.push(href(useRoute())); return null }, root = { nodeType: 1, childNodes: [], firstChild: null, insertBefore() {}, removeChild() {} } as unknown as Element
  at.hash = '#/'; render(h(Probe, null), root); assert.deepEqual(drawn, ['#/'])
  to('#/everyone') // a face pressed on the still picture, or a link: it's heard by nobody yet
  await settled(); assert.equal(drawn.at(-1), '#/everyone')
  to('#/person/p1'); await settled(); assert.equal(drawn.at(-1), '#/person/p1')
  const n = drawn.length; await settled(); assert.equal(drawn.length, n)
})

test('an address that stays the same is drawn once', async () => {
  const { useRoute, href } = await import('../app/src/route.ts'), drawn: string[] = []
  const Probe = () => { drawn.push(href(useRoute())); return null }, root = { nodeType: 1, childNodes: [], firstChild: null, insertBefore() {}, removeChild() {} } as unknown as Element
  at.hash = '#/tree'; render(h(Probe, null), root); await settled(); assert.equal(drawn.length, 1)
})

test('somebody’s place on the map, without their page, is an address of its own', async () => {
  const { parse, href } = await import('../app/src/route.ts')
  for (const a of ['#/person/p1', '#/person/p1?on=map', '#/person/p1?chapter=c']) assert.equal(href(parse(a)), a)
  assert.deepEqual(parse('#/person/p1?on=map'), { at: 'person', id: 'p1', map: true }); assert.equal('map' in parse('#/person/p1?chapter=c&on=map'), false)
})

test('an X finds what was under it, however many people were opened since, and nothing else', async () => {
  const { openViews, parse, stepsTo } = await import('../app/src/route.ts'); openViews(['timeline', 'places', 'artifacts', 'tree'])
  const n = (page: string, ...before: string[]) => stepsTo(parse(page), before), LIST = '#/timeline', M = '#/timeline/m5'
  assert.equal(n(M, LIST, M), 1); assert.equal(n(M, LIST, M, `${M}?person=p1`, `${M}?person=p2`), 3); assert.equal(n(LIST, LIST), 1)
  assert.equal(n(LIST, '#/', LIST, M, `${M}?person=p1`, `~${M}?person=p1`), 4, 'past a picture that was open')
  assert.equal(n(`${M}?person=p1`, LIST, M, `${M}?person=p1`, `${M}?person=p1&chapter=c`), 2)
  assert.equal(n(M, `~${M}`), 0, 'a step with a picture over it isn’t the page by itself')
  // Opened from a link, or with something else in between: it closes where it is.
  assert.equal(n(M), 0); assert.equal(n(LIST, LIST, '#/tree', M), 0); assert.equal(n(LIST, LIST, '#/person/p1'), 0)
  assert.equal(n('#/artifacts/records', '#/artifacts/records', '#/artifacts/photos/a'), 0); assert.equal(n('#/places', '#/places', '#/places/a', '#/places/a/b'), 3)
  assert.equal(n('#/', '#/', '#/person/p1', '#/home/p1', '#/person/p2'), 4); assert.equal(n('#/', '#/tree?person=p1', '#/person/p1?on=map'), 0)
  assert.equal(n('#/everyone', '#/everyone', '#/everyone/p1', '#/everyone/p2'), 3); assert.equal(n('#/list', '#/list', '#/list/p1'), 2)
  openViews([])
})
