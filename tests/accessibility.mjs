// Made-up Merrows only. node tests/accessibility.mjs [chromium|webkit]
import assert from 'node:assert/strict'
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'
import { lendLand } from './lend.mjs'

const engine = process.argv[2] ?? 'chromium', port = +(process.env.PORT ?? 4362)
const server = await startServer({ root: 'build/sample', port, stay: true }), url = `http://localhost:${port}/?views#/`
const browser = await pw[engine].launch(), errors = []
const page = async (width) => {
  const phone = width < 600
  const p = await browser.newPage({ viewport: { width, height: phone ? 844 : 900 }, hasTouch: phone, isMobile: phone, reducedMotion: 'reduce' })
  p.setDefaultTimeout(6000)
  p.on('pageerror', (e) => errors.push([width, p.url(), e.message]))
  return p
}
const grow = async (p, scale = 2) => {
  await p.evaluate((scale) => { document.documentElement.style.fontSize = `${106.25 * scale}%` }, scale)
  await p.waitForTimeout(600)
}
const line = (p) => p.locator('.tree-p[data-key="you"] .tree-line:not(.is-going)').last()
const position = (p) => p.locator('.view-in').evaluate((e) => [e.scrollLeft, e.scrollTop])
const heading = (p) => p.waitForSelector('.sheet h2:focus')
const named = async (p) => assert.equal(await p.getByRole('button', { name: '', exact: true }).count(), 0, 'unnamed button')
const shot = async (p, name) => { if (process.env.ANC_SHOTS) await p.screenshot({ path: `.context/tmp/${engine}-${name}.png` }) }

async function navigation() {
  const p = await page(820)
  await p.goto(url + 'tree')
  const pair = p.locator('nav.pair'), fan = pair.getByRole('link', { name: 'Fan' })
  const find = p.getByRole('button', { name: 'Find Someone', exact: true })
  await fan.waitFor()
  const font = () => fan.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))
  const normal = await font()
  const clear = async (width) => {
    await p.setViewportSize({ width, height: 900 })
    await p.waitForSelector(width > 760 ? 'nav.views' : '.row nav')
    await find.waitFor()
    const ok = await p.evaluate(() => {
      const all = [...document.querySelectorAll('.name, .dw-bar > a, .ar-choices button, .find-open')]
      const boxes = all.map((e) => e.getBoundingClientRect())
      return boxes.every((r, i) => r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight &&
        all[i].contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) &&
        boxes.slice(i + 1).every((b) => b.left >= r.right || b.right <= r.left || b.top >= r.bottom || b.bottom <= r.top))
    })
    assert(ok, `navigation visible and operable at ${width} on ${p.url()}`)
  }
  await clear(820)
  await grow(p, 1.5)
  await clear(820)
  await grow(p)
  for (const width of [760, 761, 900, 1024, 1100, 1280, 820]) await clear(width)
  assert(Math.abs(await font() - 2 * normal) < .1, 'Fan text doubles')
  await pair.getByRole('link', { name: 'Tree' }).focus()
  await p.keyboard.press(engine === 'webkit' ? 'Alt+Tab' : 'Tab')
  assert(await fan.evaluate((e) => e.matches(':focus-visible')))
  await p.keyboard.press('Enter')
  await p.waitForURL(url + 'tree/fan')
  await clear(820)
  await find.press('Enter')
  await p.waitForSelector('.find input:focus')
  await p.keyboard.press('Escape')
  await p.waitForSelector('.find-open:focus')
  await p.locator('nav.views').getByRole('link', { name: 'Artifacts' }).click()
  await p.waitForSelector('.ar-choices')
  for (const width of [761, 820, 1024, 1280]) await clear(width)
  await grow(p, 1.6)
  await clear(761)
  await p.close()
}

