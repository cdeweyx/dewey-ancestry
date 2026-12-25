// The rows a phone lists moments and places in, the words in every bar, the years down the right, and a Timeline whose file doesn't come, on the made-up family: node tests/rows.mjs [chromium|webkit] [folder for pictures]. AT=http://localhost:4400 looks at a site that's already up
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'
import { lend, lendLand } from './lend.mjs'

const [engine = 'chromium', shots] = process.argv.slice(2), port = Number(process.env.PORT ?? 4333), server = process.env.AT ? {} : await startServer({ root: 'build/sample', port, stay: true }), url = `${process.env.AT ?? `http://localhost:${port}`}/?views`
const b = await (process.env.BROWSER_AT ? pw[engine].connect(process.env.BROWSER_AT) : pw[engine].launch()), bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }, W = (p, n) => p.waitForTimeout(n)
const fresh = async (width, height, touch, text = 100) => {
  const p = await (await b.newContext({ viewport: { width, height }, hasTouch: touch, deviceScaleFactor: 2, ...(touch && engine === 'chromium' ? { isMobile: true } : {}) })).newPage(); p.setDefaultTimeout(9000)
  if (text !== 100) await p.addInitScript((n) => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = `html{font-size:${n}% !important}`; document.head.append(s) }), text)
  return p
}
const see = (p, name) => shots && p.screenshot({ path: `${shots}/${engine}-${name}.png` })
/** Each row: what a screen reader says for it, and whether any of its words run into each other or off the screen. */
const rows = (p, in_) => p.evaluate((in_) => [...document.querySelectorAll(`${in_} .dw-pic-row`)].map((e) => {
  /* as wide as its words, as tall as its lines */ const ink = (x) => { if (!x) return null; const r = document.createRange(); r.selectNodeContents(x); const w = r.getBoundingClientRect(), l = x.getBoundingClientRect(); return { left: w.left, right: w.right, top: l.top, bottom: l.bottom } }, parts = [e.querySelector('.dw-pic-stand') ? ink(e.querySelector('.dw-pic-stand')) : e.querySelector('.dw-print')?.getBoundingClientRect(), ink(e.querySelector('.dw-pic-title')), ink(e.querySelector('.dw-pic-say .dw-small'))].filter(Boolean)
  const hit = parts.some((a, i) => parts.slice(i + 1).some((c) => a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1)), year = e.querySelector('.dw-pic-stand')
  return { hit, off: parts.some((r) => r.right > innerWidth + 1 || r.left < 0), above: year ? parts[0].bottom <= parts[1].top + 1 : null }
}), in_)
const heard = async (p, in_) => { const all = []; for (const e of await p.locator(`${in_} .dw-pic-row`).all()) all.push((await e.ariaSnapshot()).split('\n')[0].replace(/^- button "?|"?:?$/g, '')); return all }

