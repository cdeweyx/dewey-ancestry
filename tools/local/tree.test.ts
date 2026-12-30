import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { around, manOrWoman } from '../../app/src/data/family.ts'
import { buildIndex, search } from '../../app/src/data/search.ts'
import { generations } from '../../app/src/data/generations.ts'
import { countPlaces } from '../../app/src/views/places/count.ts'
import { InputError } from './errors.ts'
import { maxBytes, prepare, readTree } from './tree.ts'

const file = (name: string) => readFileSync(new URL(name, import.meta.url))
const json = (people: unknown[]) => readTree(Buffer.from(JSON.stringify({ people })), 'json')
const ged = (s: string) => readTree(Buffer.from(s), 'ged')
const sample = file('merrows.ged.txt').toString()
const v7 = sample.replace('5.5.1', '7.0').replace('2 FORM LINEAGE-LINKED\n1 CHAR UTF-8\n', '')
const a = { id: 'a', name: 'Alex' }, b = { id: 'b', name: 'Sam' }

test('documented fixtures, UTF-8, neutral roles, repeatable conversion and distinct IDs', () => {
  for (const tree of [readTree(file('merrows.json'), 'json'), ged(sample), ged('\uFEFF' + v7.replaceAll('\n', '\r\n'))]) {
    const before = structuredClone(tree)
    const f = prepare(tree, 'I1', 'I1')
    assert.deepEqual(prepare(tree, 'I1', 'I1').site, f.site)
    assert.deepEqual(tree, before)
    assert.equal(f.site.madeUp, true)
    assert.equal(f.get('you')!.local?.status, 'Living')
    assert.equal(f.shown.length, 5)
    assert.equal(f.get('p2')!.local?.status, '')
    assert.equal(f.get('p3')!.local?.status, 'Deceased')
    assert.equal(f.get('p3')!.born?.year, 1940)
    assert.equal(countPlaces(f).areas[0].id, 'place-0')
    assert.deepEqual(search(buildIndex(f), 'Sam').map(x => x.person.name.full), ['Sam Merrow (I2)', 'Sam Merrow (I4)'])
    assert.deepEqual(f.line('p3').map(x => x.role), [null, 'parent', 'parent'])
    assert.deepEqual(f.children('p3').map(x => x.id), ['p1'])
    assert.equal(f.relation(f.get('p3')!), 'Alex Merrow’s grandparent')
    for (const p of f.shown) {
      assert.equal(manOrWoman(f, p), null)
      for (const x of around(f, p).flat()) if ('role' in x) assert.match(x.role, /^(Parent|Sibling|Child|Family link)/)
    }
  }
})

test('self and starting person are separate, including when self is absent', () => {
  const tree = ged(v7)
  const f = prepare(tree, 'I1', 'I2')
  assert.equal(search(buildIndex(f), 'me')[0].person.id, 'p0')
  assert.equal(f.get('you')!.local?.self, false)
  assert.equal(f.get('p0')!.local?.self, true)
  assert.equal(new Set(generations(f).flatMap(g => g.people)).size, 5)
  assert.equal(prepare(tree, null, 'I4').shown.some(p => p.local?.self), false)
  assert.throws(() => prepare(tree, 'I4', 'I1'), InputError)
  assert.throws(() => prepare(tree, 'Sam Merrow', 'I1'), InputError)
  assert.throws(() => prepare(tree, 'I1', 'I0'), InputError)
})

test('sparse tree, corrections, unknowns, disconnected people, opaque IDs', () => {
  const old = prepare(json([a]), null, 'a')
  const copy = prepare(json([{ ...a, name: 'Álex', parents: ['you'] }, { ...b, id: 'you' }, { ...b, id: '__proto__' }]), 'a', 'a')
  assert.equal(old.get('you')!.name.full, 'Alex')
  assert.equal(copy.get('you')!.name.full, 'Álex')
  assert.equal(copy.get('p1')!.local?.status, '')
  assert.equal(copy.get('p1')!.died, null)
  assert.equal(copy.get('p2')!.back, null)
  assert.equal(copy.site.hosted, false)
  assert.equal(copy.site.madeUp, false)
  assert.equal(copy.site.rest, undefined)
})

test('invalid JSON, duplicate fields and IDs, unsupported data, impossible links', () => {
  for (const people of [[], [a, a], [null], [{ ...a, spouse: 'b' }], [{ ...a, name: ' ' }], [{ ...a, living: 1 }], [{ ...a, born: '1900' }],
    [{ ...a, died: 1900, living: true }], [{ ...a, born: 2000, died: 1999 }], [{ ...a, parents: ['x'] }],
    [{ ...a, parents: ['a'] }], [{ ...a, parents: ['b', 'b'] }, b], [{ ...a, parents: ['b'] }, { ...b, parents: ['a'] }],
    [{ ...a, parents: ['b'], born: 1900 }, { ...b, born: 1920 }], Array(2001).fill(a)]) assert.throws(() => json(people), InputError)
  for (const text of ['{"people":[{"id":"a","\\u0069d":"b","name":"Alias"}]}', '{"people":[],"people":[{"id":"a","name":"Alias"}]}', 'secret']) {
    assert.throws(() => readTree(Buffer.from(text), 'json'), (e: Error) => e instanceof InputError && !e.message.includes('secret'))
  }
  assert.throws(() => readTree(new Uint8Array([255]), 'ged'), InputError)
  assert.throws(() => readTree(new Uint8Array(maxBytes + 1), 'json'), InputError)
})

test('reject ambiguous, incomplete or unsupported GEDCOM instead of losing links', () => {
  for (const [from, to] of [
    ['5.5.1', '5.5'], ['UTF-8', 'ANSEL'], ['0 TRLR', ''], ['@F1@ FAM', '@I2@ FAM'], ['@I2@ INDI', '@I1@ INDI'],
    ['1 NAME Alex', '1 NAME Other\n1 NAME Alex'], ['4 MAY', '31 FEB'], ['4 MAY', 'ABT'], ['1 BIRT', '1 ADOP'],
    ['1 FAMC @F1@', '1 FAMC @F1@\n2 PEDI adopted'], ['1 FAMC @F1@', '1 FAMC @F2@'], ['1 FAMS @F2@', '1 FAMS @F9@'],
    ['1 CHIL @I1@', '1 CHIL @I1@\n2 _FREL Step'], ['1 CHIL @I2@', '1 CHIL @I2@\n1 CHIL @I1@'],
    ['1 HUSB @I2@', '1 HUSB @I3@'], ['1 WIFE @I4@', '1 WIFE @I1@'], ['1 CHIL @I3@', '1 CHIL @I9@'],
    ['1 HUSB @I2@', '1 HUSB @I2@\n1 HUSB @I5@'], ['1 FAMS @F3@', '1 ASSO @I1@'], ['1 FAMS @F3@', '1 _CUSTOM X'],
  ]) assert.throws(() => ged(sample.replace(from, to)), InputError, from)
})

test('warn on metadata, preserve childless family links and never follow references', () => {
  const tree = ged(v7.replace('1 NAME Alex', '1 OBJE\n2 FILE https://example.invalid/media\n1 NAME Alex').replace('0 TRLR', '0 @F4@ FAM\n1 HUSB @I4@\n1 WIFE @I5@\n0 TRLR'))
  assert.equal(tree.omissions.size, 2)
  const f = prepare(tree, null, 'I1')
  assert.deepEqual(f.get('p3')!.spouses, ['p4'])
  assert.ok(!JSON.stringify(f.site).includes('example.invalid'))
})