async function overview(width) {
  const p = await page(width)
  await p.goto(url)
  await p.waitForSelector('.plain-name:not([hidden])')
  await grow(p)
  const boxes = await p.locator('.plain-name:not([hidden])').evaluateAll((es) => es.map((e) => e.getBoundingClientRect().toJSON()))
  assert(boxes.length > 0)
  for (const [i, a] of boxes.entries()) {
    assert(a.height >= 48 && a.left >= 0 && a.top >= 0 && a.right <= width && a.bottom <= p.viewportSize().height)
    assert(!boxes.slice(i + 1).some((b) => a.right > b.left && a.left < b.right && a.top < b.bottom && a.bottom > b.top))
  }
  await p.close()
}

async function tree(width) {
  const p = await page(width)
  await p.goto(url + 'tree')
  const opener = p.locator('.tree-p[data-key="you"]')
  await opener.waitFor()
  await p.waitForTimeout(700)
  const height = (await line(p).boundingBox()).height
  if (width < 600) {
    for (const how of ['Escape', 'Enter', 'tap', 'Back']) {
      const touch = how === 'tap'
      const before = await position(p)
      if (touch) await opener.tap()
      else { await p.locator('.tree-title').focus(); await p.keyboard.press('Tab'); assert(await opener.evaluate((e) => e.matches(':focus-visible'))); await p.keyboard.press('Enter') }
      await heading(p)
      const next = p.locator('.sheet button.row-of').first()
      const first = p.url()
      if (touch) await next.tap()
      else { await p.keyboard.press('Tab'); assert(await next.evaluate((e) => e.matches(':focus-visible'))); await p.keyboard.press('Space') }
      await p.waitForURL((u) => u.href !== first)
      await heading(p)
      assert.equal(await p.locator('.view-in[inert]').count(), 1)
      const close = p.getByRole('button', { name: 'Close', exact: true })
      if (touch) await close.tap()
      else if (how === 'Back') { await p.goBack(); await p.waitForURL(first); await heading(p); await p.goBack() }
      else if (how === 'Enter') await close.press('Enter')
      else await p.keyboard.press('Escape')
      await p.locator('.sheet').waitFor({ state: 'detached' })
      assert(await opener.evaluate((e) => e === document.activeElement), `lost opener after ${how}`)
      assert.deepEqual(await position(p), before, `tree moved after ${how}`)
      if (how === 'Escape') await shot(p, 'return')
    }
  }
  await grow(p)
  const box = await line(p).boundingBox()
  assert(Math.abs(box.height / height - 2) < .05, 'tree text doubles')
  await shot(p, 'tree-' + width)
  assert(box.x >= 0 && box.x + box.width <= width && box.y + box.height <= (await p.locator('nav.views, .row .dw-bar').boundingBox()).y, 'starting name is in sight')
  await p.close()
}

async function people(width) {
  const p = await page(width)
  await p.goto(url + 'places')
  await p.locator('.pl-first').waitFor()
  await grow(p)
  await named(p)
  await p.locator('.pl-first').tap()
  await p.getByRole('button', { name: 'Everyone Here' }).tap()
  await p.waitForSelector('.pl-everyone .pl-person:focus')
  await named(p)
  const rows = await p.locator('.pl-person').evaluateAll((buttons) => buttons.map((b) => {
    const name = b.querySelector('.dw-name').getBoundingClientRect(), sub = b.querySelector('.dw-small')?.getBoundingClientRect(), rect = b.getBoundingClientRect()
    return !sub || ((name.bottom <= sub.top + 1 || name.right <= sub.left + 1) && sub.right <= rect.right + 1 && sub.bottom <= rect.bottom + 1)
  }))
  assert(rows.length > 6 && rows.every(Boolean), 'every name clears its relationship and years')
  const top = await p.locator('.pl-person:focus').boundingBox()
  const title = await p.locator('.pl-sheet.is-past .pl-past').boundingBox()
  assert(top.y >= title.y + title.height - 1, 'the sticky heading clears the first focused name')
  await shot(p, 'people-' + width)
  // Unlike a tree node, the original list button has no special focus handling.
  const row = p.locator('.pl-person').first()
  await row.tap()
  await heading(p)
  const related = p.locator('.sheet button.row-of').first()
  const first = p.url()
  await related.tap()
  await p.waitForURL((u) => u.href !== first)
  await heading(p)
  await p.keyboard.press('Escape')
  await p.locator('.sheet').waitFor({ state: 'detached' })
  assert(await row.evaluate((e) => document.activeElement === e), 'return to the list button')
  await p.close()
}

