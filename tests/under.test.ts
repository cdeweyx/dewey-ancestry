import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'

// Behind Safari's own bar on an iPhone (styles/under.css). Only a real iPhone shows the bar, so these keep the things it depends on.
const app = path.resolve(import.meta.dirname, '../app')
const read = (f: string) => readFileSync(path.join(app, f), 'utf8')
const under = read('src/styles/under.css')

test('only Safari on an iPhone held upright has a page longer than its window', () => {
  assert.match(under, /:root \{ --sink: 0px;/)
  const only = under.indexOf('@supports (-webkit-touch-callout: none)'), tab = under.indexOf('(display-mode: browser) and (max-width: 500px)')
  assert.ok(only > 0 && tab > only)
  assert.ok(under.indexOf('--sink: 200px') > tab)
})

test('nothing pinned is on top where Safari looks for a color', () => {
  const strip = under.match(/body::after \{([^}]+)\}/)![1]
  assert.match(strip, /position: absolute/)
  assert.doesNotMatch(strip, /background/)
})

test('no fog at the foot of a page', () => {
  for (const f of ['index.html', 'src/app.tsx', 'src/styles/views.css']) assert.doesNotMatch(read(f), /is-foot/)
})

test('the land at a town goes on below the window, and hands over the whole map', () => {
  assert.match(read('src/styles/site.css'), /\.ground-host \{ position: fixed; inset: 0 0 calc\(-1 \* var\(--sink\)\)/)
  assert.match(read('src/app.tsx'), /\{ canvas: canvas\.current, flight: x \}/)
})
