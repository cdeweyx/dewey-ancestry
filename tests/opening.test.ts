import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
// @ts-ignore: a plain script
import { landOf, layout, packed, zOf } from '../tools/opening/layout.mjs'
import { ALONE, BESIDE, build, runOf, SEA, STORY } from '../app/src/opening/scene.ts'
import type { Row } from '../app/src/opening/scene.ts'
import { firstName } from '../app/src/data/family.ts'
import type { Person } from '../app/src/data/types.ts'

// The made-up family. Set FAMILY to a family file to check that one: it only ever says how many are wrong, never who.
const family = JSON.parse(readFileSync(process.env.FAMILY && existsSync(process.env.FAMILY) ? process.env.FAMILY : new URL('../samples/family.json', import.meta.url), 'utf8'))
const by = new Map<string, any>(family.people.map((p: any) => [p.id, p]))
const none = (wrong: unknown[], what: string) => assert.equal(wrong.length, 0, `${wrong.length} ${what}`)

for (const shape of ['wide', 'tall'] as const) {
  const rows = packed(layout(family, { shape })) as Row[], real = rows.filter((r) => !(r[6] & BESIDE))
  test(`${shape}: everyone in the direct line is on the opening once`, () => {
    const want = family.people.filter((p: any) => p.back !== null && p.back !== undefined)
    assert.equal(real.length, want.length); assert.equal(new Set(real.map((r) => r[0])).size, want.length); assert.equal(rows[0][5], want.length)
  })
  test(`${shape}: every line is a real parent link, and an unproven one is marked`, () => {
    const linkOf = (r: Row) => by.get(rows[r[1]][0]).parents.find((q: any) => q.id === r[0])
    none(real.filter((r) => r[1] >= 0 && !linkOf(r)), 'lines with no parent link behind them')
    none(real.filter((r) => { if (r[1] < 0) return false; const l = linkOf(r); const story = l.label ? l.label === 'Family story' : (by.get(r[0]).proof?.level ?? 'solid') !== 'solid'; return story !== !!(r[6] & STORY) }), 'lines drawn as the wrong kind')
    none(rows.filter((r) => r[6] & ALONE && by.get(rows[r[1]][0]).parents.filter((q: any) => q.id && by.has(q.id)).length !== 1), 'people standing alone with both parents known')
  })
  test(`${shape}: every place belongs to somebody in the tree, so nobody unknown gets a face, a word, a dot or a line`, () => {
    const all = new Set([...family.people, ...(family.relatives ?? [])].map((p: any) => p.id))
    none(rows.filter((r) => !all.has(r[0])), 'places with nobody in them')
    for (const [W, H] of [[1665, 930], [1280, 720], [390, 844], [360, 740]]) none(build(rows, shape, W, H).lines.filter((l) => !all.has(rows[l.row][0]) || !all.has(rows[rows[l.row][1]][0])), 'lines to nobody')
  })
  test(`${shape}: a brother or sister beside somebody has the same two parents`, () => {
    const kin = new Map<string, any>((family.relatives ?? []).map((p: any) => [p.id, p])), beside = rows.filter((r) => r[6] & BESIDE)
    assert.ok(beside.length > 0)
    none(beside.filter((r) => { const both = (p: any) => (p?.parents ?? []).map((q: any) => q.id).filter(Boolean).sort().join(' '); return !kin.has(r[0]) || both(kin.get(r[0])) !== both(by.get(rows[r[1]][0])) }), 'people beside somebody who is not their brother or sister')
  })
  test(`${shape}: years and countries match the family file`, () => {
    none(real.filter((r) => r[2] > 4 && by.get(r[0]).born?.year && Math.abs(r[4] - zOf(by.get(r[0]).born.year)) > 0.01 && zOf(by.get(r[0]).born.year) > 16), 'people at the wrong year')
    const land = (r: Row): number => { const s = r[2] > 3 && (by.get(r[0])?.places ?? []).find((q: any) => q.lat != null && landOf(q.lat, q.lon) >= 0); return s ? landOf(s.lat, s.lon) : r[1] >= 0 && r[2] > 3 ? land(rows[r[1]]) : 0 }
    none(real.filter((r) => r[1] >= 0 && (land(r) !== land(rows[r[1]])) !== !!(r[6] & SEA)), 'ocean crossings that did not happen')
  })
  test(`${shape}: the line that runs starts at You and is proven all the way`, () => {
    const run = runOf(rows)
    assert.ok(run.length > 3); assert.equal(run[0], 0)
    run.slice(1).forEach((r, i) => { assert.equal(rows[r][1], run[i]); assert.ok(!(rows[r][6] & (STORY | BESIDE))) })
    const s = build(rows, shape, 1600, 900)
    assert.equal(s.lines.length, rows.filter((r) => !(r[6] & BESIDE)).length - 1); assert.ok(s.lines.every((l) => l.at.every(Number.isFinite)))
  })
}