async function places() {
  const p = await page(1440)
  await lendLand(p)
  await p.route(/\/view_places[^/]*\/atlas\.json/, async (r) => {
    const response = await r.fetch(), json = await response.json()
    json.areas.forEach((a, i) => { a.spot = { x: 980 + i * 85, y: 210 + i * 95, side: 'l' } })
    json.voyages = [{ id: 'kite', ship: 'Kite', year: 1901, from: { name: 'A', at: [50, 0] }, to: { name: 'B', at: [41, -70] }, landed: true, people: ['p1'], line: { way: [[430, 550], [730, 500], [920, 550]], t: .5, dy: -12 } }]
    await r.fulfill({ response, json })
  })
  await p.goto(url + 'places')
  const ship = p.getByRole('button', { name: 'Kite, 1901, a crossing', exact: true })
  await ship.waitFor()
  await named(p)
  const size = () => p.locator('.pl-name b').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize))
  const normal = await size()
  await grow(p)
  assert.equal(await size(), 2 * normal)
  await ship.waitFor()
  const lost = p.getByRole('button', { name: /People Not on the Map/ })
  const rect = await lost.boundingBox()
  assert(rect.y + rect.height <= (await p.locator('nav.views, .row .dw-bar').boundingBox()).y)
  const lum = (rgb) => rgb.map((c) => c / 255).map((c) => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4).reduce((n, c, i) => n + c * [.2126, .7152, .0722][i], 0)
  const ink = await ship.evaluate((e) => getComputedStyle(e).color.match(/\d+/g).map(Number))
  const ratio = (lum([223, 230, 236]) + .05) / (lum(ink) + .05) // lendLand's pale water
  console.log(engine, 'ship contrast', ratio.toFixed(2))
  assert(ratio >= 4.5)
  const clear = await p.evaluate(() => {
    const labels = [...document.querySelectorAll('.pl-name')].filter((e) => +getComputedStyle(e).opacity)
    const boxes = [...labels.flatMap((e) => [...e.children]), ...document.querySelectorAll('.pl-ship button > span')].map((e) => e.getBoundingClientRect())
    return boxes.every((a, i) => boxes.slice(i + 1).every((b) => Math.min(a.bottom, b.bottom) <= Math.max(a.top, b.top) + 1 || Math.min(a.right, b.right) <= Math.max(a.left, b.left) + 1))
  })
  assert(clear, 'map labels and counts are separate')
  await shot(p, 'map')
  await ship.press('Enter')
  await p.getByRole('heading', { name: 'The Kite' }).waitFor()
  await named(p)
  await p.close()
}

async function photo() {
  const p = await page(390)
  await p.route('**/img/*.webp', (r) => r.abort())
  await p.goto(url + 'tree?person=p1')
  await p.locator('.who-face .dw-initials').waitFor()
  assert.equal(await p.locator('.who-face .dw-initials').textContent(), 'WM')
  assert.match(await p.locator('.who-face').ariaSnapshot(), /button "See the picture of Walter Merrow"/)
  await p.waitForTimeout(500)
  await shot(p, 'photo')
  await p.close()
}

try {
  for (const check of [navigation, () => tree(390), () => tree(1440), () => people(320), () => people(390), places, photo, () => overview(390), () => overview(1440)]) {
    try { await check() } catch (e) { errors.push(e.stack) }
  }
  assert.deepEqual(errors, [])
  console.log(engine, 'accessibility checks passed')
} finally { await browser.close(); await server.close() }
