import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'

// A made-up pair of copies, small enough to read, that differ only where they may. Then one thing at a time goes wrong.
const T = mkdtempSync(path.join(tmpdir(), 'pair-')), check = path.join(import.meta.dirname, '../host/pair.py')
const put = (f: string, b: unknown) => { mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, typeof b === 'string' ? b : JSON.stringify(b)) }
const pic = (id: string, n: string, more = {}) => ({ id, sizes: [{ w: 9, src: `img/${n}-9.webp` }], ...more })
function pair() {
  const at = mkdtempSync(path.join(T, 'x-')), [hosted, mac, data] = ['hosted', 'mac', 'data'].map((x) => path.join(at, x))
  for (const [dir, up] of [[hosted, true], [mac, false]] as const) {
    const n = up ? '1111111111' : '2222222222', records = `parts/records-${n}`
    const walter = { id: 'walter', pictures: [pic('merrow-porch', 'aaaa'), ...(up ? [] : [pic('merrow-stone', 'bbbb', { face: [{ w: 9, src: 'img/cccc-9.webp' }] })])], wed: up ? ['june'] : [{ year: 1950 }] }
    const site = { hosted: up, parts: { records: `${records}/` }, people: [walter, { id: 'june', pictures: [] }], records: up ? {} : { walter: { src: `${records}/1.jpg` } } }
    put(path.join(dir, 'index.html'), `<!doctype html>\n<html${up ? ' data-hosted' : ''} lang="en"><script src="assets/app-abcdefgh.js"></script><link href="data/first-${n}.json">data/site.json`)
    put(path.join(dir, 'assets/app-abcdefgh.js'), 'made up'); put(path.join(dir, `data/first-${n}.json`), site); put(path.join(dir, 'data/site.json'), site)
    put(path.join(dir, records, 'index.js'), 'the same'); put(path.join(dir, 'img/aaaa-9.webp'), 'a porch')
    if (up) put(path.join(dir, records, 'hosted-ok'), ''); else { put(path.join(dir, records, '1.jpg'), 'a small notice'); put(path.join(dir, 'img/bbbb-9.webp'), 'a stone'); put(path.join(dir, 'img/cccc-9.webp'), 'a face') }
  }
  put(path.join(data, 'site-content/pair-allowed.json'), { agreed: 'Made up', held: ['merrow-stone'], small: ['walter'], wed: ['walter'], markers: 1 })
  return { hosted, mac, data }
}
const run = (hosted: string, mac: string, data: string) => { const r = spawnSync('python3', ['-I', check, hosted, mac, data], { encoding: 'utf8' }); return { status: r.status, out: r.stdout + r.stderr } }
const broken = (change: (p: ReturnType<typeof pair>) => void) => { const p = pair(); change(p); return run(p.hosted, p.mac, p.data) }
const edit = (f: string, change: (x: any) => void) => { const x = JSON.parse(readFileSync(f, 'utf8')); change(x); put(f, x) }
test.after(() => rmSync(T, { recursive: true, force: true }))

test('two copies that differ only where they may are clean, and it says what’s allowed', () => { const r = broken(() => {}); assert.equal(r.status, 0, r.out); assert.match(r.out, /RESULT: clean/); assert.match(r.out, /ALLOWED DIFFERENCES[^]*merrow-stone[^]*walter/) })
test('the two copies the wrong way round are a breach, and it comes first', () => {
  const p = pair(), r = run(p.mac, p.hosted, p.data), found = r.out.split('\n').filter((l) => l.startsWith('  - '))
  assert.equal(r.status, 1); assert.match(found[0], /BREACH.*merrow-stone.*small notice of walter/); assert.ok(found.length > 5, r.out)
})
test('without the list of what’s allowed, nothing is compared and nothing passes', () => {
  for (const [name, change] of Object.entries<(f: string) => void>({ gone: (f) => rmSync(f), empty: (f) => put(f, {}), 'nothing held': (f) => edit(f, (t) => { t.held = [] }), 'not a list': (f) => edit(f, (t) => { t.wed = 'walter' }), 'not JSON': (f) => put(f, 'x') })) {
    const r = broken((p) => change(path.join(p.data, 'site-content/pair-allowed.json'))); assert.equal(r.status, 1, name); assert.match(r.out, /STOP/, name); assert.doesNotMatch(r.out, /RESULT/, name)
  }
})
test('anything else that differs is a finding', () => {
  const both = (p: any, change: (x: any) => void) => { for (const f of ['data/site.json', 'data/first-1111111111.json']) edit(path.join(p.hosted, f), change) }
  for (const [says, change] of [
    [/BREACH.*img\/dddd/, (p: any) => cpSync(path.join(p.mac, 'img/bbbb-9.webp'), path.join(p.hosted, 'img/dddd-9.webp'))], // held, under another name, and nothing on the page asks for it
    [/BREACH.*img\/dddd/, (p: any) => cpSync(path.join(p.mac, 'parts/records-2222222222/1.jpg'), path.join(p.hosted, 'img/dddd-9.webp'))],
    [/BREACH.*merrow-stone/, (p: any) => put(path.join(p.hosted, 'data/old.json'), { note: 'merrow-stone' })],
    [/site\.json \/people\/june\/name: hosted 'June', mac 'None'/, (p: any) => both(p, (x) => { x.people[1].name = 'June' })],
    [/first-#\.json \/people\/june\/name/, (p: any) => edit(path.join(p.hosted, 'data/first-1111111111.json'), (x) => { x.people[1].name = 'June' })],
    [/different inside: assets/, (p: any) => put(path.join(p.hosted, 'assets/app-abcdefgh.js'), 'something else')],
    [/different inside: index\.html/, (p: any) => put(path.join(p.hosted, 'index.html'), `${readFileSync(path.join(p.hosted, 'index.html'), 'utf8')} more`)],
    [/only in mac: assets\/app-#\.js/, (p: any) => renameSync(path.join(p.hosted, 'assets/app-abcdefgh.js'), path.join(p.hosted, 'assets/other.js'))],
    [/only in hosted: parts\/records-#\/hosted-ok/, (p: any) => put(path.join(p.hosted, 'parts/records-1111111111/hosted-ok'), 'words')],
  ] as const) { const r = broken(change); assert.equal(r.status, 1, `${says}`); assert.match(r.out, says) }
})
