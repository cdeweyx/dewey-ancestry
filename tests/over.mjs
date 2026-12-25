// A picture opened from every other view, in a real browser, on the made-up family: node tests/over.mjs [chromium|webkit] [WxH[xt]]
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'
import { lend, LENT } from './lend.mjs'

const [engine = 'chromium', size = '1440x900'] = process.argv.slice(2), [width, height, touch] = size.split('x').map((x) => (x === 't' ? true : +x || x)), small = !!touch
const server = await startServer({ root: 'build/sample', port: 4332, stay: true }), url = 'http://localhost:4332/?views'
const b = await (process.env.DEWEY_BROWSER ? pw[engine].connect(process.env.DEWEY_BROWSER) : pw[engine].launch()), bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
const STORY = 'merrow-harbour' // the Summary uses it, and here nothing else may
const only = (j) => { const mark = (all) => { for (const p of Array.isArray(all) ? all : Object.values(all ?? {})) for (const x of p.pictures ?? []) if (x.id === STORY) x.wall = false }; mark(j.people); mark(j.relatives); return j }
const W = (p, n) => p.waitForTimeout(n), hash = (p) => p.evaluate(() => location.hash)
// The made-up places have no pictures, so one is lent a story with two.
const TOLD = { places: { 'new-england': { text: 'Drawn for this test.', label: null, chapter: { title: 'Two Pages', paragraphs: ['The first.', 'The second.'], pictures: [{ find: 'lent-0', caption: 'One.', after: 1 }, { find: 'lent-1', caption: 'Another.', after: 2 }] } } }, moves: [], crossings: null }
const fresh = async (more = {}) => { const p = await (await b.newContext({ viewport: { width, height }, hasTouch: small, deviceScaleFactor: 2, ...more })).newPage(); await lend(p, only); await p.route(/view_places[^/]*\/words\.json/, (r) => r.fulfill({ json: TOLD })); p.setDefaultTimeout(9000); p.said = []; p.got = []; p.on('pageerror', (e) => p.said.push(e.message)); p.on('request', (r) => p.got.push(r.url())); return p }
const go = async (p, to, ms = 1100) => { await p.evaluate((h) => { location.hash = h }, to); await W(p, ms) }
const shut = (p) => p.waitForFunction(() => !document.querySelector('.ar-open'), null, { timeout: 3000 }).then(() => true, () => false)
const big = (p) => p.evaluate(() => { const r = document.querySelector('.ar-room .ar-stage > .ar-win, .ar-room .ar-ink')?.getBoundingClientRect(); return !!r && Math.max(r.width, r.height) > Math.min(innerWidth, innerHeight) * 0.4 && r.top < innerHeight * 0.7 && r.bottom > 40 })
/** Everything on the page that scrolls, and how far down it is. */
const depths = (p) => p.evaluate(() => [...document.querySelectorAll('*')].filter((e) => !e.closest('.ar-room') && e.scrollTop > 0).map((e) => `${e.className} ${Math.round(e.scrollTop)}`).join())

/** Opens what `pick` finds, looks it over and closes it, three ways in turn. */
let n = 0
async function opens(p, where, pick, arrows) {
  const e = p.locator(pick).first(); if (!await e.count()) return ok(false, `${where}: there’s a picture to press`)
  await e.scrollIntoViewIfNeeded(); await W(p, 250); await e.evaluate((x) => { window.__pressed = x }); const a = await hash(p), d = await depths(p)
  await e.click(); await p.waitForSelector('.ar-room .ar-open h2', { timeout: 6000 }).catch(() => {}); await W(p, 800)
  const s = await p.evaluate(() => ({ h: document.activeElement?.tagName, turns: document.querySelectorAll('.ar-room .ar-turns button').length, tiny: [...document.querySelectorAll('.ar-room button, .ar-room a')].filter((y) => { const r = y.getBoundingClientRect(); return r.width && r.height < 43.5 }).length, small: [...document.querySelectorAll('.ar-room *')].filter((y) => [...y.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) && parseFloat(getComputedStyle(y).fontSize) < 15).length, old: !!document.querySelector('.viewer') }))
  ok(await big(p) && s.h === 'H2' && !s.old && !s.tiny && !s.small && await hash(p) === a, `${where}: it opens the way Artifacts does, over the page (${JSON.stringify(s)})`)
  ok(!!s.turns === arrows, `${where}: ${arrows ? 'the arrows go on to the others' : 'alone, it has no arrows'}`)
  if (arrows) { const t = () => p.locator('.ar-room h2').first().innerText(), t0 = await t(), way = await p.locator('.ar-turns button').last().getAttribute('aria-disabled') ? 0 : 1; await p.locator('.ar-room .ar-turns button').nth(way).click(); await W(p, 600); ok(await t() !== t0 && await big(p), `${where}: an arrow shows another one`); await p.locator('.ar-room .ar-turns button').nth(1 - way).click(); await W(p, 600); ok(await t() === t0, `${where}: and the other arrow goes back`) }
  const how = n++ % 3; if (how === 0) await p.keyboard.press('Escape'); else if (how === 1) await p.goBack(); else await p.locator('.ar-room .ar-close').click()
  ok(await shut(p), `${where}: ${['Escape', 'Back', 'its ×'][how]} closes it`); await W(p, 200)
  const f = await p.evaluate(() => window.__pressed === document.activeElement), after = await depths(p)
  ok(await hash(p) === a && after === d && f && await e.evaluate((x) => getComputedStyle(x.querySelector('img') ?? x).visibility === 'visible'), `${where}: the page is where it was, with the focus on what was pressed (${[after === d, f]})`)
}

