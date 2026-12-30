import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
// @ts-expect-error The repository guard is a JavaScript CLI.
import { checkFiles, fileReader } from '../tools/site/check-private.mjs'

const art = 'demo/art/sansa.webp'
const root = path.resolve(import.meta.dirname, '..')
const disk = fileReader(root, false)

test('only the reviewed bytes at each exact illustration path pass, and the private hash block still wins', () => {
  const files = readdirSync(path.join(root, 'demo/art')).map(file => 'demo/art/' + file)
  assert.equal(files.length, 27)
  assert.deepEqual(checkFiles(files, { read: disk }), [])
  const bytes = disk(art)
  const wrong = (f: string, body: Buffer | null) => checkFiles([f], { read: () => body }).length
  for (const f of ['demo/art/extra.webp', 'demo/art/README.md', 'demo/art/nested/sansa.webp', 'other/sansa.webp', 'demo/art/face-sansa.webp']) assert(wrong(f, bytes))
  assert(wrong(art, null))
  const altered = Buffer.from(bytes)
  altered[42] ^= 1
  assert(wrong(art, altered))
  const hashes = new Map([[createHash('sha256').update(bytes).digest('hex'), true]])
  assert(checkFiles([art], { hashes, read: disk }).length)
})

test('the hook checks index bytes and mode, the working check rejects missing files and symlinks', t => {
  const scratch = path.join(root, '.context/tmp')
  mkdirSync(scratch, { recursive: true })
  const cwd = mkdtempSync(path.join(scratch, 'art-check-'))
  t.after(() => rmSync(cwd, { recursive: true }))
  const git = (...args: string[]) => execFileSync('git', args, { cwd, env: { PATH: process.env.PATH, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' } })
  git('init', '-q')
  const at = path.join(cwd, art)
  mkdirSync(path.dirname(at), { recursive: true })
  const bytes = disk(art), staged = fileReader(cwd, true), working = fileReader(cwd, false)
  const passes = (read: typeof staged) => !checkFiles([art], { read }).length
  assert(!passes(working) && !passes(staged))
  writeFileSync(at, bytes)
  git('add', art)
  assert(passes(working) && passes(staged))
  writeFileSync(at, 'changed')
  assert(!passes(working) && passes(staged))
  git('add', art)
  writeFileSync(at, bytes)
  assert(passes(working) && !passes(staged))
  renameSync(at, path.join(cwd, 'original'))
  symlinkSync('../../original', at)
  git('add', art)
  assert(!passes(working) && !passes(staged))
  unlinkSync(at)
  writeFileSync(at, bytes)
  assert(!passes(staged) && passes(working))
  renameSync(path.dirname(at), path.join(cwd, 'other'))
  symlinkSync('../other', path.dirname(at))
  assert(!passes(working))
})
