// On a phone, a page's words are gone at once when another's come on the same sheet, down to a town or on to the next person: node tests/go-down.mjs [site folder or url] [chromium|webkit]
// Fading them painted the whole long page again in the frame after the press. On a computer they still fade.
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'
import { madeUpTown, somebody } from './town.mjs'

const [from = 'build/sample', engine = 'chromium'] = process.argv.slice(2), port = +(process.env.PORT ?? 4359)
let server = null, url = from; if (!/^https?:/.test(from)) { server = await startServer({ root: from, port, stay: true }); url = `http://localhost:${port}/` }
const b = await pw[engine].launch(engine === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {}), bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
const site = await (await fetch(`${url}data/site.json`)).json(), real = !!(site.parts.flight && site.parts.landing), who = real ? Object.keys(site.landings)[0] : somebody(site), next = site.people.find((x) => x.id !== 'you' && x.id !== who && x.name.known).id
/** Every frame for 1.5 seconds after `go`: whether the old words are still there and can be seen, and how far in the new ones are. */
const frames = (p, go) => p.evaluate(({ go }) => new Promise((done) => {
  const out = []; let t0 = 0; const look = (t) => {
    t0 ||= t; const was = document.querySelector('.sheet-was'), now = [...document.querySelectorAll('.sheet:not(.leaving) > .sheet-scroll')].at(-1)
    out.push({ t: Math.round(t - t0), there: !!was, seen: was?.getClientRects().length ? +getComputedStyle(was).opacity : 0, ground: !!document.querySelector('.ground-sheet'), now: now ? +getComputedStyle(now).opacity : 0 })
    if (t - t0 < 1500) requestAnimationFrame(look); else done(out)
  }
  if (go.hash) location.hash = go.hash; else [...document.querySelectorAll('.sheet button')].find((x) => /^Go Down to/.test(x.textContent.trim() || x.getAttribute('aria-label')))?.click()
  requestAnimationFrame(look)
}), { go })
const words = (p) => p.evaluate(() => { const s = [...document.querySelectorAll('.sheet:not(.leaving) > .sheet-scroll')].at(-1); return s ? { text: s.innerText.trim().length, was: document.querySelectorAll('.sheet-was').length, opacity: +getComputedStyle(s).opacity } : null })

try {
  for (const [w, h, touch] of [[390, 844, true], [1440, 900, false]]) {
    const at = `${w}x${h}`, p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch })).newPage(); p.setDefaultTimeout(30000); p.on('pageerror', (e) => ok(false, `${at}: an error: ${e.message.slice(0, 160)}`))
    try {
      if (!real) await madeUpTown(p, who)
      await p.goto(`${url}?views#/person/${next}`); await p.waitForSelector('.sheet h2'); await p.waitForTimeout(1500)
      const over = await frames(p, { hash: `#/person/${who}` }), n = over.filter((x) => x.seen > 0).length
      ok(over.some((x) => x.there) && (n > 0) === !touch && !over.at(-1).there && over.at(-1).now === 1, `${at}: from one person to the next, the old words ${touch ? 'are never seen' : 'fade'} and are taken away (seen in ${n} frames)`)
      await p.getByRole('button', { name: /^Go Down to/ }).waitFor()
      const f = await frames(p, {}), town = f.filter((x) => x.ground), seen = town.filter((x) => x.seen > 0), start = town[0]?.t ?? 0, went = town.find((x, i) => !x.there && town.slice(i).every((y) => !y.there))
      ok(town.length > 5, `${at}: the town's panel came`)
      if (touch) ok(town.some((x) => x.there) && !seen.length, `${at}: going down, the old words are never seen (${seen.length} frames)`); else ok(seen.length > 0, `${at}: going down, the old words still fade (${seen.length} frames)`)
      ok(went && went.t - start < 600, `${at}: and they're taken away (${went ? went.t - start : 'never'} ms)`)
      const half = town.find((x) => x.now >= .5); ok(half && half.t - start < 400 && f.at(-1).now === 1, `${at}: the town's words are half in after ${half ? half.t - start : 'never'} ms, and all in by the end`)
      await p.waitForSelector('.ground.on .back-btn'); await p.waitForTimeout(800); const down = await words(p); ok(down?.text > 0 && !down.was && down.opacity === 1, `${at}: down there the panel has its words, and nothing is left over`)
      await p.locator('.ground .back-btn').click(); await p.waitForSelector('.ground', { state: 'detached', timeout: 15000 }); await p.waitForTimeout(1000); const back = await words(p); ok(back?.text > 0 && !back.was && back.opacity === 1, `${at}: Back brings the person's own words, and nothing is left over`)
    } catch (e) { ok(false, `${at}: stopped, ${e.message.split('\n')[0]}`) }
    await p.context().close()
  }
} finally { await b.close(); server?.close?.() }
console.log(bad.length ? `${bad.length} wrong` : 'The old words go the right way at both sizes.'); process.exit(bad.length ? 1 : 0)
