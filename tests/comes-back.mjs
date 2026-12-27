// A view that's left part way down is where it was when somebody comes back: node tests/comes-back.mjs [site folder] [chromium|webkit]
// Every view that scrolls, at both sizes, by Back and by its button in the bar. Some fill in after they open, and somebody who scrolls meanwhile is left alone.
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'

const [root = 'build/sample', engine = 'chromium'] = process.argv.slice(2), port = +(process.env.PORT ?? 4358), server = await startServer({ root, port, stay: true }), url = `http://localhost:${port}/?views`
const b = await pw[engine].launch(), bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
const VIEWS = [['tree', 'Tree'], ['artifacts', 'Artifacts'], ['artifacts/records', 'Artifacts'], ['places', 'Places'], ['timeline', 'Timeline'], ['summary', 'Story']]
const sizes = [[1280, 800], [390, 664, true]], jobs = sizes.flatMap((size) => VIEWS.map((v) => [size, v]))

const one = async ([w, h, touch], [path, label]) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, reducedMotion: 'reduce' }), p = await c.newPage(), at = `${w}x${h}`
  p.on('pageerror', (e) => /ResizeObserver loop/.test(e.message) || ok(false, `${path}: ${e.message}`)); await p.route('**/visit', (r) => r.fulfill({ status: 204 }))
  const y = () => p.evaluate(() => Math.round(document.querySelector('.view-in')?.scrollTop ?? -1)), hash = () => p.evaluate(() => location.hash)
  // Still for a third of a second is there. A page that never gets as far down as it was just runs out of time.
  const there = async (want) => { const t = Date.now(); let n = 0; while (Date.now() - t < 6000) { n = Math.abs(await y() - want) <= 3 ? n + 1 : 0; if (n > 3) return true; await p.waitForTimeout(80) } return false }
  // On a phone Places is behind the map's button and the Timeline behind the Story's, which lead to whichever of the two was seen last.
  const button = (what) => p.locator('nav button, nav a').filter({ hasText: what }).filter({ visible: true }).first()
  const press = async (what, view) => { if (!await button(what).count()) { await button(what === 'Places' ? /^Map$/ : /^Story$/).click(); await button(what).waitFor() } if (!(await hash()).startsWith(`#/${view}`)) await button(what).click() }
  const down = async () => { await p.goto('about:blank'); await p.goto(`${url}#/${path}`); await p.waitForSelector('.view-in h1', { state: 'attached' }); await p.waitForTimeout(1200)
    const far = await p.evaluate(() => { const v = document.querySelector('.view-in'); return Math.min(1500, Math.round((v.scrollHeight - v.clientHeight) * .6)) }); if (far < 40) return 0
    await p.evaluate(async (far) => { const v = document.querySelector('.view-in'); for (let i = 1; i <= 10; i++) { v.scrollTop = far * i / 10; await new Promise((d) => requestAnimationFrame(d)) } }, far); await p.waitForTimeout(500); return y() }
  const far = await down(); if (!far) { console.log(`  --  ${path} fits the screen, ${at}`); return c.close() }
  const was = await hash(), away = async () => { await button(await button(/^(Overview|Family)$/).count() ? /^(Overview|Family)$/ : /^Map$/).click(); await p.waitForFunction(() => !document.querySelector('.view-in')); await p.waitForTimeout(400) }
  await away(); await p.goBack(); ok(await there(far) && await hash() === was, `${path}: Back is where it was, ${far} down, and it's ${await y()}, ${at}`)
  if (path !== 'artifacts/records') { await down(); await away(); await press(label, path); ok(await there(far), `${path}: pressing ${label} is where it was, ${far} down, and it's ${await y()}, ${at}`) }
  if (/artifacts|places/.test(path)) {
    await down(); await button('Story').click(); await p.waitForTimeout(700); await p.goBack(); ok(await there(far), `${path}: from another view, Back is where it was, ${at}`)
    // Whoever's hands are on the page has it.
    await down(); await away(); await p.evaluate(async () => { history.back(); for (let n = 0; n < 60; n++) { await new Promise((d) => requestAnimationFrame(d)); dispatchEvent(new WheelEvent('wheel')); const v = document.querySelector('.view-in'); if (v && v.scrollHeight > v.clientHeight + 30) { v.scrollTop = 30; return } } }); const mine = await y(); await p.waitForTimeout(900); ok(mine < far - 3 && await y() === mine, `${path}: somebody who scrolls as it opens is left where they are, ${at}`)
  }
  await c.close()
}
await Promise.all(Array.from({ length: 4 }, async () => { for (let j; (j = jobs.shift());) await one(...j).catch((e) => ok(false, `${j[1][0]} ${j[0][0]}: ${e.message.split('\n')[0]}`)) }))
await b.close(); await server?.close?.()
console.log(`${engine}: ${bad.length ? `${bad.length} not ok` : 'all ok'}`); process.exit(bad.length ? 1 : 0)
