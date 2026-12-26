// On the ground, every way back goes back one step, at every width an iPad can be: node tests/back-steps.mjs <url> [chromium|webkit] [widths]
// From the record's page into the name and out again with Back, with Escape, with the browser's own Back and with Farther. It used to stay on the name from 761 to 960 wide.
// It also looks at whether Closer and Farther cover the words there. It needs a build with the landings. It prints a town's number, never whose it is.
import * as pw from 'playwright'
const [url, engine = 'chromium', widths = '744,768,820,834,900,960,1024'] = process.argv.slice(2), bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
const HIGH = { 744: 1133, 768: 1024, 820: 1180, 834: 1194, 1024: 1366 }, b = await pw[engine].launch(engine === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {}); const none = new Set(); let walked = 0
try {
  const { landings } = await (await fetch(new URL('data/site.json', url))).json()
  for (const w of widths.split(',').map(Number)) {
    const h = HIGH[w] ?? 1200, c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, deviceScaleFactor: 1 }), p = await c.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', (e) => ok(false, `${w}: ${e.message.slice(0, 120)}`))
    const step = () => p.evaluate(() => document.querySelector('.ground:not(.gone)')?.className.match(/is-(\w+)/)?.[1] ?? 'the map'), press = async (q) => { const l = p.locator('.ground').getByRole('button', { name: q }); await l.waitFor(); await l.click() }
    /** Waits for a step, then makes sure it's still that one a second later. */
    const comes = async (to) => { await p.waitForFunction((to) => document.querySelector('.ground')?.classList.contains(`is-${to}`), to, { timeout: 6000 }).catch(() => {}); await p.waitForTimeout(1000); return await step() === to }
    await p.goto(url); await p.waitForSelector('.sky.drawn[data-state=ok]', { state: 'attached', timeout: 60000 }); await p.waitForTimeout(1000)
    for (const [i, id] of Object.keys(landings).entries()) {
      if (none.has(id)) continue
      const at = `${w}x${h}, town ${i + 1}`
      try {
        await p.evaluate((x) => { location.hash = `#/home/${x}` }, id); await p.waitForSelector('.ground.on', { timeout: 40000 }); await p.waitForTimeout(1200)
        if (!await p.locator('.ground').getByRole('button', { name: 'See the Record' }).count()) { none.add(id); continue }
        walked++
        for (const [how, back] of [['Back', () => press('Back')], ['Escape', () => p.keyboard.press('Escape')], ['the browser’s Back', () => p.goBack()]]) {
          await press('See the Record'); if (!await comes('page')) { ok(false, `${at}: the record didn’t open`); break }
          await press('Find the Name'); if (!await comes('ink')) { ok(false, `${at}: the name didn’t open`); break }
          await p.waitForTimeout(1200)
          if (how === 'Back') for (const text of [null, '1', '2']) {
            const on = await p.evaluate((text) => { const was = document.documentElement.dataset.text; if (text) document.documentElement.dataset.text = text; const [a, ...l] = ['.reads', '.zoom', '.back-btn', 'nav.views'].map((q) => document.querySelector(q)?.getBoundingClientRect()), out = l.map((r, i) => r?.width && a.left < r.right && r.left < a.right && a.top < r.bottom && r.top < a.bottom && ['Closer and Farther', 'Back', 'the bar'][i]).filter(Boolean).join(' and '); if (was == null) delete document.documentElement.dataset.text; else document.documentElement.dataset.text = was; return out }, text)
            ok(!on, `${at}: nothing is on the name’s words${text ? `, text size ${+text + 1}` : ''}${on ? ` (${on})` : ''}`)
          }
          await back(); const one = await comes('page'), now = await step(); await back(); const two = one && await comes('land'); ok(one && two, `${at}: ${how} goes from the name to the page, then the land${one ? two ? '' : ` (then ${await step()})` : ` (${now})`}`)
          if (!two) { await p.goto('about:blank'); await p.goto(`${url}#/home/${id}`); await p.waitForSelector('.ground.on', { timeout: 60000 }); await p.waitForTimeout(1200) }
        }
        await press('See the Record'); await comes('page'); await press('Find the Name'); await comes('ink'); await p.waitForTimeout(1200)
        const seen = ['ink']; for (let n = 0; n < 14 && seen.at(-1) !== 'land'; n++) { await press('Farther'); await p.waitForTimeout(700); const s = await step(); if (s !== seen.at(-1)) seen.push(s) }
        ok(seen.join() === 'ink,page,land', `${at}: Farther goes the same way (${seen.join(', ')})`)
      } catch (e) { ok(false, `${at}: ${e.message.split('\n')[0]}`) }
    }
    await c.close()
  }
} finally { await b.close() }
if (!walked) ok(false, 'no town has a record to open, so nothing was checked'); else if (none.size) console.log(`  --   ${none.size} landings have no record to open`)
console.log(`${engine}: ${bad.length ? `${bad.length} not ok` : 'all ok'}`); process.exit(bad.length ? 1 : 0)
