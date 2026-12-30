// Only synthetic bytes. Run with the repository's shared Playwright browser.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { chromium, webkit } from 'playwright'
import { branches } from './branches.ts'

const servers = []
async function launch(...args) {
  const child = spawn(process.execPath, ['preview.mjs', ...args], { cwd: import.meta.dirname, stdio: ['ignore', 'pipe', 'pipe'] })
  const run = { child, log: '' }
  servers.push(run)
  for (const stream of [child.stdout, child.stderr]) stream.on('data', b => { run.log += b })
  const line = await Promise.race([once(child.stdout, 'data'), once(child, 'exit').then(() => { throw Error('Preview failed') })])
  const url = String(line[0]).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
  assert.ok(url)
  return url
}

const browser = await (process.argv[2] === 'webkit' ? webkit : chromium).launch()
try {
  const url = await launch(), demo = await launch('--demo')
  assert.notEqual(url, demo)
  for (const path of ['phone', 'alive', 'data/site.json', 'merrows.json', '.env', 'preview.mjs', 'assets/', 'sign-out']) {
    assert.equal((await fetch(url + path)).status, 404)
  }
  assert.equal((await fetch(url, { method: 'POST' })).status, 404)
  for (const path of ['notices.txt', 'fonts/OFL.txt']) {
    const notice = await fetch(url + path)
    assert.equal(notice.status, 200)
    assert.equal(await notice.text(), readFileSync(new URL('../../app/public/' + path, import.meta.url), 'utf8'))
  }
  const response = await fetch(url)
  assert.match(response.headers.get('content-security-policy'), /default-src 'none'/)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce', serviceWorkers: 'block' })
  page.setDefaultTimeout(5500)
  let errors = 0, unexpected = 0
  page.on('pageerror', () => errors++)
  page.on('console', () => errors++)
  await page.route('**/*', route => {
    const req = route.request(), resource = new URL(req.url())
    if (![url, demo].includes(resource.origin + '/') || resource.search || req.method() !== 'GET' ||
      !/^\/(assets\/[\w.-]+\.(css|js)|fonts\/(goudy|hanken)\.woff2|notices\.txt|fonts\/OFL\.txt)?$/.test(resource.pathname)) {
      unexpected++
      return route.abort()
    }
    return route.continue()
  })
  const body = () => page.locator('body').innerText()
  const visit = async (hash, text) => {
    await page.evaluate(h => { location.hash = '#/' + h }, hash)
    if (hash === 'tree/fan') await page.getByRole('group', { name: 'Fan' }).waitFor()
    else await page.getByText(text, { exact: false }).filter({ visible: true }).first().waitFor()
    assert.doesNotMatch(await page.title(), /Alias|Harbor|Sam |Alex |PRIVATE/)
    assert.doesNotMatch(await body(), /wife|husband|daughter|father|mother|Sign Out|Share on|Open on|Try Again/i)
  }
  const select = async (who, focus) => {
    await page.locator('select').first().selectOption(who)
    await page.locator('select').last().selectOption(focus)
    await page.click('.primary')
    await page.waitForSelector('.tree-p')
  }
  const consent = async () => {
    await page.waitForSelector('input[type=file]')
    assert.ok(await page.isDisabled('input[type=file]'))
    await page.check('input[type=checkbox]')
  }
  const choose = async (buffer, ext = 'json') => page.setInputFiles('input[type=file]', { name: 'PRIVATE.' + ext, mimeType: 'text/plain', buffer })
  await page.goto(demo)
  assert.equal(await page.locator('input[type=file]').count(), 0)
  await select('I1', 'I1')
  assert.match(await body(), /Made-up Merrows/i)
  await page.goto(url)
  await consent()
  const fixture = JSON.parse(readFileSync(new URL('merrows.json', import.meta.url)))
  delete fixture.madeUp
  fixture.people[1].bornPlace = 'Merrow Harbor'
  await choose(Buffer.from(JSON.stringify(fixture)))
  await page.locator('select').last().selectOption('I2')
  assert.match(await body(), /Parents · Sam Merrow \(I4\).*Children · Alex Merrow/)
  await select('I1', 'I2')
  assert.equal(await page.locator('.tree-p').filter({ hasText: 'Alex' }).count(), 0)
  await page.getByRole('link', { name: 'Local tree, Overview', exact: true }).click()
  await page.waitForURL(url + '#/')
  await page.getByRole('button', { name: 'Start over' }).waitFor()
  await page.getByRole('link', { name: 'See the tree' }).click()
  await page.getByRole('button', { name: 'Find Someone' }).click()
  await page.getByRole('button', { name: 'See Everyone' }).click()
  await page.getByText('Others in the file').waitFor()
  assert.match(await body(), /Alex Merrow/)
  assert.match(await body(), /River Merrow/)
  await page.reload()
  await consent()
  await choose(Buffer.from(JSON.stringify(fixture)))
  await select('I1', 'I1')
  await page.locator('.tree-p').filter({ hasText: 'Alex' }).first().click()
  await page.getByText('You · Starting person · Living').waitFor()
  await visit('tree?person=p1', 'Alex Merrow’s parent')
  await visit('tree/fan', 'Sam Merrow (I4)')
  await visit('places', 'Merrow Harbor')
  await page.locator('[data-place="place-0"]').first().click()
  await page.waitForURL('**/#/places/place-0')
  await page.getByText('1940 and 1970', { exact: false }).first().waitFor()
  await visit('timeline', 'Born in Merrow Harbor')
  await visit('artifacts', 'Nothing here yet')
  await visit('summary', 'The story isn’t here yet')
  await visit('everyone', 'Starting person')
  await visit('', 'This preview doesn’t include maps')
  await visit('phone', 'This preview doesn’t include maps')
  assert.equal(await page.locator('a[href^="http"],[src^="http"]').count(), 0)
  await page.reload()
  await consent()
  assert.doesNotMatch(await body(), /Merrow|PRIVATE/)
  await choose(Buffer.from('{"PRIVATE":'))
  await page.waitForSelector('[role=alert]')
  assert.doesNotMatch(await body(), /Merrow|PRIVATE/)
  assert.equal(await page.locator('.tree-p,select').count(), 0)
  await page.setViewportSize({ width: 375, height: 740 })
  const ged = readFileSync(new URL('merrows.ged.txt', import.meta.url), 'utf8').replace('1 NOTE Made-up Merrows\n', '')
    .replace('1 NAME Alex', '1 OBJE\n2 FILE https://example.invalid/PRIVATE\n1 NAME Alex')
  await choose(Buffer.from(ged), 'ged')
  await page.getByText(/leaves out/).waitFor()
  await select('I1', 'I2')
  await page.locator('.tree-p').filter({ hasText: 'I2' }).first().waitFor()
  await page.locator('.tree-p').filter({ hasText: 'I4' }).first().waitFor()
  await page.click('.find-open')
  await page.fill('[role=combobox]', 'myself')
  await page.locator('[role=option]').first().click()
  await page.getByText('You · Living', { exact: true }).waitFor()
  await page.locator('.who').getByText('Sam Merrow (I2)’s child', { exact: true }).waitFor()
  assert.doesNotMatch(await body(), /Starting person/)
  await visit('everyone', 'Others in the file')
  await visit('tree/fan', 'Sam Merrow (I2)')
  await page.reload()
  await consent()
  for (const width of [1280, 1600, 375]) {
    await page.setViewportSize({ width, height: 720 })
    for (const { buffer, ext } of branches(width === 375)) {
      await choose(buffer, ext)
      await select('A', 'A')
      const card = letter => page.locator('.tree-p[aria-label^="Alias ' + letter + '"]')
      const child = width === 375 ? 'C' : 'E'
      await card('H').waitFor()
      await card(child).waitFor()
      await page.waitForFunction(letter => {
        const y = id => document.querySelector('.tree-p[aria-label^="Alias ' + id + '"]').getBoundingClientRect().top
        return y('H') < y(letter) - 20
      }, child)
      await page.reload()
      await consent()
    }
  }
  const twins = { people: [{ id: 'A', name: "Sam O'Neil", born: 1900, bornPlace: 'Harbor' },
    { id: 'B', name: 'Sam O’Neil', born: 1900, bornPlace: 'Harbor' },
    { id: 'C', name: 'Sam O’Neil (A)', born: 1950, bornPlace: 'Harbor' },
    { id: 'D', name: 'River', born: 2020, bornPlace: 'Harbor' }] }
  await choose(Buffer.from(JSON.stringify(twins)))
  await select('!', 'D')
  await visit('timeline', 'Sam O’Neil (A)')
  const labels = await page.locator('.tl-rows li').allInnerTexts()
  for (const id of ['A', 'B']) assert.ok(labels.some(row => row.includes('1900') && row.includes('Sam O’Neil (' + id + ')')))
  await visit('places', '1900, 1950 and 2020')
  await page.reload()
  await consent()
  const sparse = { people: [{ id: 'PRIVATE', name: 'Alias' }] }
  await choose(Buffer.from(JSON.stringify(sparse)))
  await select('PRIVATE', 'PRIVATE')
  assert.doesNotMatch(await body(), /Merrow|PRIVATE/)
  await visit('tree?person=you', 'You · Starting person · Living')
  await visit('tree/fan', 'Alias')
  await visit('places', 'There are no places')
  await visit('timeline', 'There’s nothing here yet')
  await visit('summary', 'The story isn’t here yet')
  await visit('artifacts', 'Nothing here yet')
  await visit('everyone', 'Alias')
  await visit('', 'This preview doesn’t include maps')
  await page.getByRole('button', { name: 'Start over' }).click()
  await consent()
  sparse.people[0].name = 'Corrected'
  await choose(Buffer.from(JSON.stringify(sparse)))
  await select('!', 'PRIVATE')
  await visit('tree?person=you', 'Starting person')
  assert.doesNotMatch(await body(), /Merrow|Alias|Living|Deceased|PRIVATE/)
  assert.match(await body(), /Corrected/)
  assert.equal(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]).includes('PRIVATE')), false)
  assert.equal(errors, 0, 'No browser errors or console output')
  assert.equal(unexpected, 0, 'Only static assets on the two loopback servers')
  for (const run of servers) assert.match(run.log, /^Open http:\/\/127\.0\.0\.1:\d+\/ in a private window\. Close it when done, then press Ctrl\+C here\.\n$/)
  console.log('Local preview passed on desktop and narrow screens.')
} finally {
  await browser.close()
  for (const { child } of servers) if (child.exitCode === null) child.kill()
}
