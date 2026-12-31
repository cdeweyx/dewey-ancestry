import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { around, manOrWoman } from '../../app/src/data/family.ts'
import { buildIndex, search } from '../../app/src/data/search.ts'
import { generations } from '../../app/src/data/generations.ts'
import { countPlaces } from '../../app/src/views/places/count.ts'
import { stayYears, yearsBrief, yearsSay } from '../../app/src/views/places/say.ts'
import { buildKin } from '../../app/src/views/tree/kin.ts'
import { treeLayout } from '../../app/src/views/tree/layout.ts'
import { phoneLayout } from '../../app/src/views/tree/phone.ts'
import type { Scene } from '../../app/src/views/tree/scene.ts'
import { branches } from './branches.ts'
import { InputError } from './errors.ts'
import { maxBytes, prepare, readTree } from './tree.ts'

const file = (name: string) => readFileSync(new URL(name, import.meta.url))
const json = (people: unknown[]) => readTree(Buffer.from(JSON.stringify({ people })), 'json')
const ged = (s: string) => readTree(Buffer.from(s), 'ged')
const sample = file('merrows.ged.txt').toString()
const v7 = sample.replace('5.5.1', '7.0').replace('2 FORM LINEAGE-LINKED\n1 CHAR UTF-8\n', '')
const a = { id: 'a', name: 'Alex' }, b = { id: 'b', name: 'Sam' }

test('the guide’s JSON keeps namesakes distinct and gives the birth a year and place', () => {
  const example = /```json\r?\n([\s\S]*?)\r?\n```/.exec(file('format.md').toString())
  assert.ok(example, 'Expected a JSON example in the file guide')
  const tree = readTree(Buffer.from(example[1]), 'json')
  const f = prepare(tree, 'a', 'a')
  assert.deepEqual(search(buildIndex(f), 'Sam').map(x => x.person.name.full).sort(), ['Sam (b)', 'Sam (c)'])
  const grandma = prepare(tree, 'a', 'c').get('you')!
  assert.equal(grandma.local?.self, false)
  assert.equal(grandma.born?.year, 1940)
  assert.equal(grandma.places[0].name, 'Merrow Harbor')
})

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

test('starting with a parent keeps the child and the other branch in Everyone', () => {
  const f = prepare(readTree(file('merrows.json'), 'json'), 'I1', 'I2')
  assert.deepEqual(f.people.map(p => p.id), ['you', 'p3'])
  assert.deepEqual(generations(f).flatMap(g => g.people.map(p => p.id)), ['you', 'p3', 'p0', 'p2', 'p4'])
  assert.equal(f.relation(f.get('p0')!), 'Sam Merrow (I2)’s child')
  assert.equal(f.relation(f.get('p3')!), 'Sam Merrow (I2)’s parent')
  assert.equal(f.relation(f.get('p2')!), 'In the file')
})

