import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import test from 'node:test'

// Simulate a fresh download even when the test runner has Vite installed.
const noVite = `import { registerHooks } from 'node:module'
registerHooks({ resolve(id, context, next) {
  if (id === 'vite') throw new Error('Missing Vite')
  return next(id, context)
} })`

function run(...args: string[]) {
  const result = spawnSync(process.execPath, [
    '--import', 'data:text/javascript,' + encodeURIComponent(noVite), 'tools/local/preview.mjs', ...args,
  ], { cwd: new URL('../', import.meta.url), encoding: 'utf8', timeout: 5000 })
  assert.equal(result.status, 1)
  assert.equal(result.stdout, '')
  assert.doesNotMatch(result.stderr, /example\.ged|Missing Vite|file:\/\/|\n\s+at /)
  return result.stderr
}

test('preview rejects file arguments before loading dependencies', () => {
  for (const args of [['example.ged'], ['--demo', 'example.ged'], ['--unknown']]) {
    assert.match(run(...args), /Never pass a file or name/)
  }
})

test('preview explains how to install missing dependencies in both modes', () => {
  assert.match(run(), /npm ci/)
  assert.match(run('--demo'), /npm ci/)
})
