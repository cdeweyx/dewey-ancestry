// A long moment on a phone keeps its Close on the screen the whole way down, with no word or picture under it: node tests/moment-close.mjs [site folder] [chromium|webkit]
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'

const [root = 'build/sample', engine = 'chromium'] = process.argv.slice(2), port = +(process.env.PORT ?? 4352), server = await startServer({ root, port, stay: true })
const b = await pw[engine].launch(), bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
const LONG = Array.from({ length: 9 }, () => 'The family kept the field through every one of those winters, and said so.').join(' ')

for (const [w, h, size] of [[390, 844, 100], [390, 844, 200], [844, 390, 100], [844, 390, 200], [667, 375, 100]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, reducedMotion: 'reduce' }), p = await c.newPage(), at = `${w}x${h}, text at ${size}%`; p.setDefaultTimeout(9000)
  try {
    if (size !== 100) await p.addInitScript((n) => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = `html{font-size:${n}% !important}`; document.head.append(s) }), size)
    // One with a picture and a title that goes all the way across, made long.
    await p.route(/moments\.json/, async (r) => { const res = await r.fetch(), j = await res.json(); for (const m of j.moments) if (m.id === 'm5') { m.text = LONG; m.title = 'Walter arrives in the middle of a very long winter' } await r.fulfill({ response: res, json: j }) })
    await p.goto(`http://localhost:${port}/?views#/timeline`); await p.waitForSelector('.tl-rows li'); await p.evaluate(() => { location.hash = '#/timeline/m5' }); await p.waitForSelector('.tl-sheet .dw-print'); await p.waitForTimeout(900)
    const x = p.locator('.tl-close'), first = await x.boundingBox(), far = await p.locator('.tl-inner').evaluate((e) => e.scrollHeight - e.clientHeight), wrong = []
    const hide = (what) => p.evaluate((s) => { document.querySelector('#hide')?.remove(); const e = document.createElement('style'); e.id = 'hide'; e.textContent = s && `${s}{visibility:hidden !important}`; document.head.append(e) }, what)
    for (let y = 0, n = 0; n < 2; y = Math.min(far, y + 37), n += y === far) {
      await p.locator('.tl-inner').evaluate((e, to) => { e.scrollTop = to }, y); await p.waitForTimeout(60)
      const r = await x.boundingBox(); if (!r || Math.abs(r.x - first.x) > 1 || Math.abs(r.y - first.y) > 1) { wrong.push(`${y} down it has moved`); continue }
      if (!await p.evaluate(([a, d]) => !!document.elementFromPoint(a, d)?.closest('.tl-close'), [r.x + r.width / 2, r.y + r.height / 2])) wrong.push(`${y} down something is over it`)
      // What's drawn where it is, without it, is the same as the bare sheet.
      await hide('.tl-close'); const under = await p.screenshot({ clip: r }); await hide('.tl-close, .tl-inner, .tl-inner *'); const bare = await p.screenshot({ clip: r }); await hide('')
      if (!under.equals(bare)) wrong.push(`${y} down there’s something under it`)
    }
    ok(far > 60 && !wrong.length, `${at}: Close stays where it is all ${far} pixels down, with nothing under it${wrong.length ? `. ${wrong.length} wrong: ${wrong.slice(0, 3).join(', ')}` : ''}`)
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${engine}-${w}-${size}-end.png` })
    await p.touchscreen.tap(first.x + first.width / 2, first.y + first.height / 2); await p.waitForTimeout(700); ok(!await p.locator('.tl-sheet').count(), `${at}: at the end, a press there closes it`)
  } catch (e) { ok(false, `${at}: stopped, ${e.message.split('\n')[0]}`) } finally { await c.close() }
}
await b.close(); await server?.close?.(); console.log(`${engine}: ${bad.length ? `${bad.length} not ok` : 'all ok'}`); process.exit(bad.length ? 1 : 0)