test('somebody small on the map goes by the start of the short name the family uses, never a second name', () => {
  const who = (short: string, first: string, more = {}) => ({ id: 'p1', name: { full: short, short, first, last: '', known: true }, ...more }) as unknown as Person
  assert.equal(firstName(who('Arne Merrow', 'Nils')), 'Arne')
  assert.equal(firstName(who('', '', { id: 'you', ownName: 'Sam Merrow' })), 'Sam')
})

test('the only parent we know stands right over their child, and nothing is drawn for the other', () => {
  const at = (id: string, back: number, parents: { id: string; role: string }[]) => ({ id, back, parents, places: [], born: { year: 1990 - back * 28 } })
  const made = { people: [at('you', 0, [{ id: 'a', role: 'father' }, { id: 'b', role: 'mother' }]), at('a', 1, [{ id: 'c', role: 'father' }, { id: 'd', role: 'mother' }]), at('b', 1, [{ id: 'e', role: 'mother' }]), at('c', 2, []), at('d', 2, []), at('e', 2, [])] }
  for (const [shape, W, H] of [['wide', 1665, 930], ['tall', 390, 844]] as const) {
    const rows = packed(layout(made, { shape })) as Row[], i = rows.findIndex((r) => r[0] === 'e'), scene = build(rows, shape, W, H), line = scene.lines.find((l) => l.row === i)!
    assert.equal(rows[i][3], rows[rows[i][1]][3])
    assert.equal(rows.length, 6); assert.equal(scene.lines.length, 5)
    assert.deepEqual(rows.filter((r) => r[6] & ALONE).map((r) => r[0]), ['e'])
    assert.ok([...line.at].every((v, k) => k % 2 || Math.abs(v - scene.spots[i].x) < 0.01), 'the line goes straight up')
    if (shape === 'tall') assert.ok(line.at.at(-1)! > scene.spots[i].y + 20 + 15, 'and stops under the name')
  }
})

test('nothing in the app shows the older still of the map, which had a dot for a parent nobody knows', () => {
  const src = new URL('../app/src/', import.meta.url), files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((x) => /\.tsx?$/.test(x))
  assert.deepEqual(files.filter((x) => readFileSync(new URL(x, src), 'utf8').includes('site.opening')), [])
})

test('two parents with no side given, or the same one, never stand in the same spot', () => {
  const at = (id: string, back: number, parents: { id: string; role: string }[] = []) => ({ id, back, parents, places: [], born: { year: 1990 - back * 28 } })
  for (const [one, two] of [['parent', 'parent'], ['father', 'parent'], ['parent', 'father'], ['mother', 'parent'], ['parent', 'mother'], ['father', 'father'], ['mother', 'mother']]) {
    const pair = (a: string, b: string) => [{ id: a, role: one }, { id: b, role: two }]
    const made = { people: [at('you', 0, pair('a', 'b')), at('a', 1, pair('c', 'd')), at('b', 1, pair('e', 'f')), at('c', 2, pair('g', 'h')), at('d', 2), at('e', 2), at('f', 2), at('g', 3), at('h', 3)] }
    for (const [shape, W, H, apart] of [['wide', 1665, 930, 60], ['tall', 390, 844, 40]] as const) {
      const rows = packed(layout(made, { shape })) as Row[], { spots } = build(rows, shape, W, H), x = (id: string) => spots[rows.findIndex((r) => r[0] === id)].x
      for (const [a, b] of ['ab', 'cd', 'ef', 'gh']) {
        assert.ok(Math.abs(x(a) - x(b)) > (a === 'g' ? 15 : apart), `${shape}, ${one} and ${two}: ${a} and ${b} are ${Math.abs(x(a) - x(b)).toFixed(0)}px apart`)
        if (one !== two) assert.equal(x(a) < x(b), one === 'father' || two === 'mother', 'a father stands on the left and a mother on the right')
      }
    }
  }
})
