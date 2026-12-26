import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import test, { after } from 'node:test'
import { href, openViews, parse, type Route } from '../app/src/route.ts'
import { keyOf, spotAt, VIEWS, WORDS, wordsFor, type Spot } from '../app/src/views/names.ts'

const root = path.resolve(import.meta.dirname, '../app/src/views')
const folders = readdirSync(root).filter((n) => statSync(path.join(root, n)).isDirectory())
const files = (d: string): string[] => readdirSync(d).flatMap((n) => { const f = path.join(d, n); return statSync(f).isDirectory() ? files(f) : [f] })
after(() => openViews([]))

test('a view’s address says where you are in it and whose page is open, there and back', () => {
  openViews(VIEWS.map((v) => v.id))
  const all: Route[] = [
    { at: 'view', view: 'tree', path: [], person: null }, { at: 'view', view: 'timeline', path: ['1880'], person: 'p60' },
    { at: 'view', view: 'places', path: ['Østfold, Norway', 'a/b?c#d'], person: 'p1' }, { at: 'above' }, { at: 'person', id: 'p60' }, { at: 'home', id: 'p60' }, { at: 'list', id: null }, { at: 'list', id: 'p2' },
    { at: 'person', id: 'p60', chapter: 'the-bet' }, { at: 'view', view: 'tree', path: [], person: 'p1', chapter: 'the-bet' }, { at: 'everyone', id: 'p1', chapter: 'the-bet' }, { at: 'everyone', id: null },
  ]
  for (const r of all) assert.deepEqual(parse(href(r)), r, href(r))
  assert.equal(href(all[0]), '#/tree'); assert.equal(href(all[1]), '#/timeline/1880?person=p60')
  assert.deepEqual(parse('#/tree?chapter=the-bet'), { at: 'view', view: 'tree', path: [], person: null }, 'a chapter is always on somebody’s page')
})
test('a view that isn’t open yet leads to the map', () => {
  openViews(['tree'])
  assert.equal(parse('#/tree').at, 'view')
  for (const a of ['#/timeline', '#/places/oslo?person=p1', '#/nothing', '#/%E0%A4%A']) assert.deepEqual(parse(a), { at: 'above' }, a)
})
test('a phone’s four words lead to the same places as a computer’s names', () => {
  const words = (...on: string[]) => wordsFor((s: Spot) => on.includes(keyOf(s))).map((w) => [w.label, w.two.map((s) => s.label)])
  assert.deepEqual(words('map', 'places', 'tree', 'tree/fan', 'artifacts', 'artifacts/records', 'summary', 'timeline'), [['Map', ['Family', 'Places']], ['Tree', ['Tree', 'Fan']], ['Artifacts', ['Photos', 'Records']], ['Story', ['Story', 'Timeline']]])
  assert.deepEqual(VIEWS.map((v) => v.label), ['Tree', 'Artifacts', 'Places', 'Timeline', 'Story'], 'and a computer’s go in this order')
  assert.deepEqual(words('map', 'timeline'), [['Map', ['Family']], ['Story', ['Timeline']]], 'only what’s switched on')
  for (const v of VIEWS) assert.ok(WORDS.some((w) => w.two.some((s) => s.view === v.id && !s.part)), `${v.id} has a word on a phone`)
  assert.equal(spotAt('tree', ['fan', 'p1']).label, 'Fan'); assert.equal(spotAt('tree', ['p1']).label, 'Tree'); assert.equal(spotAt('timeline', ['1880']).label, 'Timeline')
})

// The rules in docs/views.md, so five views can be built at once without getting in each other's way.
test('every view is a folder with a known name, a component and its own switch', () => {
  for (const n of folders) {
    assert.ok(VIEWS.some((v) => v.id === n), `${n} isn’t in names.ts`)
    for (const f of ['index.tsx', 'ready.ts']) assert.ok(existsSync(path.join(root, n, f)), `${n}/${f}`)
    const ready = readFileSync(path.join(root, n, 'ready.ts'), 'utf8')
    assert.match(ready, /export default (true|false)\b/)
    for (const [, part] of (ready.match(/export const parts = \[(.*?)\]/)?.[1] ?? '').matchAll(/'([^']+)'/g)) assert.ok(WORDS.some((w) => w.two.some((s) => s.view === n && s.part === part)), `${n}: no place is called ${part}`)
  }
})
test('a view uses only its own folder and what’s shared', () => {
  for (const n of folders) for (const f of files(path.join(root, n)).filter((x) => /\.tsx?$/.test(x))) {
    for (const [, from] of readFileSync(f, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
      if (/^preact(\/|$)/.test(from)) continue
      assert.ok(from.startsWith('.'), `${path.relative(root, f)} brings in ${from}. A new package is a decision for the whole app`)
      const to = path.relative(root, path.resolve(path.dirname(f), from))
      assert.ok(to.startsWith(`${n}${path.sep}`) || to === 'view.ts' || /^\.\.\/(data|ui)\//.test(to) || to === '../motion.ts' || to === '../news.ts', `${path.relative(root, f)} reaches into ${to}`)
    }
  }
})
/** Selectors one at a time. A comma inside brackets, however deep, belongs to its own selector. */
const apart = (all: string) => { let deep = 0, one = ''; const out: string[] = []; for (const c of all) { if (c === '(') deep++; if (c === ')') deep--; if (c === ',' && !deep) { out.push(one); one = '' } else one += c } return [...out, one] }
test('a view’s styles stay inside it and use the shared colors', () => {
  for (const n of folders) for (const f of files(path.join(root, n)).filter((x) => x.endsWith('.css'))) {
    const css = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), where = path.relative(root, f)
    assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b(?![^{]*\{)|\brgba?\(\s*\d|\bhsla?\(/i, `${where}: colors come from design.css`)
    // Whatever comes before a brace is a selector, except inside keyframes, and every one starts with the view's own class.
    const plain = css.replace(/@keyframes\s+([\w-]+)\s*\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, (_, name) => { assert.ok(name.startsWith(`${n}-`), `${where}: call the animation ${n}-${name}`); return '' })
    for (const [, before] of plain.matchAll(/([^{};]+)\{/g)) {
      if (before.trim().startsWith('@')) { assert.match(before.trim(), /^@(media|supports|container)\b/, where); continue }
      for (const s of apart(before)) assert.ok(new RegExp(`^(html\\.[\\w-]+ |&)?\\s*\\.v-${n}\\b`).test(s.trim()) || s.trim().startsWith('&'), `${where}: "${s.trim()}" has to start with .v-${n}`)
    }
  }
})
