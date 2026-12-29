// Empty search on the made-up Merrows. Reuse the sample drawing to exercise Round.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium, webkit } from 'playwright'
import { buildFamily, firstName, suggestions } from '../app/src/data/family.ts'
import { startServer } from '../server/server.mjs'

const root = 'build/sample', site = JSON.parse(readFileSync(root + '/data/site.json', 'utf8'))
assert.equal(site.madeUp, true)
const f = buildFamily(site), selected = f.shown.filter((p) => p.name.known).slice(0, 10).reverse()
const picture = f.shown.flatMap((p) => p.pictures).find((x) => x.face)
const ids = selected.map((p) => p.id)
const server = await startServer({ root, port: 0, stay: true })
try {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch()
    try {
      for (const [width, height, scale, configured] of [[1280, 800, 100, false], [1280, 800, 100, true], [1024, 600, 200, true], [390, 844, 100, true]]) {
        const phone = width === 390, page = await browser.newPage({ viewport: { width, height }, hasTouch: phone, reducedMotion: 'reduce' })
        page.setDefaultTimeout(8000)
        if (configured) await page.route(/data\/(first|rest)-.*\.json/, async (route) => {
          const response = await route.fetch(), first = await response.json()
          if (!first.relatives) {
            for (const id of ids) if (first.people[id]) delete first.people[id].pictures
            return route.fulfill({ response, json: first })
          }
          first.desktopSuggestions = ids
          for (const p of [...first.people, ...first.relatives]) if (ids.includes(p.id)) p.pictures = [{ ...picture, people: [p.id] }]
          await route.fulfill({ response, json: first })
        })
        await page.goto(server.url + '?views#/tree')
        if (scale !== 100) await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
        await page.locator('.find-open').first().click()
        const buttons = page.locator('.find-near button')
        await buttons.first().waitFor()
        await page.evaluate(() => document.fonts.ready)
        const expected = configured && !phone ? selected : suggestions(f, phone)
        assert.deepEqual(await buttons.locator('.dw-name').allTextContents(), expected.map(firstName))
        if (configured && !phone) {
          const tops = await buttons.evaluateAll((items) => items.map((b) => Math.round(b.getBoundingClientRect().top)))
          assert.equal(new Set(tops).size, scale === 100 ? 2 : 4)
          assert.equal(await page.locator('.find-results').evaluate((el) => el.scrollWidth <= el.clientWidth), true)
          if (scale === 100) {
            await page.waitForFunction(() => [...document.querySelectorAll('.find-near img')].filter((x) => x.naturalWidth).length === 10)
            if (process.env.SUGGESTION_SHOT && engine === chromium) await page.locator('.find-results').screenshot({ path: process.env.SUGGESTION_SHOT })
          }
          await buttons.nth(4).focus()
          await page.keyboard.press('Tab')
          assert.equal(await buttons.nth(5).evaluate((b) => b === document.activeElement), true)
          await page.keyboard.press('Enter')
          await page.waitForFunction((id) => location.hash.includes(id), ids[5])
        }
        await page.close()
      }
    } finally { await browser.close() }
  }
} finally { server.close() }
