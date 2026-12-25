// A picture that didn't come says so, and comes later without the page loading again: node tests/tries-again.mjs [chromium|webkit]
// The connection goes off and on, on a phone and on a computer, with a record and a photo. The family is made up.
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'
import { lend } from './lend.mjs'

const engine = process.argv.find((x) => /^(chromium|webkit)$/.test(x)) ?? 'chromium', port = +(process.env.PORT ?? 4351)
const server = await startServer({ root: process.env.ROOT ?? 'build/sample', port, stay: true }), on = `http://localhost:${port}/?views#/artifacts`
const b = await (process.env.DEWEY_BROWSER ? pw[engine].connect(process.env.DEWEY_BROWSER) : pw[engine].launch()), bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }

/** What's drawn in the open picture: its words, its button, and anything that belongs to a picture. */
const look = (p) => p.evaluate(() => {
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility === 'visible' }, all = (q) => [...document.querySelectorAll(`.ar-open .ar-shown ${q}`)].filter(seen), button = all('button')[0]
  return { says: all('[role=alert]').map((e) => e.firstChild.textContent).join(), button: button ? `${button.textContent} ${button.getBoundingClientRect().height >= 44}` : '', bands: all('.ar-band').length, strips: all('.ar-rail').length, broken: all('img').filter((e) => e.complete && !e.naturalWidth).length, drawn: all('img').filter((e) => e.naturalWidth).length, inside: !!document.activeElement?.closest('.ar-open') }
})
const until = (p, f, ms = 9000) => p.waitForFunction(f, null, { timeout: ms }).then(() => true, () => false)
const come = (p) => until(p, () => { const e = [...document.querySelectorAll('.ar-open .ar-shown img')].filter((x) => getComputedStyle(x).visibility === 'visible'); return !document.querySelector('.ar-open .ar-shown [role=alert]') && e.length > 0 && e.every((x) => x.naturalWidth > 0) })

try {
  for (const [width, height, touch] of [[390, 844, true], [1280, 800, false]]) {
    const c = await b.newContext({ viewport: { width, height }, hasTouch: touch, deviceScaleFactor: 1 }), p = await c.newPage(), at = touch ? 'on a phone' : 'on a computer', said = []; let off = true
    p.setDefaultTimeout(9000); p.on('pageerror', (e) => said.push(e.message)); await lend(p); await p.route(/\/(img|parts\/lent)\/.*\.(webp|svg|jpg|png)/, (r) => (off ? r.abort() : r.fallback()))
    // Every lent record has a band, so there's one that could be left behind.
    await p.route(/\/parts\/lent\/index\.json/, (r) => r.fulfill({ json: { pages: {}, starts: {}, leads: {}, rows: Object.fromEntries(Array.from({ length: 40 }, (_, n) => [`lent-${n}`, [0, 0.4, 1, 0.2, 0]])), lines: {}, places: {}, first: {}, together: [] } }))
    for (const end of ['records', 'photos']) {
      off = true; await p.goto(`${on}/${end}`); await p.reload(); await p.waitForSelector('.ar-hung button'); await p.evaluate(() => { window.same = true })
      const id = await p.evaluate(() => { const all = [...document.querySelectorAll('.ar-hung button')], wide = (e) => { const r = e.querySelector('.dw-print').getBoundingClientRect(); return r.width / r.height }; return (all.find((e) => /^lent-/.test(e.dataset.id) && wide(e) > 2) ?? all.find((e) => /^lent-/.test(e.dataset.id)) ?? all[0]).dataset.id })
      const open = async () => { await p.evaluate((id) => document.querySelector(`.ar-wall [data-id="${id}"]`).click(), id); await p.waitForSelector('.ar-open h2'); await p.waitForTimeout(1200) }, what = `${end === 'records' ? 'a record' : 'a photo'} ${at}`
      await open(); const a = await look(p); ok(a.says === 'The picture didn’t open.' && a.button === 'Try Again true' && !a.bands && !a.strips && !a.broken, `${what} that didn't come says so, with nothing of a picture around it ${JSON.stringify(a)}`)
      const press = () => p.locator('.ar-open .ar-shown [role=alert] button').click({ timeout: 2000 }).catch(() => {})
      await press(); await p.waitForTimeout(500); const again = await look(p); ok(again.says === a.says && a.says && again.button === a.button, `still off, Try Again leaves it saying so ${JSON.stringify(again)}`)
      off = false; await press(); const came = await come(p), z = await look(p); ok(came && !z.says && z.drawn > 0 && (z.bands > 0 || end === 'photos') && z.inside && await p.evaluate(() => window.same === true), `with a connection, Try Again brings it without loading the page ${JSON.stringify(z)}`)
      // Off again from the start, and then only the connection comes back.
      off = true; await p.reload(); await p.waitForSelector('.ar-open h2'); await p.evaluate(() => { window.same = true }); await p.waitForTimeout(1200); const lost = await p.locator('.ar-wall .ar-no-shot').count()
      await c.setOffline(true); await p.waitForTimeout(200); off = false; await c.setOffline(false)
      ok(await come(p) && await p.evaluate(() => window.same === true), `${what} comes by itself when the connection is back`)
      ok(lost > 0 && await until(p, () => !document.querySelector('.ar-wall .ar-no-shot') && [...document.querySelectorAll('.ar-hung img')].some((e) => e.naturalWidth > 0)), `and so do the ${lost} on the wall behind it`)
    }
    ok(!said.length, `no errors ${at} ${said.join(' | ')}`); await c.close()
  }
} catch (e) { ok(false, `stopped: ${e.message.split('\n')[0]}`) } finally { await b.close(); await server?.close?.() }
console.log(`${engine}: ${bad.length} not`); process.exit(bad.length ? 1 : 0)
