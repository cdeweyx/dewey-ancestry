// The last look at a hosted copy before it goes up, tried on a made-up family with held pictures planted in it.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

test('the hosted copy’s last check stops every held picture planted in it', () => {
  const repo = path.join(import.meta.dirname, '..'), r = spawnSync(process.execPath, [path.join(repo, 'host/test-folder.mjs'), repo], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /all passed/)
})

test('the last look at the views stops a mark for hosting with something in it', () => {
  const repo = path.join(import.meta.dirname, '..'), box = mkdtempSync(path.join(tmpdir(), 'mark-')), site = path.join(box, 'site'), data = path.join(box, 'data')
  const put = (f: string, b: string) => { mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, b) }
  const look = () => { const r = spawnSync(process.execPath, [path.join(repo, 'host/check-views.mjs'), site, data, repo], { encoding: 'utf8' }); return { status: r.status, said: r.stdout + r.stderr } }
  const list = 'LANDINGS({"merrowton":{"words":{"a":"The mill"}}})\n'
  put(path.join(data, 'finds/finds.json'), '{"items":[]}'); put(path.join(data, 'family/family.json'), '{"people":[]}')
  put(path.join(data, 'parts/landing/index.js'), list); put(path.join(data, 'parts/views/tree/list.json'), '{}')
  const town = path.join(site, 'parts/landing-0123456789'), tree = path.join(site, 'parts/view_tree-0123456789')
  put(path.join(town, 'index.js'), list); put(path.join(tree, 'list.json'), '{}'); for (const d of [town, tree]) put(path.join(d, 'hosted-ok'), '')
  try {
    const clean = look(); assert.equal(clean.status, 0, clean.said)
    for (const f of [path.join(town, 'hosted-ok'), path.join(tree, 'hosted-ok'), path.join(site, 'hosted-ok')]) {
      put(f, 'Merrow'); const r = look(); assert.equal(r.status, 1, `${f} went through`)
      assert.ok(r.said.includes(`WRONG ${path.relative(site, f)} has something in it`), r.said); assert.doesNotMatch(r.said, /Merrow/, 'it says what’s in the file')
      put(f, ''); const again = look(); assert.equal(again.status, 0, again.said)
    }
  } finally { rmSync(box, { recursive: true, force: true }) }
})
