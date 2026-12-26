// How long somebody's page takes to open: from the press to the first frame its name can be read, to when it has stopped, and the slowest frame on the way.
// node tests/panel-time.mjs <url> [chromium|webkit] [WxH[xt]] [times]. It prints times only, never a name or an id.
import * as pw from 'playwright'
const [url, engine = 'chromium', size = '390x844xt', times = 6] = process.argv.slice(2), [w, h, t] = size.split('x')
const b = await pw[engine].launch(engine === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {})
const watch = () => {
  const log = window.__log = { press: 0, frames: [] }
  addEventListener('pointerdown', (e) => { log.press ||= e.timeStamp }, { capture: true, once: true })
  const look = (n) => {
    if (window.__log !== log) return
    const e = document.querySelector('.sheet:not(.leaving) h2'), r = e?.getBoundingClientRect(); let o = e ? 1 : 0; for (let x = e; x; x = x.parentElement) o *= +getComputedStyle(x).opacity
    log.frames.push([n, r ? r.top : null, r ? r.left : null, o, !!r && r.top >= 0 && r.bottom <= innerHeight]); requestAnimationFrame(look)
  }
  requestAnimationFrame(look)
}
const middle = (l) => [...l].sort((a, c) => a - c)[l.length >> 1]
try {
  const p = await (await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: t ? 3 : 1, hasTouch: !!t, isMobile: !!t && engine === 'chromium' })).newPage(); p.setDefaultTimeout(20000)
  await p.goto(url); await p.waitForSelector('.sky.drawn[data-state=ok]', { state: 'attached', timeout: 60000 }); await p.waitForTimeout(7000)
  const from = {
    'a face on the map': async (n) => { const s = await p.evaluate((k) => { const l = window.__flight.people.filter((q) => q.al > .5 && (q.sr || 0) > 12 && q.id !== 'you' && q.sx > 0 && q.sx < innerWidth && q.sy > 0 && q.sy < innerHeight); const q = l[k % l.length]; return [q.sx, q.sy] }, n); return () => (t ? p.touchscreen.tap(...s) : p.mouse.click(...s)) },
    'a name in Everyone': async (n) => { const l = p.locator('.every li button').nth(n * 3); await l.scrollIntoViewIfNeeded(); const r = await l.boundingBox(), s = [r.x + r.width / 2, r.y + r.height / 2]; return () => (t ? p.touchscreen.tap(...s) : p.mouse.click(...s)) },
  }
  for (const [what, place] of Object.entries(from)) {
    if (what.includes('Everyone')) { await p.evaluate(() => { location.hash = '#/everyone' }); await p.waitForSelector('.every li button'); await p.waitForTimeout(1500) }
    const all = []
    for (let n = 0; n < +times; n++) {
      const press = await place(n); await p.evaluate(watch); await p.waitForTimeout(250); await press(); await p.waitForSelector('.sheet:not(.leaving) h2'); await p.waitForTimeout(1500)
      const { press: at, frames } = await p.evaluate(() => { const l = window.__log; window.__log = null; return l }), end = frames.at(-1), after = frames.filter((f) => f[0] >= at)
      const read = after.find((f) => f[4] && f[3] >= .9), rest = after.find((f, i) => after.slice(i).every((g) => g[1] !== null && Math.abs(g[1] - end[1]) < 1.5 && Math.abs(g[2] - end[2]) < 1.5 && g[3] > .98)), upTo = frames.findIndex((f) => f === rest), gaps = frames.slice(1, upTo + 1).map((f, i) => [f[0] - frames[i][0], f[0]]).filter((g) => g[1] >= at).map((g) => g[0])
      all.push([read[0] - at, rest[0] - at, Math.max(...gaps)])
      await p.locator('.sheet:not(.leaving) .sheet-x').click(); await p.waitForTimeout(what.includes('map') ? 3500 : 900)
    }
    const [read, rest, slow] = [0, 1, 2].map((k) => all.map((x) => x[k]))
    console.log(`${engine} ${size}, from ${what}, ${all.length} times: readable after ${Math.round(middle(read))} ms (most ${Math.round(Math.max(...read))}), still after ${Math.round(middle(rest))} ms (most ${Math.round(Math.max(...rest))}), slowest frame ${Math.round(middle(slow))} ms (worst ${Math.round(Math.max(...slow))})`)
  }
} finally { await b.close() }
