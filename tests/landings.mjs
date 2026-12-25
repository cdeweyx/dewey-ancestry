// Goes down to every landing and back, in a row, and says how long each took, what loaded before it was asked for, and how
// much memory the browser holds at the end. node tests/landings.mjs <url> <out folder> <chromium|webkit> <WxH[xt]>
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import * as pw from 'playwright'

const [url, out, engine, size] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const [w, h, t] = size.split('x')
const mine = () => execFileSync('ps', ['-axo', 'pid=,rss=,command='], { encoding: 'utf8', maxBuffer: 1e8 }).split('\n').filter((l) => l.includes('ms-playwright/')).map((l) => l.trim().split(/\s+/))
const before = new Set(mine().map((x) => x[0]))
const memory = () => Math.round(mine().filter((x) => !before.has(x[0])).reduce((n, x) => n + Number(x[1]), 0) / 1024)
const browser = await pw[engine].launch(engine === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu'] } : {})
try {
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: t ? 3 : 1, hasTouch: !!t, isMobile: !!t && engine === 'chromium' })
  const bad = [], loaded = []
  page.on('pageerror', (e) => bad.push(e.message)); page.on('console', (m) => m.type() === 'error' && bad.push(m.text()))
  page.on('requestfinished', async (r) => { const s = await r.sizes().catch(() => null); loaded.push([new URL(r.url()).pathname, s?.responseBodySize ?? 0]) })
  await page.goto(url); await page.waitForTimeout(2500)
  console.log('before anything is pressed:', loaded.length, 'files,', Math.round(loaded.reduce((n, x) => n + x[1], 0) / 1024), 'KB; from the landing:', loaded.filter((x) => x[0].includes('/landing/')).length)
  const { landings } = await (await page.request.get(new URL('data/site.json', url).href)).json()
  await page.waitForSelector('.sky.drawn[data-state=ok]', { state: 'attached', timeout: 60000 })
  console.log('memory in the flight:', memory(), 'MB')
  for (const id of Object.keys(landings)) {
    const n = loaded.length
    await page.evaluate((x) => { location.hash = `#/person/${x}` }, id); await page.waitForTimeout(1800)
    const early = loaded.slice(n).filter((x) => x[0].includes('/landing/')).length
    const at = Date.now()
    await page.getByRole('button', { name: /^Go down to/ }).click()
    for (const ms of [150, 500, 900]) { await page.waitForTimeout(ms === 150 ? 150 : ms === 500 ? 350 : 400); await page.screenshot({ path: path.join(out, `${id}-${ms}.jpg`), type: 'jpeg', quality: 80 }) }
    await page.waitForSelector('.ground.on', { timeout: 30000 }); const took = Date.now() - at
    await page.waitForTimeout(6000); await page.screenshot({ path: path.join(out, `${id}-land.jpg`), type: 'jpeg', quality: 84 })
    await page.locator('.back-btn').click(); await page.waitForTimeout(1400)
    await page.screenshot({ path: path.join(out, `${id}-back.jpg`), type: 'jpeg', quality: 80 })
    const where = await page.evaluate(() => location.hash)
    console.log(id, landings[id].place, `open in ${took} ms`, `asked early: ${early}`, `back at ${where}`, `focus: ${await page.evaluate(() => document.activeElement?.tagName + ' ' + (document.activeElement?.textContent ?? '').slice(0, 24))}`, `${memory()} MB`)
  }
  await page.waitForTimeout(3000); console.log('memory at the end:', memory(), 'MB')
  console.log(bad.length ? `ERRORS\n${bad.join('\n')}` : 'no errors')
} finally { await browser.close() }
