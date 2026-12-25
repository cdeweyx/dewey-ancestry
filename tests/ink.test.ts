import assert from 'node:assert/strict'
import test from 'node:test'
import { inkOf, leadsLine, ownLine } from '../app/src/data/ink.ts'
import type { Person, Picture } from '../app/src/data/types.ts'

const who = (id: string, full: string) => { const n = full.split(' '); return { id, name: { full, short: full, first: n[0], last: n.length > 1 ? n.at(-1) : '', known: true }, pictures: [] } as unknown as Person }
const rec = (id: string, title: string, reads: string, rows?: Record<string, [number, number]>) => ({ id, kind: 'Record', title, reads, caption: '', line: { wide: [], square: [], ...(rows ? { rows } : {}) } }) as unknown as Picture
const people = [who('p1', 'Amos Merrow'), who('p2', 'Clara Reed'), who('p3', 'Thorvald Merrow'), who('p4', 'Agniss Tull')], f = { get: (id?: string | null) => people.find((p) => p.id === id) }
const has = (id: string, x: Picture) => ownLine(f, f.get(id)!, x)

test('a joined record is for whoever has a line in it, even when it’s filed under somebody else', () => {
  const x = rec('p1-p2-census-1920', 'Amos and Clara at the mill', 'Merrow, Amos. Reed, Clara.', { p1: [0, 0.5], p3: [0.5, 0.5] })
  assert.deepEqual(['p1', 'p2', 'p3'].map((id) => has(id, x)), [true, false, true])
})
test('any other record is for who it names, spelled loosely, or whose it is when it names nobody', () => {
  assert.ok(has('p3', rec('p1-p3-baptism-1861', 'A baptism', 'Torvald, son of Amos')))
  assert.ok(has('p4', rec('p1-p4-baptism-1861', 'A baptism', 'Amos and his wife Agnes')))
  const plan = rec('p1-p2-plan', 'Amos’s lot by the wall', 'A. MERROW.'); assert.deepEqual([has('p1', plan), has('p2', plan)], [true, false])
  const church = rec('p1-p2-history', 'The carpenter who built a church', 'he put up the church'); assert.deepEqual([has('p1', church), has('p2', church)], [true, false])
  assert.equal(has('p1', rec('p1-p2-bible', 'The page cut from the Bible', 'Clara Merrow was born')), false, 'a line about somebody else, with only his last name')
  assert.equal(has('p2', rec('p1-census-1910', 'Clara in the 1910 census', 'Clara')), false, 'filed under somebody else, and nobody has said whose line it is')
})
test('the top of a page passes over a record with somebody else’s line', () => {
  const theirs = rec('p1-p2-census-1900', 'Amos in the 1900 census', 'Merrow, Amos'), hers = rec('p2-marriage-1909', 'Clara marries', 'Clara Reed')
  const p = { ...f.get('p2')!, pictures: [theirs, hers] } as Person
  assert.equal(inkOf(f, p)?.id, hers.id); assert.equal(inkOf(f, { ...p, pictures: [theirs] } as Person), undefined)
  assert.deepEqual([leadsLine(f.get('p1')!, theirs), leadsLine(p, theirs)], [true, false])
})
