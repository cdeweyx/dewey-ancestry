// On a computer, every place on the whole map is inside the window or says its name at its edge, and a map that didn't load says so: node tests/places-edge.mjs [chromium|webkit] [url]
// With no url it needs a build on this Mac, and one of the made-up family is lent three homes out west. With one, it looks at that site as it is.
import { pathToFileURL } from 'node:url'
import { lendLand } from './lend.mjs'

const FAR = [['Fresno, California', 36.75, -119.77], ['Yakima, Washington', 46.6, -120.51], ['Tucson, Arizona', 32.22, -110.97]]
/** Places with one person in each, so they wait for their century. The last two are close together. */
const FEW = [['Nashville, Tennessee', 36.16, -86.78], ['Trenton, New Jersey', 40.22, -74.77], ['Dover, Delaware', 39.16, -75.52]]
/** One of the made-up family gets three more homes past the window's edge, and three small ones inside it. */
const lendFar = (p) => p.route(/\/data\/(site|first-)[^/]*\.json/, async (r) => {
  const res = await r.fetch(), j = await res.json(), who = j.people.find((x) => x.id === 'p2')
  who.places.push(...[...FAR, ...FEW].map(([name, lat, lon], i) => ({ kind: 'home', year: 1940 + i, until: null, about: false, name, lat, lon, close: 'town' })))
  await r.fulfill({ response: res, json: j })
})
/** The map draws no land as far south as Greece, so the made-up family's homes there are lent spots by the North Sea. */
const lendGreece = (p) => p.route(/\/view_places[^/]*\/atlas\.json/, async (r) => {
  const res = await r.fetch(), j = await res.json(); for (const [i, x] of j.areas.filter((q) => q.country === 'Greece').entries()) x.spot = { x: 1010 + i * 50, y: 380 + i * 50, side: 'r' }
  await r.fulfill({ response: res, json: j })
})
const look = () => {
  const W = innerWidth, H = innerHeight, box = (e) => e.getBoundingClientRect(), out = [], edge = [], hidden = []
  for (const m of document.querySelectorAll('.pl-marks:not(.is-leaving) .pl-mark')) {
    const id = m.dataset.mark, r = box(m.querySelector('.pl-round, i')), n = box(m.querySelector('.pl-name')), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2
    if (x < 0 || x > W || y < 0 || y > H) { out.push(`${id} at ${Math.round(x)}, ${Math.round(y)}`); continue }
    if (m.matches('.is-lead') && ['none', 'under'].includes(m.dataset.side)) hidden.push(id)
    if (!m.matches('.is-far')) continue
    const b = box(m), over = [[x, y], [(n.left + n.right) / 2, (n.top + n.bottom) / 2]].map(([a, c]) => document.elementFromPoint(a, c)).find((e) => !m.contains(e)), hit = over === undefined
    edge.push(id); if (!hit || b.width < 43.5 || b.height < 43.5 || n.left < 0 || n.right > W || getComputedStyle(m.querySelector('.pl-name')).opacity !== '1') out.push(`${id} can't be pressed at the edge, ${b.width} by ${b.height}${hit ? '' : `, under ${over?.className || over?.tagName} ${over?.closest('[data-mark]')?.dataset.mark ?? ''}`}`)
    m.focus(); if (document.activeElement !== m) out.push(`${id} can't take the focus`)
  }
  return { out, edge, hidden, all: document.querySelectorAll('.pl-marks:not(.is-leaving) .pl-mark').length }
}
export async function check(b, url, { ok, lent, shot = async () => {}, sizes = [[1280, 800], [1440, 900], [1920, 1080], [1920, 950]] }) {
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }), p = await c.newPage(); if (lent) { await lendLand(p); await lendFar(p); await lendGreece(p) }
  await p.goto(`${url}?views#/places`); await p.waitForSelector('.pl-map .pl-mark', { timeout: 12000 })
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height }); await p.waitForTimeout(600); const r = await p.evaluate(look)
    ok(r.all > 3 && !r.out.length && (!lent || height === 950 || r.edge.length === 3), `${width} by ${height}: all ${r.all} places are in the window or named at its edge (${r.edge.join(', ')})${r.out.length ? `: ${r.out.join(' | ')}` : ''}`)
    if (!lent) ok(!r.hidden.length, `${width} by ${height}: every round picture has its name ${r.hidden}`)
    await p.evaluate(() => document.activeElement.blur()); await shot(p, `edge-${width}-${height}`)
    // One that waits for its century still shows under a mouse, wherever it is, and it's the one a press opens. Away from it, it's gone again.
    const waits = await p.evaluate(() => [...document.querySelectorAll('.pl-marks:not(.is-leaving) .pl-mark[data-side="under"]')].map((e) => { const r = e.getBoundingClientRect(); return [e.dataset.mark, r.x + r.width / 2, r.y + r.height / 2] })), lost = []
    for (const [id, x, y] of waits) {
      await p.mouse.move(x, y); await p.waitForTimeout(40)
      const [there, shows, fits] = await p.evaluate(([id, x, y]) => { const m = document.querySelector(`.pl-marks:not(.is-leaving) .pl-mark[data-mark="${CSS.escape(id)}"]`), n = m.querySelector('.pl-name'), r = n.getBoundingClientRect(); return [m.contains(document.elementFromPoint(x, y)), [n, m.querySelector('i')].every((e) => getComputedStyle(e).opacity === '1'), r.left >= 0 && r.right <= innerWidth] }, [id, x, y])
      if (!there || !shows || !fits) lost.push(`${id}${there ? '' : ' can’t be pressed'}${shows ? '' : ' doesn’t show'}${fits ? '' : ' runs off'}`)
    }
    await p.mouse.move(3, height / 2); await p.waitForTimeout(40); const left = await p.locator('.pl-mark.is-found').count()
    ok(waits.length >= (lent ? FEW.length : 1) && !lost.length && !left, `${width} by ${height}: a mouse finds each of the ${waits.length} places that wait${lost.length ? `: ${lost.join(', ')}` : ''}${left ? ', and one stays' : ''}`)
  }
  const far = await p.$('.pl-mark.is-far'); if (far) { await far.click(); await p.waitForFunction(() => document.querySelector('.pl-sheet, .sheet'), null, { timeout: 5000 }).then(() => ok(true, 'pressing one opens its page'), () => ok(false, 'pressing one opens its page')) }
  await c.close()
  for (const [what, file] of [['its list of pictures', /\/view_places[^/]*\/land\.json/], ['its picture', /\/map-\d+\.webp|lent-land\.svg/]]) {
    const c = await b.newContext({ viewport: { width: 1280, height: 800 } }), p = await c.newPage(); if (lent) { await lendLand(p); await lendFar(p); await lendGreece(p) }
    const no = (r) => r.abort(); await p.route(file, no); await p.goto(`${url}?views#/places`)
    const said = await p.waitForSelector('.pl-gone', { timeout: 9000 }).then((e) => e.innerText(), () => ''); ok(/The map didn’t load\.\s+Try Again/.test(said), `without ${what}, it says the map didn't load: ${JSON.stringify(said)}`)
    if (said) { await p.waitForTimeout(400); await shot(p, `gone-${what.split(' ')[1]}`); await p.unroute(file, no); await p.click('.pl-gone button'); await p.waitForSelector('.pl-map .pl-mark', { timeout: 9000 }).then(() => ok(true, 'and Try Again brings it'), () => ok(false, 'and Try Again brings it')); ok(!(await p.$('.pl-gone')) && await p.evaluate(() => document.activeElement?.tagName === 'H1'), 'and the title has the focus') }
    await c.close()
  }
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pw = await import('playwright'), { startServer } = await import('../server/server.mjs'), args = process.argv.slice(2), urlIn = args.find((x) => x.startsWith('http')), port = +(process.env.PORT ?? 4351)
  const server = urlIn ? null : await startServer({ root: 'build/sample', port, stay: true }), b = await pw[args.find((x) => /^(chromium|webkit)$/.test(x)) ?? 'chromium'].launch(), bad = []
  await check(b, urlIn ?? `http://localhost:${port}/`, { lent: !urlIn, ok: (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) } })
  await b.close(); await server?.close?.(); console.log(bad.length ? `${bad.length} bad` : 'All good'); process.exit(bad.length ? 1 : 0)
}
