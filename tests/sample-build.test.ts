import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { gzipSync } from 'node:zlib'
// @ts-expect-error plain script
import { review, verifySample } from '../tools/site/sample.mjs'

const repo = path.resolve(import.meta.dirname, '..')
const foreign = 'foreign-synthetic-marker'
const box = () => mkdtempSync(path.join(tmpdir(), 'sample-'))
const put = (file: string, body: string | Buffer) => { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, body) }

test('an invalid rebuild leaves neither sample, never follows a link or reports unreviewed content', (t) => {
  const root = box(), at = (file: string) => path.join(root, file)
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const source = 'samples/family.json', sentinel = at('outside/sentinel')
  review(repo, root)
  // Even byte-identical external targets must be refused and stay untouched.
  const original = readFileSync(at(source))
  put(sentinel, original)
  for (const file of ['tools/site/sample.mjs', 'tools/site/sample.json']) put(at(file), readFileSync(path.join(repo, file)))
  put(at('app/index.html'), '')
  mkdirSync(at('app/src'))
  const run = () => spawnSync(process.execPath, ['tools/site/sample.mjs'], { cwd: root, encoding: 'utf8' })
  const tree = JSON.parse(original.toString())
  const attacks: (() => void)[] = [
    ...['{', 'null', '{}', JSON.stringify({ ...tree, madeUp: false }), JSON.stringify({ ...tree, private: true }),
      JSON.stringify({ ...tree, madeUp: 'true' }), JSON.stringify({ ...tree, note: foreign })].map((body) => () => put(at(source), body)),
    () => put(at('samples/views/places/land.json'), foreign),
    () => appendFileSync(at('samples/film.mjs'), 'throw Error("' + foreign + '")'),
    () => rmSync(at('samples/steps.json')),
    () => put(at('app/public/' + foreign + '.txt'), foreign),
    () => appendFileSync(at('app/public/first.js'), foreign),
    () => { rmSync(at(source)); symlinkSync(sentinel, at(source)) },
    () => { rmSync(at('app/public/fonts'), { recursive: true }); symlinkSync(at('outside'), at('app/public/fonts'), 'dir') },
    () => symlinkSync(at('app/index.html'), at('app/src/link.ts')),
  ]
  for (const attack of attacks) {
    for (const dir of ['app/public', 'app/src', 'samples']) rmSync(at(dir), { recursive: true, force: true })
    mkdirSync(at('app/src'))
    review(repo, root)
    for (const dir of ['sample', 'sample-film', 'sample.next', 'sample-film.old']) put(at('build/' + dir + '/index.html'), foreign)
    attack()
    const result = run()
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Sample check failed at inputs/)
    assert.ok(!(result.stdout + result.stderr).includes(foreign))
    assert.deepEqual(readdirSync(at('build')), [])
    assert.ok(readFileSync(sentinel).equals(original))
  }
  rmSync(at('build'), { recursive: true })
  put(at('outside/sample/index.html'), foreign)
  symlinkSync(at('outside'), at('build'), 'dir')
  assert.equal(run().status, 1)
  assert.ok(existsSync(at('outside/sample/index.html')))
})

test('the generated data, view files and complete compressed streams belong to this build', (t) => {
  const root = box(), site = path.join(root, 'sample'), dist = path.join(root, 'dist')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const write = (name: string, body: string | Buffer) => put(path.join(site, name), body)
  const views: Record<string, string> = {}
  for (const [id, files] of Object.entries({ places: ['atlas', 'words'], timeline: ['moments'], summary: ['story'] })) {
    views[id] = 'parts/view_' + id + '-0123456789/'
    for (const file of files) write(views[id] + file + '.json', '{}')
  }
  const data = { madeUp: true, hosted: false, title: 'The Merrows', parts: {}, landings: {}, records: {}, views }
  const named = (kind: string, doc: object) => {
    const body = JSON.stringify(doc), name = 'data/' + kind + '-' + createHash('sha256').update(body).digest('hex').slice(0, 10) + '.json'
    write(name, body)
    return name
  }
  const rest = named('rest', {}), first = named('first', { ...data, rest })
  put(path.join(dist, 'index.html'), '')
  write('index.html', '<link href="' + first + '" as="fetch" data-family>')
  write('data/site.json', JSON.stringify(data))
  const verify = () => verifySample(site, dist)
  verify()
  for (const [name, bad] of [
    [first, foreign], [rest, foreign], ['data/site.json', JSON.stringify({ ...data, madeUp: false })],
    [views.places + 'words.json', '{"private":true}'], ['index.html.gz', gzipSync(foreign)],
    ['data/site.json.gz', Buffer.concat([gzipSync(JSON.stringify(data), { level: 9 }), gzipSync(foreign)])],
    ['parts/flight.js', foreign], ['extra.txt', foreign],
  ] as const) {
    const file = path.join(site, name), was = existsSync(file) && readFileSync(file)
    write(name, bad)
    assert.throws(verify)
    if (was) write(name, was)
    else rmSync(file)
  }
  verify()
})
