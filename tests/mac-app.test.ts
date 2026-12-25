import assert from 'node:assert/strict'
import { appendFileSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
// @ts-expect-error a plain script
import { makeApp } from '../tools/site/mac-app.mjs'

test('publishing leaves the app alone when nothing in it changed, and makes it again when something did', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'app-')), app = path.join(dir, 'Made Up.app'), site = path.join(dir, 'site/mac'), run = path.join(app, 'Contents/MacOS/open-site')
  try {
    assert.match(await makeApp(app, site), /Double-click/); assert.ok(statSync(run).mode & 0o100); assert.match(readFileSync(run, 'utf8'), /site="\$here\/\.\.\/\.\.\/site\/mac"/)
    const first = statSync(app).ino
    assert.match(await makeApp(app, site), /left alone/); assert.equal(statSync(app).ino, first)
    appendFileSync(path.join(app, 'Contents/Resources/server/server.mjs'), '\n// from before\n')
    assert.match(await makeApp(app, site), /Double-click/); assert.notEqual(statSync(app).ino, first); assert.doesNotMatch(readFileSync(path.join(app, 'Contents/Resources/server/server.mjs'), 'utf8'), /from before/)
    assert.deepEqual(readdirSync(dir), ['Made Up.app'])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
