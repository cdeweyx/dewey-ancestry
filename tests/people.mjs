// Find Someone and the red line on a page, in a real browser, at a phone upright, a phone on its side and a computer: node tests/people.mjs [chromium|webkit]
// It needs a build on this Mac. A copy of the made-up family gets 1,000 more people, so a long list is long, and a line with doubt in it. It prints only counts, ids and times.
import { readFileSync } from 'node:fs'
import * as pw from 'playwright'
import { buildFamily, toConor } from '../app/src/data/family.ts'
import { startServer } from '../server/server.mjs'

const port = +(process.env.PORT ?? 4329), engine = process.argv[2] ?? 'chromium', b = await pw[engine].launch(), bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
await startServer({ root: 'build/sample', port, stay: true })
// From the top of the line down, two of its links say why we aren't sure. Every one has a label, and that changes nothing.
const WHY = ['Two men had that name.', null, null, 'Two families lived there.'], LABEL = ['Probably', 'On record', 'Probably', 'Family story'], raw = JSON.parse(readFileSync('build/sample/data/site.json', 'utf8')), fam = buildFamily(raw), low = fam.people.find((p) => p.name.known && toConor(fam, p).length === 7), way = toConor(fam, low).map((x) => x.person.id).reverse()
for (const [i, unsure] of WHY.entries()) for (const p of raw.people) if (p.id === way[i + 1]) for (const q of p.parents) if (q.id === way[i]) { q.label = LABEL[i]; if (unsure) q.unsure = unsure; else delete q.unsure }
const doubted = new Map(raw.people.filter((p) => way.includes(p.id)).map((p) => [p.id, p.parents]))
const more = (site) => { const one = { ...site.people.find((p) => p.name.known && !p.living && p.id !== 'you'), relation: 'Distant cousin', back: null, story: null }; return { ...site, people: site.people.map((p) => (doubted.has(p.id) ? { ...p, parents: doubted.get(p.id) } : p)), relatives: [...site.relatives, { ...one, id: 'long-name', name: { ...one.name, full: 'Zebedee Wommelsmerrowsdatterson', short: 'Zebedee Wommelsmerrowsdatterson', first: 'Zebedee', last: 'Wommelsmerrowsdatterson' } }, ...Array.from({ length: 1000 }, (_, i) => ({ ...one, id: `more-${i}`, name: { ...one.name, full: `Zadok Quillstad${i % 2 ? ' the Younger' : ''}`, short: 'Zadok Quillstad', first: 'Zadok', last: 'Quillstad' }, spouses: [], children: [], parents: [], lines: [], pictures: [] }))] } }
try {
  for (const [w, h, touch] of [[390, 844, true], [844, 390, true], [1280, 800, false]]) {
    const at = `${w}x${h}`, p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch })).newPage(); p.on('pageerror', (e) => bad.push(`${at} ${e.message}`))
    await p.route(/data\/[\w-]+\.json/, async (r) => { const got = await r.fetch(), j = await got.json().catch(() => null); return j?.relatives ? r.fulfill({ response: got, json: more(j) }) : j?.people ? r.fulfill({ response: got, json: { ...j, people: Object.fromEntries(Object.entries(j.people).map(([id, x]) => [id, doubted.has(id) ? { ...x, parents: doubted.get(id) } : x])) } }) : r.fulfill({ response: got }) })
    await p.goto(`http://localhost:${port}/?views#/everyone`); await p.waitForSelector('.every li'); await p.waitForFunction(() => document.querySelectorAll('.every li').length > 1000, null, { timeout: 20000 })
    const hash = () => p.evaluate(() => location.hash), W = (n) => p.waitForTimeout(n), type = async (q) => { await p.locator('.find input').fill(q); await W(250) }, chosen = () => p.locator('.found [aria-selected=true]').count()
    // The red line is whole all the way down. A "?" is only on the pages of the two people a link is about: at the first step on the parent's, beside the parent on the child's.
    await p.evaluate((x) => { location.hash = x }, `#/everyone/${low.id}`); await p.waitForSelector('.every .line-of li'); await W(800)
    const got = await p.evaluate(() => { const rows = [...document.querySelectorAll('.every .line-of li')]; return { marks: rows.map((r) => r.querySelectorAll('.dw-unsure').length).join(''), said: document.querySelector('.every .line-of').innerText, dashed: rows.some((r) => ['::before', '::after'].some((x) => /dash|repeating/.test(getComputedStyle(r, x).borderStyle + getComputedStyle(r, x).backgroundImage))) } })
    ok(got.marks === '100000' && !got.dashed && !/probably|family story|on record/i.test(got.said), `${at}: the red line is whole, with a mark at its first step and none for a doubt farther down (${got.marks})`)
    const page = []; for (const id of way.slice(1, -1)) { await p.evaluate((x) => { location.hash = x }, `#/everyone/${id}`); await W(700); page.push(await p.evaluate(() => { const n = (s) => [...document.querySelectorAll(`.every ${s} .dw-unsure`)].filter((e) => e.checkVisibility()).length; return `${n('.family')}${n('.line-of')}` })) }
    ok(page.join() === '10,00,01,10,00', `${at}: and going down the line, only the child in one, and the parent and the child in the other, have one too, once each (family then line: ${page.join()})`)
    // A name breaks only between its words, however long one of them is.
    await p.evaluate(() => { location.hash = '#/everyone/long-name' }); await W(800)
    const name = await p.evaluate(() => { const h = document.querySelector('.every .who h2'), t = h.firstChild, at = (i, j) => { const r = document.createRange(); r.setStart(t, i); r.setEnd(t, j); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size }; let i = 0; return { says: h.textContent, lines: h.textContent.split(' ').map((w) => { const n = at(i, i + w.length); i += w.length + 1; return n }).join(), over: h.scrollWidth - h.clientWidth } })
    ok(/^Zebedee /.test(name.says) && name.lines === '1,1' && name.over <= 0, `${at}: a name with a very long word breaks only between its words (${JSON.stringify(name)})`)
    await p.evaluate(() => { location.hash = '#/everyone' }); await W(600)
    await p.locator('.find-open').first().click(); await p.waitForSelector('.find.is-open'); await W(500)
    const last = await p.evaluate(async () => (await (await fetch('data/site.json')).json()).people.find((x) => x.id !== 'you' && x.name.known && !x.living && x.name.last.length > 4).name.last)

    // Every round face says the width it's shown at, so the browser picks a file that's sharp there.
    const faces = await p.evaluate(() => [...document.querySelectorAll('.dw-round > img[sizes]')].filter((x) => x.offsetWidth).map((x) => { const said = x.sizes.split(/,(?![^(]*\))/).map((s) => /^\s*(.*?)\s*(\d+)px$/.exec(s)).find((m) => !m[1] || matchMedia(m[1]).matches), d = x.parentElement.offsetWidth; return [+said[2], d] }))
    ok(faces.length > 0 && faces.every(([said, d]) => Math.abs(said - d) < 1.5), `${at}: ${faces.length} round faces say how wide they are (${[...new Set(faces.map((x) => x.join('/')))].join(' ')})`)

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
  // With motion off, a view hears how much room the open search takes, not how little it took a moment before.
  for (const w of [1024, 1440]) {
    const p = await (await b.newContext({ viewport: { width: w, height: 900 }, reducedMotion: 'reduce' })).newPage(), off = []; p.on('pageerror', (e) => bad.push(`${w} ${e.message}`))
    await p.goto(`http://localhost:${port}/?views#/timeline`); await p.waitForSelector('.view h1'); await p.waitForTimeout(600)
    for (let i = 0; i < 4; i++) { await p.locator('.find-open').first().click(); await p.waitForTimeout(350); const [takes, told] = await p.evaluate(() => [Math.round(innerWidth - document.querySelector('.find').getBoundingClientRect().left), +document.querySelector('.view-in').dataset.inset.split(' ')[0]]); if (takes < 400 || Math.abs(takes - told) > 1) off.push(`${told} of ${takes}`); await p.keyboard.press('Escape'); await p.waitForTimeout(250) }
    ok(!off.length, `${w} wide with motion off: the view makes room for the whole search, 4 times of 4 (${off.join(', ') || 'all the same'})`); await p.context().close()
  }
} catch (e) { bad.push(e.message.slice(0, 400)); console.log('BAD  ', e.message.slice(0, 400)) } finally { await b.close() }
console.log(bad.length ? `${bad.length} not` : 'all ok'); process.exit(bad.length ? 1 : 0)
