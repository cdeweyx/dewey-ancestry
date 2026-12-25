// The opening and the map's years in large text: node tests/big-text.mjs [chromium|webkit] [site folder]
// The name and Start Here are always on the first screen, clear of the row and the faces, and no year runs through the words. On a computer
// the bar of years is as wide as its years, and at the usual size it's 62 wide.
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'

const [engine = 'chromium', root = 'build/sample'] = process.argv.slice(2), port = +(process.env.PORT ?? 4335), server = await startServer({ root, port, stay: true })
const b = await pw[engine].launch(engine === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {})
const bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
const PHONES = [[844, 390], [932, 430], [740, 360], [667, 375], [568, 320], [430, 932], [390, 844], [360, 640]], CASES = [...PHONES.flatMap((s) => [[...s, 100], [...s, 130], [...s, 150], [...s, 200]]), [1280, 720, 200], [1440, 900, 200]]

try {
  for (const [w, h, size] of CASES) {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1000, isMobile: w < 1000 }), p = await c.newPage()
    await p.addInitScript((size) => { const set = () => (document.documentElement ? (document.documentElement.style.fontSize = `${1.0625 * size}%`) : requestAnimationFrame(set)); set() }, size)
    await p.goto(`http://localhost:${port}/`); await p.waitForSelector('.opening:not(.first) .op-start'); await p.waitForTimeout(400)
    const wrong = await p.evaluate(() => {
      const box = (e) => { const r = e?.getBoundingClientRect(); return r && r.height > 2 && getComputedStyle(e).visibility !== 'hidden' ? r : null }, all = (q) => [...document.querySelectorAll(q)].map(box).filter(Boolean)
      const on = (a, c) => Math.min(a.right, c.right) - Math.max(a.left, c.left) > 4 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 4, out = [] // a rounded edge can touch
      const words = { 'the name': box(document.querySelector('.op-title .dw-case')), 'Start Here': box(document.querySelector('.op-start')), 'the line': box(document.querySelector('.op-title .dw-story')) }
      for (const [what, r] of Object.entries(words)) {
        if (!r) { if (what !== 'the line') out.push(`${what} isn’t there`); continue }
        if (r.top < 0 || r.left < 0 || r.bottom > innerHeight || r.right > innerWidth) out.push(`${what} is off the screen`)
        for (const [q, thing] of [['.op-years span', 'a year'], ['.op-seat i', 'a face'], ['.row, nav.views', 'the row']]) if (all(q).some((x) => on(x, r))) out.push(`${thing} is on ${what}`)
      }
      return out
    })
    ok(!wrong.length, `${w}x${h}, text at ${size}%: ${wrong.join(', ') || 'the name and Start Here are clear'}`); await c.close()
  }
  for (const [w, h] of [[1280, 720], [1440, 900]]) for (const size of [100, 150, 200]) {
    const c = await b.newContext({ viewport: { width: w, height: h } }), p = await c.newPage()
    await p.addInitScript((size) => { const set = () => (document.documentElement ? (document.documentElement.style.fontSize = `${1.0625 * size}%`) : requestAnimationFrame(set)); set() }, size)
    await p.goto(`http://localhost:${port}/`); await p.waitForSelector('.opening:not(.first) .op-start'); await p.click('.op-start'); await p.waitForSelector('.opening', { state: 'detached' }); await p.waitForSelector('.years-bar .tick')
    const look = () => p.evaluate(() => { const bar = document.querySelector('.years-bar').getBoundingClientRect(), bead = document.querySelector('.years-bar .bead').getBoundingClientRect(), of = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect() }
      const air = (e, box) => { const r = of(e); return Math.min(r.left - box.left, box.right - r.right) }
      return { bar: bar.width, bead: bead.width, air: Math.min(...[...document.querySelectorAll('.years-bar .tick')].map((e) => air(e, bar))), on: air(document.querySelector('.years-bar .bead'), bead), off: bar.right > innerWidth } })
    const today = await look(); await p.focus('.years-track'); await p.keyboard.press('PageUp'); await p.keyboard.press('PageUp'); await p.waitForTimeout(500); const then = await look()
    const fits = [today, then].every((x) => x.air >= 5 && x.on >= 3 && !x.off), same = size > 100 || (today.bar === 62 && today.bead === 54)
    ok(fits && same, `${w}x${h}, text at ${size}%: the bar of years is ${today.bar.toFixed(0)} wide, with ${Math.min(today.air, then.air).toFixed(0)} beside the widest year and ${Math.min(today.on, then.on).toFixed(0)} inside the lens`); await c.close()
  }
} catch (e) { ok(false, `stopped: ${e.message.split('\n')[0]}`) } finally { await b.close(); await server?.close?.() }
console.log(`${engine}: ${bad.length ? `${bad.length} not ok` : 'all ok'}`); process.exit(bad.length ? 1 : 0)
