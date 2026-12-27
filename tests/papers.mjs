// Under How We Know, a record there's a picture of opens it, and one without is only words. And a "?" is only where a note says why: node tests/papers.mjs [site folder] [chromium|webkit]
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'

const [root = 'build/sample', engine = 'chromium'] = process.argv.slice(2), port = +(process.env.PORT ?? 4356), server = await startServer({ root, port, stay: true })
const b = await pw[engine].launch(), bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }

// The made-up family's own records say only "Drawn for this sample", so one person is lent some that say where they're from.
const LONG = 'Passenger list of the Merrow, London, September 1635', line = (year, text, label, source, unsure) => ({ year, text, label, source, ...(unsure ? { unsure } : {}) })
const lend = (j) => {
  const p = Array.isArray(j.people) ? null : j.people?.p1; if (!p) return j // the file with what a page says
  const page = p.pictures.find((x) => x.kind === 'Record'), as = (id, year, source, more = {}) => ({ ...page, id, title: `The ${id} page`, year, source, sizes: page.sizes.map((s) => ({ ...s, src: `${s.src}?${id}` })) /* a file each, or they'd be one picture */, ...more })
  // One step of somebody's red line says why, so their page has three things to say how we know: a story, a part of their life with a title, and the line.
  j.people.p409 = { ...j.people.p409, parents: [{ role: 'father', id: 'p410' }, { role: 'mother', id: 'p541', why: 'The register names Raymond as Mae’s boy.' }] }
  p.story = { text: 'Walter was probably the first of them in Ohio.', label: 'Probably', source: '1940 census', year: null }
  p.pictures = [...p.pictures.filter((x) => x !== page), as('first', 1940, '1940 census, Summit County, Ohio, sheet 1A'), as('second', 1950, '1950 census, Summit County, Ohio, sheet 2B'), as('kept', 1930, '1930 census, Summit County, Ohio', { wall: false }), as('ship', 1635, 'The Original Lists of Persons of Quality, page 131')]
  // Others are on the second page too, with a title of their own. Opened from Walter's page, it's still Walter's.
  const shares = p.pictures.find((x) => x.id === 'second'), rest = ['p2', 'p3', 'p4']
  for (const id of rest) j.people[id].pictures.push({ ...shares, id: 'shared', title: 'Three others on one page', people: rest })
  p.lines = [line(1930, 'Lived on Tremont Street.', 'On record', '1930 census, Summit County, Ohio'), line(1942, 'Enlisted at Akron.', 'On record', 'Enlistment card'), line(1950, 'Probably lived on Tremont Street.', 'Probably', '1950 census, Summit County, Ohio, and the family'), line(1952, 'Moved to Canton.', 'Probably', LONG, 'Two men had that name.')]
  return j
}
try {
  for (const [w, h, touch, size] of [[1440, 900], [390, 844, true], [320, 640, true, 200], [844, 390, true]]) {
    const at = `${w}x${h}${size ? `, text at ${size}%` : ''}`, c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, reducedMotion: 'reduce' }), p = await c.newPage(), W = (n) => p.waitForTimeout(n); p.setDefaultTimeout(9000); p.on('pageerror', (e) => ok(false, `${at}: an error, ${e.message}`))
    try {
      if (size) await p.addInitScript((n) => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = `html{font-size:${n}% !important}`; document.head.append(s) }), size)
      await p.route(/data\/[\w-]+\.json/, async (r) => { const res = await r.fetch(), j = await res.json().catch(() => null); await (j ? r.fulfill({ response: res, json: lend(j) }) : r.fulfill({ response: res })) })
      await p.goto(`http://localhost:${port}/?views#/everyone/p1`); await p.waitForSelector('.sheet .life'); await W(700)
      const all = p.locator('.sheet .life .act', { hasText: 'The Whole Life' }); if (await all.count()) { await all.click(); await W(400) }

      // The labels in a file change nothing. Only a line with a note has the mark.
      const rows = await p.locator('.sheet .dates > li').evaluateAll((l) => l.map((e) => [e.querySelector('p')?.textContent, e.querySelectorAll('.dw-unsure').length]))
      const of = (s) => rows.find((r) => r[0].startsWith(s))?.[1]
      ok(of('Probably lived') === 0 && of('Moved to Canton') === 1 && rows.reduce((n, x) => n + x[1], 0) === 1, `${at}: one line says why we aren't sure, and it's the only one with a mark (${rows.map((x) => x[1])})`)
      const told = p.locator('.sheet .told').first(), how = told.locator('.how-is'); ok(await how.innerText() === 'Record', `${at}: an opening read off a paper on this page has Record after it`)
      await (touch ? how.tap() : how.click()); await p.waitForSelector('.ar-open'); ok(/The first page/.test(await p.locator('.ar-open').innerText()), `${at}: and that opens the paper`); await p.keyboard.press('Escape'); await p.waitForSelector('.ar-open', { state: 'detached' }); await W(300)

      const life = p.locator('.sheet .is-known'); await life.locator('.how-is').click(); await W(200)
      const press = await life.locator('.how-says [role=button], .how-says button').allInnerTexts(), words = await life.locator('.how-says').innerText()
      ok(press.join('|').replace(/\u00a0/g, ' ') === `1940 census|1950 census|${LONG}`, `${at}: only the records with a picture on the page can be pressed (${press.join(', ')})`)
      const beside = await life.locator('.paper-of', { hasText: '1950 census' }).evaluate((e) => { const r = document.createRange(), t = e.nextSibling; r.setStart(t, 0); r.setEnd(t, 1); return [t.data.slice(0, 1), Math.round(r.getBoundingClientRect().top - [...e.getClientRects()].at(-1).top)] })
      ok(beside[0] === ',' && Math.abs(beside[1]) < 14, `${at}: the comma after it is on its line (${beside})`)
      ok(await life.locator('.how-says li').evaluateAll((l) => l.every((e) => e.querySelector('span')?.textContent.trim())), `${at}: no date there has nothing after it`)
      ok(/1930 census/.test(words) && /Enlistment card/.test(words), `${at}: the others are still said, one of them a picture that's kept for one story`)
      const over = await p.evaluate(() => { const e = document.querySelector('.sheet .sheet-scroll'); return e.scrollWidth - e.clientWidth }); ok(over <= 0, `${at}: nothing runs off the side (${over})`)
      if (process.env.SHOTS) { await life.locator('.how-says').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${process.env.SHOTS}/papers-${engine}-${w}.png` }) }

      // Pressed, by keyboard, and closed again: the page is as it was, and the reading position is on the same record.
      const shown = () => p.evaluate(() => [...document.querySelectorAll('.ar-open h1, .ar-open h2')].map((e) => e.textContent).join(' ')), link = life.locator('.paper-of', { hasText: '1950 census' })
      for (const [way, go] of [['pressed', () => (touch ? link.tap() : link.click())], ['by Enter', async () => { await link.focus(); await p.keyboard.press('Enter') }], ['by Space', async () => { await link.focus(); await p.keyboard.press('Space') }]]) {
        await link.scrollIntoViewIfNeeded(); await W(100); const y = await p.evaluate(() => document.querySelector('.sheet .sheet-scroll').scrollTop); await go(); await p.waitForSelector('.ar-open'); await W(500)
        if (process.env.SHOTS && way === 'pressed') await p.screenshot({ path: `${process.env.SHOTS}/paper-open-${engine}-${w}.png` })
        const title = await shown(); await p.keyboard.press('Escape'); await p.waitForSelector('.ar-open', { state: 'detached' }); await W(300)
        const back = await p.evaluate(() => ({ on: document.activeElement?.textContent, y: document.querySelector('.sheet .sheet-scroll')?.scrollTop, open: document.querySelectorAll('.is-known .how-says').length }))
        ok(/The second page/.test(title), `${at}, ${way}: it opens the page it names (${title})`); ok(back.on === '1950 census' && back.open === 1 && Math.abs(back.y - y) < 90, `${at}, ${way}: closing it comes back to that record (${JSON.stringify(back)}, from ${y})`)
      }

      // The made-up family's own openings: one that says why we aren't sure, and two that don't.
      for (const [id, why, from] of [['p410', /^The census and the store’s own accounts .* that Otto was born\.$/, '1920 census'], ['p541', null, 'A school register, 1911'], ['p181', null, 'A family Bible']]) {
        await p.goto(`http://localhost:${port}/?views#/everyone/${id}`); const o = p.locator('.sheet .told').filter({ has: p.locator('p.dw-story') }).first(); await o.waitFor(); await W(500)
        const tap = async (l) => { await (touch ? l.tap() : l.click()); await W(200) }, mark = o.locator('.dw-unsure button'); let said = null; if (await mark.count()) { await tap(mark); said = await p.locator('.dw-why').innerText(); await tap(mark) }
        const none = !await o.locator('.how-is').count(); await tap(p.locator('.sheet .is-known .how-is')); const got = (await p.locator('.sheet .is-known .how-says').innerText()).replace(/\u00a0/g, ' ')
        ok((why ? why.test(said ?? '') : said === null) && none && got.includes(from) && !await p.locator('.dw-why').count(), `${at}: ${id}'s opening ${why ? 'has a mark that says why' : 'has no mark'}, and How We Know has its source (${got.includes(from)})`)
        // Once on a page, whatever there is to say it about, and all of it is under there.
        const times = await p.locator('.sheet .how-is', { hasText: 'How We Know' }).count(), all = [from, ...(id === 'p541' ? ['The name and the town fit.', 'The register names Raymond as Mae’s boy.'] : [])]; ok(times === 1 && all.every((x) => got.includes(x)), `${at}: ${id}'s page says How We Know once, with everything under it (${times} times, ${all.map((x) => got.includes(x))})`)
        const off = await p.evaluate(() => { const e = document.querySelector('.sheet .sheet-scroll'); return e.scrollWidth - e.clientWidth }); ok(off <= 0, `${at}: nothing of it runs off the side (${off})`)
        if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/opening-${id}-${engine}-${w}.png` })
      }
    } catch (e) { ok(false, `${at}: stopped, ${e.message.split('\n').slice(0, 3).join(' ')}`) } finally { await c.close() }
  }
} finally { await b.close(); server.close?.() }
console.log(bad.length ? `${bad.length} wrong` : 'Every record opens the page it names, and nothing else can be pressed.'); process.exit(bad.length ? 1 : 0)
