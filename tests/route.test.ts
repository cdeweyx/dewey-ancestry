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