test('a shared parent identifies a sibling unless the links give conflicting roles', () => {
  const f = prepare(json([a, { ...b, parents: ['a'] }, { id: 'c', name: 'C', parents: ['a'] },
    { id: 'd', name: 'D', parents: ['a', 'b'] }]), null, 'b')
  assert.equal(f.relation(f.get('p2')!), 'Sam’s sibling')
  assert.equal(f.relation(f.get('p3')!), 'In the file')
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

const desktop = { width: 1280, height: 720, side: 28, top: 92, bottom: 96 }
const narrow = { width: 375, top: 84, bottom: 20 }
function checkEdges(scene: Scene, f: ReturnType<typeof prepare>) {
  assert.equal(new Set(scene.nodes.map(n => n.key)).size, scene.nodes.length, 'Each visible position needs a distinct key')
  const nodes = new Map(scene.nodes.map(n => [n.key, n]))
  const person = (key: string) => {
    const node = nodes.get(key)
    assert.ok(node?.id)
    return f.get(node.id)!
  }
  for (const n of scene.nodes) {
    assert.ok(Number.isFinite(n.x) && Number.isFinite(n.y) && (n.x !== 0 || n.y !== 0))
  }
  for (const link of scene.links) {
    if (link.is === 'pair') {
      const [x, y] = link.parents.map(person)
      assert.ok(x.spouses.includes(y.id) || f.children(x.id).some(c => f.children(y.id).includes(c)))
      continue
    }
    const kids = link.is === 'twig' ? [link.kid] : link.is === 'spine' ? [link.to] : link.kids
    const parents = link.is === 'twig' ? [link.parent] : link.is === 'spine' ? [link.from] : link.parents
    for (const kid of kids) for (const parent of parents) {
      const id = person(parent).id
      assert.ok(nodes.get(parent)!.y < nodes.get(kid)!.y, parent + ' must be above ' + kid)
      assert.ok(person(kid).parents.some(q => q.id === id), kid + ' has no recorded link to ' + parent)
    }
  }
}

test('every drawn edge follows recorded links at both generations, including one-parent branches', () => {
  const records = [
    ['root', 'a', 'b'], ['half', 'a'], ['other', 'b', 'c'], ['full', 'b', 'a'],
    ['a', 'd', 'e'], ['side', 'd'], ['both', 'd', 'e'], ['d', 'g'], ['b'], ['c'], ['e'], ['g'],
  ]
  const people = records.map(([id, ...parents]) => ({ id, parents, name: 'Alias ' + id }))
  const lines = people.map(p => '0 @' + p.id + '@ INDI\n1 NAME ' + p.name).join('\n')
  const families = [
    '1 HUSB @a@\n1 WIFE @b@\n1 CHIL @root@\n1 CHIL @full@', '1 HUSB @a@\n1 CHIL @half@',
    '1 HUSB @b@\n1 WIFE @c@\n1 CHIL @other@', '1 HUSB @d@\n1 WIFE @e@\n1 CHIL @a@\n1 CHIL @both@',
    '1 WIFE @d@\n1 CHIL @side@', '1 WIFE @g@\n1 CHIL @d@',
  ].map((s, i) => '0 @F' + i + '@ FAM\n' + s).join('\n')
  const shapes = [json(people), ...[sample, v7].map(s => ged(s.split('0 @I1@')[0] + lines + '\n' + families + '\n0 TRLR'))]
  for (const tree of shapes) for (const focus of ['root', 'a', 'half', 'other']) {
    const f = prepare(tree, null, focus), kin = buildKin(f)
    for (const scene of [phoneLayout(kin, narrow), phoneLayout(kin, { ...narrow, width: 320 }), treeLayout(kin, desktop)]) {
      checkEdges(scene, f)
      assert.ok(scene.links.length)
    }
    for (const slot of kin.slots.slice(1)) checkEdges(treeLayout(kin, desktop, { focus: slot.key }), f)
    if (focus === 'root') {
      const ids = phoneLayout(kin, narrow).nodes.map(n => n.id)
      assert.ok(ids.includes('p3') && ids.includes('p6'))
      assert.ok(!ids.includes('p1') && !ids.includes('p2') && !ids.includes('p5'))
      assert.ok(around(f, kin.you.person).flat().some(r => 'person' in r && r.person.id === 'p1'))
    }
  }
})

test('childless partners stay on each other’s cards, never at the origin', () => {
  for (const header of [sample, v7]) {
    const tree = ged(header.split('0 @I1@')[0] + '0 @a@ INDI\n1 NAME Alex\n0 @b@ INDI\n1 NAME Sam\n0 @F@ FAM\n1 WIFE @a@\n1 HUSB @b@\n0 TRLR')
    for (const focus of ['a', 'b']) {
      const f = prepare(tree, null, focus), kin = buildKin(f)
      for (const scene of [phoneLayout(kin, narrow), treeLayout(kin, desktop)]) {
        checkEdges(scene, f)
        assert.equal(scene.nodes.length, 1)
        assert.equal(scene.links.length, 0)
      }
      const rows = around(f, kin.you.person).flat()
      assert.ok(rows.some(r => 'person' in r && r.person === f.beside[0] && r.role === 'Family link'))
    }
  }
})

test('undated siblings stay distinct after display punctuation and literal suffixes', () => {
  const tree = json([{ id: 'parent', name: 'Robin' }, ...["O'Neil", 'O’Neil', 'O’Neil (1)'].map((name, i) => ({ id: String(i + 1), name, parents: ['parent'] }))])
  const f = prepare(tree, null, '1'), kin = buildKin(f)
  for (const scene of [phoneLayout(kin, narrow), treeLayout(kin, desktop)]) {
    const labels = scene.nodes.map(n => n.label?.lines.join(' '))
    for (const label of ['O’Neil (1)', 'O’Neil (2)', 'O’Neil (1) (3)']) assert.ok(labels.includes(label))
  }
})

test('place labels preserve separate event years, including different events for one person', () => {
  const f = prepare(json([1900, 1950, 2020].map((born, i) => ({ id: String(i), name: 'Sam', born, bornPlace: 'Harbor',
    ...(i === 0 ? { died: 1950, diedPlace: 'Harbor' } : {}) }))), null, '0')
  const area = countPlaces(f).areas[0]
  assert.equal(yearsBrief(area.runs), '1900, 1950 and 2020')
  assert.equal(yearsSay(area.runs), '1900, 1950 and 2020')
  assert.equal(stayYears(area.stays[0]), '1900 and 1950')
})

test('reject a conflicting form but warn on omitted notes and marriage dates', () => {
  assert.throws(() => ged(sample.replace('LINEAGE-LINKED', 'OTHER')), InputError)
  assert.throws(() => ged(v7.replace('2 VERS 7.0', '2 VERS 7.0\n2 FORM OTHER')), InputError)
  const tree = ged(sample.replace('1 CHIL @I1@', '1 CHIL @I1@\n1 NOTE Example\n1 MARR\n2 DATE BET 1980 AND 1985'))
  assert.ok(tree.omissions.has('marriage details'))
  assert.ok([...tree.omissions].some(m => m.includes('notes')))
})

test('an ancestor who is also a sibling keeps the position above their own child', () => {
  for (const { buffer, ext } of branches()) {
    const tree = readTree(buffer, ext)
    const f = prepare(tree, 'A', 'A'), kin = buildKin(f)
    for (const width of [1280, 1600]) {
      const scene = treeLayout(kin, { ...desktop, width })
      checkEdges(scene, f)
      assert.ok(scene.links.some(l => l.is === 'family' && l.parents.includes('p7') && l.kids.includes('p4')))
    }
    for (const focus of [null, 'p3', 'p7']) checkEdges(phoneLayout(kin, narrow, focus), f)
    assert.ok(around(f, f.get('p3')!).flat().some(r => 'person' in r && r.person.id === 'p7' && r.role === 'Sibling'))
  }
})

test('a sibling shown beside a parent cannot replace a grandparent on the other branch', () => {
  for (const { buffer, ext } of branches(true)) {
    const f = prepare(readTree(buffer, ext), 'A', 'A')
    const scene = phoneLayout(buildKin(f), narrow)
    checkEdges(scene, f)
    assert.equal(scene.nodes.filter(n => n.id === 'p7').length, 1)
    assert.ok(scene.links.some(l => l.is === 'family' && l.parents.includes('p7') && l.kids.includes('p2')))
  }
})

test('side households can draw the same co-parent twice without reusing a position', () => {
  const parents = ['B', '', 'B', 'B', '', 'CE', 'DE']
  const tree = json([...'ABCDEFG'].map((id, i) => ({ id, name: 'Alias ' + id, parents: [...parents[i]] })))
  const f = prepare(tree, null, 'A')
  const scene = treeLayout(buildKin(f), desktop)
  checkEdges(scene, f)
  assert.equal(scene.nodes.filter(n => n.id === 'p4').length, 2)
})
