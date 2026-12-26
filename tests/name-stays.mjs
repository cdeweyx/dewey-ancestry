// Find the Name stays open at every landing that has it, until somebody closes it: node tests/name-stays.mjs <url> [chromium|webkit] [WxH[xt]] [times]
// 1280x800 and 390x664xt are where it used to close by itself. It needs a build with the landings. It prints a town's number, never whose it is.
import * as pw from 'playwright'
const [url, engine = 'chromium', size = '390x844xt', times = 2] = process.argv.slice(2), [w, h, t] = size.split('x'), bad = []; let none = 0; const ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
const b = await pw[engine].launch(engine === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {})
try {
  const p = await (await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: t ? 2 : 1, hasTouch: !!t, isMobile: !!t && engine === 'chromium' })).newPage(); p.setDefaultTimeout(20000); p.on('pageerror', (e) => ok(false, e.message.slice(0, 120)))
  const { landings } = await (await fetch(new URL('data/site.json', url))).json()
  await p.goto(url); await p.waitForSelector('.sky.drawn[data-state=ok]', { state: 'attached', timeout: 60000 }); await p.waitForTimeout(1500)
  const press = async (q) => { const l = p.locator('.ground').getByRole('button', { name: q }); await l.waitFor(); if (t) await l.tap(); else await l.click() }
  for (const [i, id] of Object.keys(landings).entries()) {
    const at = `town ${i + 1}, ${size}`
    try {
      await p.evaluate((x) => { location.hash = `#/home/${x}` }, id); await p.waitForSelector('.ground.on', { timeout: 40000 }); await p.waitForTimeout(1500)
      if (!await p.locator('.ground').getByRole('button', { name: 'See the Record' }).count()) { none++; continue }
      await press('See the Record'); await p.waitForSelector('.ground.is-page'); await p.waitForTimeout(1300)
      const gone = []
      for (let n = 0; n < +times; n++) {
        // Every frame from the press on, for three seconds after it's open.
        await p.evaluate(() => { const l = window.__seen = []; const t0 = performance.now(), look = () => { const now = document.querySelector('.ground')?.className.match(/is-(\w+)/)?.[1]; if (l.at(-1)?.[0] !== now) l.push([now, Math.round(performance.now() - t0)]); if (window.__seen === l) requestAnimationFrame(look) }; look() })
        await press('Find the Name'); await p.waitForFunction(() => window.__seen.some((x) => x[0] === 'ink')); await p.waitForTimeout(3000)
        const seen = await p.evaluate(() => { const l = window.__seen; window.__seen = null; return l }), from = seen.findIndex((x) => x[0] === 'ink')
        if (seen.length > from + 1) gone.push(seen[from + 1][1] - seen[from][1]); else { await p.locator('.ground .back-btn').click(); await p.waitForSelector('.ground.is-page'); await p.waitForTimeout(1200) }
      }
      ok(!gone.length, `${at}: Find the Name stays open, ${times} times${gone.length ? `. ${gone.length} closed by themselves, after ${gone.join(' and ')} ms` : ''}`)
    } catch (e) { ok(false, `${at}: ${e.message.split('\n')[0]}`) }
  }
} finally { await b.close() }
if (none) console.log(`  --   ${none} landings have no record to open`)
console.log(`${engine} ${size}: ${bad.length ? `${bad.length} not ok` : 'all ok'}`); process.exit(bad.length ? 1 : 0)
