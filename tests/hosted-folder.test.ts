// The last look at a hosted copy before it goes up, tried on a made-up family with held pictures planted in it.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { test } from 'node:test'

test('the hosted copy’s last check stops every held picture planted in it', () => {
  const repo = path.join(import.meta.dirname, '..'), r = spawnSync(process.execPath, [path.join(repo, 'host/test-folder.mjs'), repo], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /all passed/)
})