try {
  for (const [w, h] of [[390, 844], [844, 390]]) for (const text of [100, 200]) {
    const p = await fresh(w, h, true, text), at = `${w} by ${h}, ${text}% text`
    await p.goto(`${url}#/timeline`); await p.waitForSelector('.tl-rows .dw-pic-row'); await W(p, 700)
    const r = await rows(p, '.tl-rows'), says = await heard(p, '.tl-rows')
    ok(r.length > 5 && !r.some((x) => x.hit || x.off), `${at}: the Timeline’s words stay clear of each other (${r.filter((x) => x.hit).length} touch, ${r.filter((x) => x.off).length} off the screen)`)
    if (w < 500) ok(r.filter((x) => x.above !== null).every((x) => x.above === (text === 200)), `${at}: the year is ${text === 200 ? 'above' : 'beside'} its title`)
    ok(says.every((x) => (x.match(/\b1[6-9]\d\d\b|\b20\d\d\b/g) ?? []).length === 1), `${at}: every row says its year once`); if (text === 100 && w < 500) console.log(says.map((x) => `       ${x}`).join('\n'))
    await see(p, `timeline-${w}-${text}-end`); await p.evaluate(() => { document.querySelector('.view-in').scrollTop = 0 }); await W(p, 300); await see(p, `timeline-${w}-${text}-top`)
    await p.evaluate(() => { location.hash = '#/places' }); await p.waitForSelector('.v-places .dw-pic-row').catch(() => {}); await W(p, 900)
    const q = await rows(p, '.v-places'); ok(q.length > 0 && !q.some((x) => x.hit || x.off), `${at}: Places’ rows too (${q.length})`); if (q.length) { await p.locator('.v-places .dw-pic-row').first().scrollIntoViewIfNeeded(); await W(p, 300) } await see(p, `places-${w}-${text}`)
    await p.context().close()
  }
  // The years down the right on a computer: one shape on every view, with the lens the same distance from the glass all round and room on each side of the word in it.
  // The made-up family has too few dated pictures for a wall with years, and no drawn land, so those two are lent some.
  const strips = []
  for (const [w, h, text] of [[1440, 900, 100], [1280, 720, 100], [1280, 720, 200]]) for (const [view, bar] of [['timeline', '.tl-years'], ['artifacts', '.ar-years'], ['summary', '.su-years ol'], ['places', '.pl-ages']]) {
    const p = await fresh(w, h, false, text), at = `${w} by ${h}, ${text}% text, ${view}`; if (view === 'artifacts') await lend(p); if (view === 'places') await lendLand(p); await p.goto(`${url}#/${view}`)
    if (!await p.waitForSelector(bar).then(() => true, () => false)) { ok(false, `${at}: no years down the right`); await p.context().close(); continue }
    await W(p, 900)
    const ones = p.locator(`${bar} .dw-years-one`), said = [], n = await ones.count()
    for (const i of [0, n - 1]) {
      await ones.nth(i).click(); await W(p, 1500)
      said.push(await p.evaluate(({ bar, i }) => {
        const strip = document.querySelector(bar), one = strip.querySelectorAll('.dw-years-one')[i], box = (x) => x.getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(one); const glass = box(strip), word = r.getBoundingClientRect(), slid = strip.querySelector('.dw-years-lens'), lens = box(slid ?? one)
        const paint = slid ? getComputedStyle(slid) : getComputedStyle(one).backgroundColor === 'rgba(0, 0, 0, 0)' ? getComputedStyle(strip, '::before') : getComputedStyle(one)
        return { on: paint.backgroundColor, wide: Math.round(glass.width), gaps: [lens.left - glass.left, glass.right - lens.right, i ? glass.bottom - lens.bottom : lens.top - glass.top].map((x) => +x.toFixed(1)), beside: Math.min(word.left - lens.left, lens.right - word.right), corners: parseFloat(getComputedStyle(strip).borderRadius) - parseFloat(paint.borderRadius), word: one.textContent }
      }, { bar, i }))
      await see(p, `years-${w}-${text}-${view}-${i ? 'last' : 'first'}`)
    }
    strips.push([`${w} by ${h}, ${text}%`, view, ...said.map((x) => x.wide)])
    ok(said.every((x) => x.gaps.every((g) => Math.abs(g - 5) < .6) && x.beside >= 11.5 && x.corners === 5 && !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(x.on) && x.wide === said[0].wide), `${at}: ${said.map((x) => `${x.word}, ${x.wide} wide, ${x.gaps.join(' ')} to the glass, ${x.beside.toFixed(1)} beside the word`).join('; ')}`)
    const clear = await p.evaluate(({ bar, view }) => { const left = document.querySelector(bar).getBoundingClientRect().left, all = [...document.querySelectorAll({ timeline: '.tl-stories .dw-columns > :last-child', artifacts: '.ar-hung', summary: '.su-page .dw-columns > :last-child', places: '.pl-mark .pl-name' }[view])]; return { n: all.length, by: Math.round(left - Math.max(...all.map((x) => x.getBoundingClientRect()).filter((r) => r.width && (view !== 'places' || (r.bottom > 200 && r.top < innerHeight - 200))).map((r) => r.right))) } }, { bar, view })
    ok(clear.n > 0 && clear.by >= 8, `${at}: what's beside them ends ${clear.by} clear`); await p.context().close()
  }
  for (const at of new Set(strips.map((x) => x[0]))) { const four = strips.filter((x) => x[0] === at); ok(four.length === 4 && new Set(four.flatMap((x) => x.slice(2))).size === 1, `${at} text: the years are as wide in all four views (${four.map((x) => x.slice(1).join(' ')).join(', ')})`) }
  // Every bar, on every view but the map, whose bars are the same ones: the words sit .1em under its middle, which is where this type looks centered, at any text size.
  for (const [w, h, touch] of [[390, 844, true], [844, 390, true], [1280, 720, false]]) for (const text of [100, 200]) {
    const p = await fresh(w, h, touch, text), at = `${w} by ${h}, ${text}% text`, all = {}; await p.goto(`${url}#/summary`)
    for (const view of ['summary', 'timeline', 'tree', 'tree/fan', 'artifacts', 'places']) {
      await p.evaluate((v) => { location.hash = `#/${v}` }, view); await p.waitForSelector('.dw-bar'); await W(p, 900)
      all[view] = await p.evaluate(() => [...document.querySelectorAll('.dw-bar')].filter((b) => b.checkVisibility()).map((b) => ({ is: b.getAttribute('aria-label'), off: Math.max(...[...b.querySelectorAll(':scope > a, :scope > button')].map((x) => {
        const r = document.createRange(); r.selectNodeContents(x); const t = r.getBoundingClientRect(), g = x.getBoundingClientRect(); return Math.abs((t.top + t.bottom) / 2 - (g.top + g.bottom) / 2 - parseFloat(getComputedStyle(x).fontSize) * .1) })) })))
      await see(p, `bar-${w}-${text}-${view.replace('/', '-')}`)
    }
    const bars = Object.entries(all).flatMap(([v, b]) => b.map((x) => ({ v, ...x }))), low = bars.filter((x) => !(x.off < 1))
    ok(bars.length >= 8 && !low.length, `${at}: the words sit in the middle of all ${bars.length} bars${low.map((x) => `, not ${x.v} ${x.is} (${x.off.toFixed(1)})`).join('')}`); await p.context().close()
  }
  // The Timeline had a second half once. A link to it, or to somebody in it, opens the stories, with whose page it had open.
  for (const [w, h, touch] of [[390, 844, true], [1440, 900, false]]) for (const old of ['lives', 'lives/p60', 'lives/p60/family?person=p60', 'seven-lives']) {
    const p = await fresh(w, h, touch); await p.goto(`${url}#/timeline/${old}`); await p.waitForSelector(touch ? '.tl-rows .dw-pic-row' : '.tl-stories > li'); await W(p, 700); const at = await p.evaluate(() => location.hash)
    ok((old === 'seven-lives' || at === `#/timeline${old.includes('?') ? '?person=p60' : ''}`) && !/\bLives\b/.test(await p.locator('body').innerText()), `${w} wide: an old link to ${old} opens the Timeline (${at})`); if (old === 'lives') await see(p, `stories-${w}`); await p.context().close()
  }
  for (const [name, w, h, touch] of [['a phone', 390, 844, true], ['a computer', 1440, 900, false]]) {
    const p = await fresh(w, h, touch); let gone = true, asked = 0
    await p.route(/view_timeline[^/]*\/moments\.json/, (r) => { asked++; return gone ? r.fulfill({ status: 404, body: 'Not found' }) : r.continue() })
    await p.goto(`${url}#/timeline`); await p.waitForSelector('.tl-bad'); await W(p, 400); const t = await p.locator('.v-timeline').innerText()
    ok(/didn’t load/.test(t) && !/no stories/.test(t) && await p.locator('.tl-bad button').innerText() === 'Try Again', `${name}: a missing file says so, with Try Again`); await see(p, `missing-${w}`)
    await p.locator('.tl-bad button').click(); await W(p, 500); ok(await p.locator('.tl-bad button').count() === 1, `${name}: still missing, it still says so`)
    await p.evaluate(() => { location.hash = '#/summary' }); await W(p, 900); const n = asked; await p.evaluate(() => { location.hash = '#/timeline' }); await p.waitForSelector('.tl-bad'); ok(asked > n, `${name}: coming back asks for it again`)
    gone = false; await p.locator('.tl-bad button').click(); await p.waitForSelector(touch ? '.tl-rows .dw-pic-row' : '.tl-stories > li'); ok(!await p.locator('.tl-bad').count(), `${name}: once it’s there, Try Again brings the stories`)
    await p.context().close()
  }
} catch (e) { bad.push(e.message); console.log('BAD  ', e.message.split('\n')[0], e.stack?.split('\n').find((x) => /rows\.mjs/.test(x)) ?? '') } finally { await b.close(); await server.close?.() }
console.log(bad.length ? `${bad.length} not right` : 'all right'); process.exit(bad.length ? 1 : 0)
