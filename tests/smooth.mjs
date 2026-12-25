// How smooth the flight and a landing are: the time between frames during each move. A quiet Mac gives honest numbers.
// node tests/smooth.mjs <url> <chromium|webkit> <WxH[xt]> <person ids, comma separated> [landing id]
import { execFileSync } from 'node:child_process'
import * as pw from 'playwright'

const [url, engine, size, ids, land] = process.argv.slice(2)
const [w, h, t] = size.split('x')
const mine = () => execFileSync('ps', ['-axo', 'pid=,rss=,command='], { encoding: 'utf8', maxBuffer: 1e8 }).split('\n').filter((l) => l.includes('ms-playwright/')).map((l) => l.trim().split(/\s+/))
const before = new Set(mine().map((x) => x[0]))
const memory = () => Math.round(mine().filter((x) => !before.has(x[0])).reduce((n, x) => n + Number(x[1]), 0) / 1024)
const load = execFileSync('uptime', { encoding: 'utf8' }).split('averages:')[1].trim()
const browser = await pw[engine].launch(engine === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu'] } : {})
try {
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: t ? 3 : 2, hasTouch: !!t, isMobile: !!t && engine === 'chromium' })
  const bad = []; page.on('pageerror', (e) => bad.push(e.message)); page.on('console', (m) => m.type() === 'error' && bad.push(m.text()))
  let bytes = 0; page.on('requestfinished', async (r) => { bytes += (await r.sizes().catch(() => null))?.responseBodySize ?? 0 })
  // Counted from the first frame, so the change from the still to the live map is in it.
  await page.addInitScript(() => { window.__t = []; let was = performance.now(); const f = (n) => { window.__t.push(n - was); was = n; requestAnimationFrame(f) }; requestAnimationFrame(f); const look = () => { if (document.querySelector('.sky.drawn')) { window.__t.length = 0 } else requestAnimationFrame(look) }; requestAnimationFrame(look) })
  const t0 = Date.now(); await page.goto(url)
  await page.waitForFunction(() => document.querySelector('.sky.drawn') && document.querySelector('.sky').dataset.state === 'ok', null, { timeout: 60000 })
  console.log(`${engine} ${size}, load ${load}\nready to fly in ${Date.now() - t0} ms, ${Math.round(bytes / 1024)} KB, ${memory()} MB`)
  const run = async (name, go, ms, fresh = true) => {
    if (fresh) await page.evaluate(() => { window.__t.length = 0 }); await go(); await page.waitForTimeout(ms)
    const a = (await page.evaluate(() => window.__t.slice(1))).sort((x, y) => x - y)
    const at = (p) => a[Math.min(a.length - 1, Math.floor(a.length * p))].toFixed(1)
    console.log(`${name.padEnd(22)} middle ${at(0.5)} ms, 95% under ${at(0.95)}, worst ${a.at(-1).toFixed(0)}, over 34 ms: ${a.filter((x) => x > 34).length} of ${a.length}`)
  }
  await run('still to live', () => {}, 1500, false)
  for (const id of ids.split(',')) await run(`fly to ${id}`, () => page.evaluate((x) => { location.hash = `#/person/${x}` }, id), 4000)
  await run('whole family', () => page.evaluate(() => { location.hash = '#/' }), 1500)
  if (!t) await run('scroll back in time', async () => { await page.mouse.move(w / 2, h / 2); for (let i = 0; i < 60; i++) { await page.mouse.wheel(0, 60); await page.waitForTimeout(40) } }, 800)
  if (land) {
    await page.evaluate((x) => { location.hash = `#/person/${x}` }, land); await page.waitForTimeout(4000)
    await run('landing', () => page.evaluate((x) => { location.hash = `#/home/${x}` }, land), 8000)
    await run('back up', () => page.click('.back-btn'), 3000)
  }
  console.log(`memory at the end: ${memory()} MB`, JSON.stringify(await page.evaluate(() => window.__flight?.stats?.() ?? null)))
  console.log(bad.length ? `ERRORS\n${bad.join('\n')}` : 'no errors')
} finally { await browser.close() }
