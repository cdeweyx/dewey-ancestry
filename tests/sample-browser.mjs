// After npm run build. No dev switches or map server. Only loopback requests.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:http'
import path from 'node:path'
import { chromium, webkit } from 'playwright'
import { serveFile } from '../server/files.mjs'

const views = {
  '': '.sky[data-state=ok] ~ .hud .made-up',
  tree: '.tree-lines',
  'tree/fan': '.tree-lines',
  artifacts: '.ar-hung img',
  places: '.pl-list .pl-first',
  timeline: '.tl-stories li',
  summary: '.su-next',
}
async function visit(browser, url, routes) {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  const failures = []
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === new URL(url).origin) return route.continue()
    failures.push('off-site request')
    return route.abort()
  })
  page.on('pageerror', () => failures.push('page error'))
  page.on('response', (r) => { if (r.status() >= 400) failures.push(r.status()) })
  for (const [view, ready] of Object.entries(routes)) {
    console.log(browser.browserType().name(), view || 'overview')
    await page.goto('about:blank')
    await page.goto(url + '#/' + view)
    await page.locator(ready).first().waitFor({ timeout: 10000 })
    if (view.startsWith('tree')) assert.equal(await page.locator('.tree-title').innerText(), view === 'tree' ? 'Tree' : 'Fan')
    if (view === 'places') assert.equal(await page.locator('.pl-none, .pl-gone').count(), 0)
    if (!view) {
      assert.deepEqual(await page.locator('.views a').allInnerTexts(), ['Overview', 'Tree', 'Artifacts', 'Places', 'Timeline', 'Story'])
      assert.match(await page.title(), /Merrows/)
      for (const href of await page.locator('link[href]').evaluateAll((a) => a.map((l) => l.href))) {
        assert.equal(new URL(href).origin, new URL(url).origin)
        assert.ok((await page.request.get(href, { maxRedirects: 0 })).ok())
      }
    }
    await page.waitForLoadState('networkidle')
    assert.equal(new URL(page.url()).hash, '#/' + view)
    assert.equal(await page.locator('[role=alert]:visible').count(), 0)
    assert.deepEqual(failures, [])
  }
  await page.close()
}

const cli = spawn(process.execPath, ['server/server.mjs', '--site', 'build/sample', '--port', '0', '--stay'])
const staticSite = createServer((req, res) => serveFile(path.resolve('build/sample-film'), req, res))
try {
  const url = String((await once(cli.stdout, 'data'))[0]).trim()
  assert.match(url, /^http:\/\/localhost:\d+\/$/)
  staticSite.listen(0, '127.0.0.1')
  await once(staticSite, 'listening')
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch()
    try {
      await visit(browser, url, views)
      await visit(browser, 'http://127.0.0.1:' + staticSite.address().port + '/', { ...views, summary: '.su-x-film' })
    } finally { await browser.close() }
  }
} finally {
  cli.kill()
  staticSite.close()
}
