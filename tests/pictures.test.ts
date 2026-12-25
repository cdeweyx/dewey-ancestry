import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const files = (d: string): string[] => readdirSync(d).flatMap((n) => { const f = path.join(d, n); return statSync(f).isDirectory() ? files(f) : f.endsWith('.tsx') ? [f] : [] })
/** The names on every <img> in some code, in the order they're written. What's inside braces doesn't count. */
const imgs = (code: string) => [...code.matchAll(/<img\b/g)].map((m) => {
  let deep = 0, own = '', i = m.index + 4
  for (; i < code.length && !(deep === 0 && code[i] === '>'); i++) { if (code[i] === '{') deep++; else if (code[i] === '}') deep--; else if (!deep) own += code[i] }
  return [...own.matchAll(/([\w-]+)=/g)].map((x) => x[1])
})
/** Safari fetches a picture as soon as it has an address. A `loading` or a `sizes` that's written after it comes too late. */
const late = (names: string[]) => { const at = Math.min(...['src', 'srcset'].map((n) => names.indexOf(n)).filter((i) => i >= 0)); return names.includes('loading') && ['loading', 'sizes'].some((n) => names.indexOf(n) > at) }

test('a picture that waits says so before it gives its address, or Safari fetches it at once', () => {
  assert.deepEqual(imgs('<img alt={a > b ? `${x}` : ""} src={y} loading="lazy" />'), [['alt', 'src', 'loading']])
  assert.ok(late(['src', 'loading'])); assert.ok(late(['loading', 'srcset', 'sizes', 'src'])); assert.ok(!late(['loading', 'sizes', 'srcset', 'src'])); assert.ok(!late(['alt', 'src']))
  const root = path.resolve(import.meta.dirname, '../app/src'), all = files(root).flatMap((f) => imgs(readFileSync(f, 'utf8')).map((names) => ({ f: path.relative(root, f), names })))
  assert.ok(all.filter((x) => x.f === 'ui/bits.tsx' && x.names.includes('loading')).length >= 3, 'the shared pictures wait')
  assert.deepEqual(all.filter((x) => late(x.names)).map((x) => `${x.f}: ${x.names.join(' ')}`), [])
})
