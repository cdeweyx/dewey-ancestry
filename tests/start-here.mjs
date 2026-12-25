// Start Here, whenever it's pressed: node tests/start-here.mjs [site folder] [chromium|webkit]
// It sends a click with no touch, mouse or key before it, as screen readers and voice control can: before the map is ready, in the very
// frame it becomes ready, just after, and a second later. Each time the opening has to set off soon, with the map it has.
// In that one frame the page used to look for land before the map drew, every time, and start the map over after six seconds. The
// sample's plain map never did that, so run this on a site with the real map after touching how the opening waits for it.
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'

const [root = 'build/sample', engine = 'chromium'] = process.argv.slice(2), port = +(process.env.PORT ?? 4333), server = await startServer({ root, port, stay: true })
const b = await pw[engine].launch(engine === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {})
const bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
const own = !!(await (await fetch(`http://localhost:${port}/data/site.json`)).json()).parts?.flight // the sample's plain map comes with the page, so nobody can be earlier than it
const SOON = 2500, CASES = [['before the map is ready', null], ['in the frame it becomes ready', 0], ['just after', 60], ['a second later', 1000]]

try {
  for (const [when, after] of CASES) for (const [w, h] of [[390, 844], [1280, 720]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 900 }), p = await c.newPage(), said = []
    p.on('pageerror', (e) => said.push(e.message)); p.on('console', (m) => /error|warning/.test(m.type()) && /flight|error/i.test(m.text()) && said.push(m.text().slice(0, 120)))
    // Held back, the family file is there and the map isn't, so there's time to press first.
    if (after === null) await p.route(/parts\/flight[^/]*\/[^/]*\.js$/, async (r) => { await new Promise((go) => setTimeout(go, 1200)); await r.continue() })
    await p.addInitScript((after) => {
      const T = (window.__start = {}), look = (t) => {
        const o = document.querySelector('.opening:not(.first)'), go = o?.querySelector('.op-start'), state = document.querySelector('.sky')?.dataset.state
        if (go) T.shown ??= t; if (state === 'ok') T.ready ??= t; else if (T.ready) T.again = true
        if (go && !T.click && (after === null ? t - T.shown > 100 : T.ready && t - T.ready >= after)) { T.click = t; T.early = !T.ready; go.click() }
        if (o?.classList.contains('leaving')) T.off ??= t
        requestAnimationFrame(look)
      }
      requestAnimationFrame(look)
    }, after)
    await p.goto(`http://localhost:${port}/`, { waitUntil: 'commit' })
    const gone = await p.waitForFunction(() => window.__start?.off && !document.querySelector('.opening'), null, { timeout: 12000 }).then(() => true, () => false)
    const t = await p.evaluate(() => window.__start), took = Math.round(t.off - Math.max(t.click, t.ready)), right = after !== null || t.early || !own
    ok(gone && right && took < SOON && !t.again && !said.length, `${w}x${h}, a bare click ${when}: ${gone ? `it sets off ${took} ms later` : 'it never sets off'}${right ? '' : ', but the map was ready first'}${t.again ? ', after the map started over' : ''} ${said.slice(0, 2).join(' / ')}`)
    await c.close()
  }
} catch (e) { ok(false, `stopped: ${e.message.split('\n')[0]}`) } finally { await b.close(); await server?.close?.() }
console.log(`${engine}: ${bad.length ? `${bad.length} not ok` : 'all ok'}`); process.exit(bad.length ? 1 : 0)
