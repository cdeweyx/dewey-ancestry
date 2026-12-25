// The site's own styles use plain names (`opening`, `page`), and they reach into every view. So a view can't use one of them for something
// of its own: node --test tests/class-names.test.ts [a folder of views]
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const APP = path.join(import.meta.dirname, '../app/src'), VIEWS = process.env.VIEWS ?? path.join(APP, 'views')
/** Pieces every view may use, with the reason. Names that start with dw- are the shared ones and never count. */
const SHARED: Record<string, string> = { sr: 'words only a screen reader says', icon: 'the shared drawings', dw: 'turns the shared look on', 'pl-sheet': 'a place’s page, which the choices at the top make way for on a phone held sideways' }

/** The class names a style sheet has rules for. */
export const inStyles = (css: string) => new Set([...css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\([^)]*\)|"[^"]*"|'[^']*'/g, '').replace(/\{[^{}]*\}/g, '{}').matchAll(/\.(-?[a-zA-Z_][\w-]*)/g)].map((m) => m[1]))
/** The class names some code puts on things: class="…", class={`…`}, className = …, classList.add(…). */
export function inCode(code: string) {
  const got = new Set<string>(), words = (s: string) => { for (const w of s.replace(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g, (x) => ` ${[...x.matchAll(/'([^']*)'/g)].map((m) => m[1]).join(' ')} `).split(/\s+/)) if (/^-?[a-zA-Z_][\w-]*$/.test(w)) got.add(w) }
  for (const m of code.matchAll(/\bclass(?:Name)?\s*[=:]\s*(?:"([^"]*)"|'([^']*)'|\{?\s*`((?:[^`$]|\$\{(?:[^{}]|\{[^{}]*\})*\}|\$)*)`|\{([^{}]*)\})/g)) { if (m[4] !== undefined) for (const q of m[4].matchAll(/['"`]([^'"`]*)['"`]/g)) words(q[1]); else words(m[1] ?? m[2] ?? m[3]) }
  for (const m of code.matchAll(/classList\.\w+\(([^)]*)\)/g)) for (const q of m[1].matchAll(/'([^']*)'/g)) words(q[1])
  return got
}
const files = (dir: string): string[] => readdirSync(dir, { recursive: true }).map((f) => path.join(dir, String(f)))
/** The names a sheet's rules reach by themselves. A state like `is-on` only counts when nothing else in its rule says whose state it is. */
export function reached(css: string) {
  const got = new Set<string>()
  for (const [, before] of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{};]*)\{/g)) for (const one of before.trim().startsWith('@') ? [] : before.split(/,(?![^(]*\))/)) {
    const all = [...inStyles(`${one}{}`)]
    // `.viewer-cap.all` is about a caption, so it says nothing about anybody else's `all`.
    const parts = one.replace(/:not\([^()]*\)/g, '').replace(/:(?:is|where|has)\(([^()]*)\)/g, (_, x) => ` ${x.replaceAll(',', ' ')} `).split(/[\s>+~]+/).map((x) => [...inStyles(`${x}{}`)])
    for (const c of all) if (c.startsWith('is-') ? all.every((x) => x.startsWith('is-') || x === 'framed') : parts.some((x) => x.includes(c) && x.every((y) => y === c || y.startsWith('is-')))) got.add(c)
  }
  return got
}
const site = new Map<string, string>()
for (const f of files(path.join(APP, 'styles'))) if (f.endsWith('.css')) for (const c of reached(readFileSync(f, 'utf8'))) if (!site.has(c)) site.set(c, path.basename(f))

test('names are read from styles and from code', () => {
  assert.deepEqual([...inStyles(".a .b-c:not(.d) { color: red; background: url(x.png) } @media (width > 1.5em) { .e::before { content: '.f' } } /* .g */")], ['a', 'b-c', 'd', 'e'])
  assert.deepEqual([...reached('.page { a: b } .dw-bar.is-small, .is-dim::after, .cap:not(.all) > p { c: d } @media print { .bar .is-on { e: f } }')], ['page', 'dw-bar', 'is-dim', 'cap', 'bar'])
  assert.deepEqual([...inCode("<i class=\"a b\" /><i class={`c${on ? ' is-on' : ''} d`} /><i class={on ? 'e' : 'f'} />; x.className = 'g'; x.classList.toggle('h', on)")], ['a', 'b', 'c', 'is-on', 'd', 'e', 'f', 'g', 'h'])
})
test('no view uses a class name the site’s own styles already have rules for', () => {
  const clash: string[] = []
  for (const d of readdirSync(VIEWS, { withFileTypes: true })) if (d.isDirectory() && existsSync(path.join(VIEWS, d.name, 'index.tsx'))) for (const f of files(path.join(VIEWS, d.name))) {
    if (!/\.(css|tsx?)$/.test(f)) continue
    const text = readFileSync(f, 'utf8')
    for (const c of f.endsWith('.css') ? inStyles(text) : inCode(text)) if (site.has(c) && !c.startsWith('dw-') && !(c in SHARED)) clash.push(`${d.name}: .${c} in ${path.basename(f)} is also in ${site.get(c)}`)
  }
  assert.deepEqual(clash, [], 'start a view’s own names with a few letters of its own')
})
