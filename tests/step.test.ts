import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Family } from '../app/src/data/family.ts'
import { picturesOf } from '../app/src/ui/step.ts'

const pic = (id: string) => ({ id }), at = (ids: string[], i: number, from = i) => ({ is: 'picture' as const, visit: 1, ids, i, from })
const f = { people: [{ pictures: [pic('a'), pic('b')], sections: [{ named: [{ scan: pic('scan') }, { scan: null }], census: { pages: [pic('page')] } }] }], beside: [{ pictures: [pic('c'), pic('a')] }] } as unknown as Pick<Family, 'people' | 'beside'>
const said = (s: ReturnType<typeof at>) => { const x = picturesOf(f, s); return x && [x.list.map((y) => y.id).join(), x.i, x.from] }

test('a step finds its pictures again by their ids, in its own order', () => {
  assert.deepEqual(said(at(['c', 'a', 'b'], 2, 0)), ['c,a,b', 2, 0])
  assert.deepEqual(said(at(['page', 'scan'], 1)), ['page,scan', 1, 1])
})
test('one that’s gone is left out, and the place in the list still fits', () => {
  assert.deepEqual(said(at(['gone', 'a', 'b'], 2, 1)), ['a,b', 1, 0])
  assert.deepEqual(said(at(['gone', 'a', 'b'], 2, 0)), ['a,b', 1, 0])
})
test('when the one that was showing is gone, there’s nothing to open', () => assert.equal(picturesOf(f, at(['a', 'gone'], 1)), null))