try {
  const p = await fresh(); await p.goto(`${url}#/summary`); await p.waitForSelector('.su-frame img'); await W(p, 700)
  ok(!p.got.some((u) => /assets\/over-/.test(u)), 'a view doesn’t wait for what opens a picture')
  await opens(p, 'the Summary', `.su-chapter button[data-pic]:not([data-pic="${STORY}"])`, true)
  ok(p.got.some((u) => /assets\/over-/.test(u)), 'which comes with the first press')
  await opens(p, 'the Summary, a picture only it uses', `button[data-pic="${STORY}"]`, true)
  await go(p, `#/artifacts/${STORY}`); ok(!await p.locator('.ar-open').count() && !await p.locator(`.ar-wall [data-id="${STORY}"]`).count(), 'and that one isn’t in Artifacts, on the wall or by its address')
  await go(p, '#/timeline', 1500); const story = '.v-timeline button[data-pic]'
  if (small) for (let i = 0; i < 12 && !await p.locator(story).count(); i++) { if (/timeline\/./.test(await hash(p))) { await p.goBack(); await W(p, 700) } await p.locator('.v-timeline .dw-pic-row').nth(i).click(); await W(p, 1000) }
  await opens(p, 'the Timeline', story, true)
  await go(p, '#/places/new-england', 1500); await p.locator('.v-places .pl-more', { hasText: 'Read On' }).click(); await W(p, 400); await opens(p, 'Places', '.v-places .pl-story button[data-pic]', true)
  for (const [where, to] of [['the Tree', '#/tree?person=p1'], ['Everyone', '#/everyone/p1'], ['the plain list', '#/list/p1'], ['a chapter', '#/tree?person=p1&chapter=the-bet'], ['Artifacts, somebody’s page', '#/artifacts?person=p2']]) { await go(p, to, 1300); const all = p.locator('.sheet .print-of'); if (await all.count()) await opens(p, where, '.sheet .print-of', where !== 'a chapter' || await all.count() > 1); else ok(false, `${where}: there’s a picture to press`) }
  await go(p, '#/tree?person=p1', 1300); await opens(p, 'a round face', '.sheet .who-face', true)
  // Somebody in the picture: their page opens where that picture was opened.
  await go(p, '#/timeline', 900); await go(p, '#/tree?person=p2', 1300); await p.locator('.sheet .print-of').first().click(); await p.waitForSelector('.ar-room h2'); await W(p, 700)
  await p.locator('.ar-room .ar-people button').first().click(); ok(await shut(p) && /tree\?person=p\d/.test(await hash(p)) && await p.locator('.sheet h2').count() > 0, `pressing somebody in it goes to their page (${await hash(p)})`)
  if (small) { await go(p, '#/tree?person=p1', 1300); await p.locator('.sheet .print-of').first().click(); await p.waitForSelector('.ar-room h2'); await W(p, 700); await p.locator('.row a', { hasText: 'Story' }).click(); ok(await shut(p) && !/tree/.test(await hash(p)), 'the row still works over it, and leaves it behind') }
  // Only what it's allowed to show was ever asked for.
  const mine = new Set(LENT.flatMap((x) => x.sizes.map((s) => s.src))), pages = p.got.filter((u) => /parts\/lent\/(?!index)/.test(u)); ok(pages.every((u) => /lent-2000-2600/.test(u)) && p.got.filter((u) => /img\/lent/.test(u)).every((u) => mine.has(u.slice(u.indexOf('img/')))), 'nothing was fetched but the pictures themselves and pages from the list')
  ok(!p.said.length, `no errors ${[...new Set(p.said)].join(' | ')}`); await p.context().close()

  // The map, with a page open over it.
  const m = await fresh(); await m.goto(`${url}#/person/p1`); await m.waitForSelector('.sheet .print-of'); await W(m, 1500); await opens(m, 'the Overview', '.sheet .print-of', true); ok(!m.said.length, `no errors ${[...new Set(m.said)].join(' | ')}`); await m.context().close()
  // Its code never comes.
  const o = await fresh(); await o.route(/assets\/over-/, (r) => r.abort()); await o.goto(`${url}#/tree?person=p1`); await o.waitForSelector('.sheet .print-of'); await o.locator('.sheet .print-of').first().click(); await o.waitForSelector('.picture-wait [role=alert]'); await o.locator('.picture-wait button').click(); await W(o, 500); ok(!await o.locator('.picture-wait').count() && await o.locator('.sheet').count() === 1, 'when it can’t come it says so, and closes'); await o.context().close()
  const l = await fresh({ reducedMotion: 'reduce' }); await l.goto(`${url}#/tree?person=p1`); await l.waitForSelector('.sheet .print-of'); await W(l, 500); await opens(l, 'with less motion', '.sheet .print-of', true); await l.context().close()
} catch (e) { bad.push(e.message); console.log('BAD  ', e.message.split('\n')[0], e.stack?.split('\n').find((x) => /over\.mjs/.test(x)) ?? '') } finally { await b.close(); await server.close?.() }
console.log(bad.length ? `${bad.length} not right` : 'all right'); process.exit(bad.length ? 1 : 0)
