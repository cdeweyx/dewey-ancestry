import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
// @ts-expect-error The repository guard is a JavaScript CLI.
import { checkFiles, fileReader, selectedFiles } from '../tools/site/check-private.mjs'

// @ts-expect-error The static builder shares this JavaScript manifest.
import { reviewedArt } from '../demo/artwork.mjs'

const art = 'demo/art/sansa.webp'
const icon = 'demo/art/tree.svg'
const root = path.resolve(import.meta.dirname, '..')
const disk = fileReader(root, false)

test('only the reviewed bytes at each exact illustration path pass, and the private hash block still wins', () => {
  const files = readdirSync(path.join(root, 'demo/art')).map(file => 'demo/art/' + file)
  assert.equal(files.length, 28)
  assert.deepEqual(checkFiles(files, { read: disk }), [])
  const bytes = disk(art)
  const wrong = (f: string, body: Buffer | null) => checkFiles([f], { read: () => body }).length
  for (const f of ['demo/art/extra.webp', 'demo/art/README.md', 'demo/art/nested/sansa.webp', 'other/sansa.webp', 'demo/art/face-sansa.webp']) assert(wrong(f, bytes))
  assert(wrong(icon, Buffer.from('<svg/>')))
  assert(wrong('demo/art/extra.svg', disk(icon)))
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
  git('-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'baseline')
  assert.deepEqual(selectedFiles(cwd, true), [])
  assert.deepEqual(selectedFiles(cwd, false), [art])
  writeFileSync(at, 'changed')
  assert(!passes(working) && passes(staged))
  git('add', art)
  writeFileSync(at, bytes)
  assert(passes(working) && !passes(staged))
  assert.deepEqual(selectedFiles(cwd, true), [art])
  renameSync(at, path.join(cwd, '.git/original'))
  symlinkSync('../../.git/original', at)
  git('add', art)
  // A committed file replaced with a link is a type change, not a modification.
  assert.equal(git('diff', '--cached', '--name-status').toString(), 'T\t' + art + '\n')
  for (const stage of [false, true]) {
    const files = selectedFiles(cwd, stage)
    assert.deepEqual(files, [art])
    assert.equal(checkFiles(files, { read: fileReader(cwd, stage) }).length, 1)
  }
  unlinkSync(at)
  writeFileSync(at, bytes)
  assert(!passes(staged) && passes(working))
  renameSync(path.dirname(at), path.join(cwd, 'other'))
  symlinkSync('../other', path.dirname(at))
  assert(!passes(working))
})

test('the standalone build rejects unreviewed inputs before loading the viewer and removes stale output', t => {
  const scratch = path.join(root, '.context/tmp')
  mkdirSync(scratch, { recursive: true })
  const cwd = mkdtempSync(path.join(scratch, 'art-build-'))
  t.after(() => rmSync(cwd, { recursive: true }))
  const dir = path.join(cwd, 'demo/art')
  const at = path.join(cwd, art)
  const stale = path.join(cwd, '.context/tmp/winterfell')
  mkdirSync(dir, { recursive: true })
  for (const file of ['demo/build.mjs', 'demo/artwork.mjs']) copyFileSync(path.join(root, file), path.join(cwd, file))
  const approved = reviewedArt(root)
  for (const [file, bytes] of approved) writeFileSync(path.join(cwd, file), bytes)
  assert.equal(reviewedArt(cwd).size, 28)
  const rejected = () => {
    mkdirSync(stale, { recursive: true })
    writeFileSync(path.join(stale, 'index.html'), 'stale')
    const result = spawnSync(process.execPath, ['demo/build.mjs'], {
      cwd, env: { PATH: process.env.PATH, HOME: cwd, TMPDIR: cwd, DEWEY_DATA: '/dev/null' },
    })
    assert.equal(result.status, 1)
    assert(result.stderr.includes('Expected the complete reviewed demo artwork'))
    assert(!existsSync(stale))
  }
  writeFileSync(path.join(cwd, icon), '<svg/>')
  rejected()
  writeFileSync(path.join(cwd, icon), approved.get(icon))
  const altered = Buffer.from(approved.get(art))
  altered[42] ^= 1
  writeFileSync(at, altered)
  rejected()
  writeFileSync(at, approved.get('demo/art/face-sansa.webp'))
  rejected()
  unlinkSync(at)
  rejected()
  writeFileSync(at, approved.get(art))
  for (const added of ['extra.webp', 'README.md', 'nested']) {
    const name = path.join(dir, added)
    if (added === 'nested') mkdirSync(name)
    else writeFileSync(name, approved.get(art))
    rejected()
    rmSync(name, { recursive: true })
  }
  renameSync(at, path.join(cwd, 'original'))
  symlinkSync('../../original', at)
  rejected()
  unlinkSync(at)
  renameSync(path.join(cwd, 'original'), at)
  renameSync(dir, path.join(cwd, 'other'))
  symlinkSync('../other', dir)
  rejected()
})
