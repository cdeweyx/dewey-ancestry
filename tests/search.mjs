// Find Someone, in a real browser, at a phone upright, a phone on its side and a computer: node tests/search.mjs [chromium|webkit]
// It needs a build on this Mac. A copy of the made-up family gets 1,000 more people, so a long list is long. It prints only counts and times.
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'

const port = +(process.env.PORT ?? 4329), engine = process.argv[2] ?? 'chromium', b = await pw[engine].launch(), bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
await startServer({ root: 'build/sample', port, stay: true })
const more = (site) => { const one = site.relatives.find((p) => p.name.known && !p.living); return { ...site, relatives: [...site.relatives, ...Array.from({ length: 1000 }, (_, i) => ({ ...one, id: `more-${i}`, name: { ...one.name, full: `Zadok Quillstad${i % 2 ? ' the Younger' : ''}`, short: 'Zadok Quillstad', first: 'Zadok', last: 'Quillstad' }, spouses: [], children: [], parents: [], lines: [], pictures: [] }))] } }
try {
  for (const [w, h, touch] of [[390, 844, true], [844, 390, true], [1280, 800, false]]) {
    const at = `${w}x${h}`, p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch })).newPage(); p.on('pageerror', (e) => bad.push(`${at} ${e.message}`))
    await p.route(/data\/[\w-]+\.json/, async (r) => { const got = await r.fetch(), j = await got.json().catch(() => null); return j?.relatives ? r.fulfill({ response: got, json: more(j) }) : r.fulfill({ response: got }) })
    await p.goto(`http://localhost:${port}/?views#/everyone`); await p.waitForSelector('.every li'); await p.waitForFunction(() => document.querySelectorAll('.every li').length > 1000, null, { timeout: 20000 })
    const hash = () => p.evaluate(() => location.hash), W = (n) => p.waitForTimeout(n), type = async (q) => { await p.locator('.find input').fill(q); await W(250) }, chosen = () => p.locator('.found [aria-selected=true]').count()
    await p.locator('.find-open').first().click(); await p.waitForSelector('.find.is-open'); await W(500)
    const last = await p.evaluate(async () => (await (await fetch('data/site.json')).json()).people.find((x) => x.id !== 'you' && x.name.known && !x.living && x.name.last.length > 4).name.last)

    // Nothing matches: the others are said to be only close, and Enter waits.
    await type(`${last} 0000`); const said = await p.locator('.find-results').innerText(), before = await hash()
    ok(/Nothing found/.test(said) && /Close to That Name/.test(said) && await p.locator('.found li').count() > 0 && await chosen() === 0, `${at}: nothing matched, and the others are under a heading of their own, with none picked`)
    await p.keyboard.press('Enter'); await W(400); ok(await hash() === before && await p.locator('.find.is-open').count() === 1, `${at}: Enter does nothing there`)
    await p.keyboard.press('ArrowUp'); const up = await p.locator('.found li').last().getAttribute('aria-selected'); await type(`${last} 000`); await p.keyboard.press('ArrowDown'); const down = await p.locator('.found li').first().getAttribute('aria-selected'), to = await p.locator('.found li').first().getAttribute('id')
    ok(up === 'true' && down === 'true', `${at}: the arrows move to them from either end`)
    await p.keyboard.press('Enter'); await W(700); ok((await hash()).endsWith(to.replace('hit-', '')), `${at}: and then Enter opens the one they moved to`)
    await p.goto(`http://localhost:${port}/?views#/everyone`); await p.waitForSelector('.every li'); await p.locator('.find-open').first().click(); await p.waitForSelector('.find.is-open'); await W(500)
    await type(`${last} 0000`); await p.locator('.found li').first().click(); await W(700); ok(/everyone\/./.test(await hash()), `${at}: pressing one opens it`)

    // Everybody who matches is there, as many as it says, and it stays quick.
    await p.goto(`http://localhost:${port}/?views#/everyone`); await p.waitForFunction(() => document.querySelectorAll('.every li').length > 1000, null, { timeout: 20000 }); await p.locator('.find-open').first().click(); await p.waitForSelector('.find.is-open'); await W(500)
    await type('Quillstad'); const see = p.locator('.find-results .act', { hasText: /See All/ }), many = +(await see.innerText()).replace(/\D/g, '')
    const took = await see.evaluate((e) => new Promise((r) => { const t = performance.now(); e.click(); requestAnimationFrame(() => setTimeout(() => r(Math.round(performance.now() - t)))) })), rows = await p.locator('.found li').count()
    await p.evaluate(() => document.querySelector('.find input').focus({ preventScroll: true }))
    const key = await p.evaluate(() => new Promise((r) => { const e = document.querySelector('.find input'), t = performance.now(); for (let i = 0; i < 10; i++) e.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })); requestAnimationFrame(() => setTimeout(() => r(Math.round(performance.now() - t)))) }))
    ok(many >= 1000 && rows === many, `${at}: See All ${many} shows ${rows}`); ok(took < 400 && key < 400, `${at}: and quickly (${took} ms to show them, ${key} ms for ten arrows)`)
    await p.keyboard.press('ArrowUp'); await W(200); await p.keyboard.press('Home'); await type('Zadok'); const first = await p.locator('.found li').first().getAttribute('id'); await p.keyboard.press('Enter'); await W(700)
    ok((await hash()).endsWith(first.replace('hit-', '')), `${at}: with a match, Enter still opens the first`); await p.context().close()
  }
} catch (e) { bad.push(e.message.slice(0, 400)); console.log('BAD  ', e.message.slice(0, 400)) } finally { await b.close() }
console.log(bad.length ? `${bad.length} not` : 'all ok'); process.exit(bad.length ? 1 : 0)
