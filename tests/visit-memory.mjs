// A five-minute visit at phone size, and what the browser holds above an empty one. node tests/visit-memory.mjs <url> <chromium|webkit> [minutes] [flight]
import * as pw from 'playwright'
import { watch } from './mine.mjs'

const [url, engine = 'webkit', minutes = '5', only = ''] = process.argv.slice(2)
const w = watch()
const browser = await pw[engine].launch(engine === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu'] } : {})
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: engine === 'chromium' })
  const bad = []; page.on('pageerror', (e) => bad.push(e.message)); page.on('console', (m) => m.type() === 'error' && bad.push(m.text()))
  await page.waitForTimeout(800); w.add(); await page.waitForTimeout(2000)
  const empty = w.memory().all
  let top = { mb: 0 }; const all = []
  const look = (what) => { const m = w.memory(), mb = m.all - empty; all.push(mb); if (mb > top.mb) top = { mb, what, ...m } }
  w.opening(); await page.goto(url); await page.waitForTimeout(600); w.opened()
  await page.waitForFunction(() => { const b = document.querySelector('.opening .btn.main'); return b && !b.disabled }, null, { timeout: 60000 })
  const { people, landings } = await (await page.request.get(new URL('data/site.json', url).href)).json()
  await page.click('.opening .btn.main'); await page.waitForTimeout(1500); look('home')
  console.log(`${engine}, empty browser ${empty} MB (${w.memory().count} processes). In the flight: +${all[0]}`)
  const ground = Object.keys(landings), far = people.filter((p) => p.pictures?.length || p.back > 5).map((p) => p.id)
  const end = Date.now() + Number(minutes) * 60000
  for (let i = 0; Date.now() < end; i++) {
    const land = i % 4 === 3 && only !== 'flight'
    const id = land ? ground[(i >> 2) % ground.length] : far[(i * 37) % far.length]
    await page.evaluate((x) => { location.hash = `#/person/${x}` }, id)
    for (let k = 0; k < 5; k++) { await page.waitForTimeout(900); look(`flying to ${id}`) }
    if (land) {
      await page.evaluate((x) => { location.hash = `#/home/${x}` }, id); const at = all.length
      for (let k = 0; k < 13; k++) { await page.waitForTimeout(900); look(`on the ground at ${landings[id].place}`) }
      await page.locator('.back-btn').click().catch(() => {}); for (let k = 0; k < 10; k++) { await page.waitForTimeout(900); look("coming back up") }
      console.log(`${landings[id].place}: most +${Math.max(...all.slice(at))}, after coming back +${all.at(-1)}`)
    }
  }
  if (only === 'flight') console.log('every 15 seconds:', all.filter((_, i) => i % 16 === 0).join(', '))
  const s = [...all].sort((a, b) => a - b)
  console.log(`middle +${s[s.length >> 1]} MB, last +${all.at(-1)}, most +${top.mb} (${top.what}; graphics ${top.graphics}, page ${top.page})`)
  console.log(bad.length ? `ERRORS\n${[...new Set(bad)].join('\n')}` : 'no errors')
} finally { await browser.close() }
