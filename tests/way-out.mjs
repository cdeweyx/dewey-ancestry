// An X closes what it's on and shows what was under it, on the first press, however many people were opened in between, and it never opens anything. The browser's Back
// still goes one step at a time. From every view, one, two and three people with a paper in between: node tests/way-out.mjs [site folder] [chromium|webkit]
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'
import { lend } from './lend.mjs'

const [root = 'build/sample', engine = 'chromium'] = process.argv.slice(2), port = +(process.env.PORT ?? 4358), server = await startServer({ root, port, stay: true }), url = `http://localhost:${port}/?views`
const b = await pw[engine].launch(), bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
const FIRST = '.find-near button', PAGE = '.sheet:not(.leaving)', START = '#/person/p2' // what's before the view, so Back has somewhere to go
/** `on` opens something of the view's own that has its own X. `who` is a person in it. Without one, Find Someone opens the first. */
const VIEWS = [
  { name: 'the map', at: '#/' }, { name: 'the Summary', at: '#/summary' }, { name: 'the Tree', at: '#/tree' }, { name: 'Everyone', at: '#/everyone' },
  { name: 'the Timeline', at: '#/timeline', on: '.tl-rows li[data-id="m5"] button', who: '.tl-who button', small: true }, { name: 'the Timeline', at: '#/timeline', who: '.tl-who button', small: false },
  { name: 'Places', at: '#/places', on: '[data-place="new-england"]', who: '.pl-people button' }, { name: 'Artifacts', at: '#/artifacts', on: '.ar-wall [data-id]', who: '.v-artifacts .ar-people button' },
]
const open = async (w, h, touch, to) => { const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, isMobile: !!touch && engine === 'chromium', reducedMotion: 'reduce' })).newPage(); p.setDefaultTimeout(9000); p.on('pageerror', (e) => ok(false, e.message)); await lend(p); await p.goto(url + to); await p.waitForTimeout(900); return p }
const hash = (p) => p.evaluate(() => location.hash || '#/'), W = (p, n) => p.waitForTimeout(n)
const press = async (p, css) => { const e = p.locator(css).first(); await e.waitFor(); await e.scrollIntoViewIfNeeded(); await e.click(); await W(p, 750) }
/** Presses the X that's on top, where a finger would. Says which it was, or null when there's none left. */
const x = async (p) => {
  const at = await p.evaluate(() => { for (const css of ['.ar-room .ar-close', '.sheet:not(.leaving) .sheet-x', '.tl-close', '.pl-close', '.v-artifacts .ar-close']) for (const e of document.querySelectorAll(css)) { const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; if (r.width && e.contains(document.elementFromPoint(x, y))) return { css, x, y } } return null })
  if (at) { await p.mouse.click(at.x, at.y); await W(p, 750) } return at?.css ?? null
}
/** Goes in: the view, what's open in it, then so many people, one from another's page. A paper is opened and closed on the way. Says every address it was at. */
const walk = async (p, v, many, paper = true) => {
  const seen = []; await p.evaluate((h) => { location.hash = h }, v.at); await W(p, 1300); seen.push(await hash(p))
  if (v.on) { await press(p, v.on); seen.push(await hash(p)) }
  for (let n = 0; n < many; n++) {
    if (n) { const had = seen.join(' '), rows = p.locator(`${PAGE} .row-of`), all = await rows.count(); for (let i = 0; i < all; i++) { await rows.nth(i).scrollIntoViewIfNeeded(); await rows.nth(i).click(); await W(p, 750); const now = await hash(p); if (!had.includes(now)) break; await p.goBack(); await W(p, 600) } }
    else if (v.who) await press(p, v.who); else { await press(p, '.find-open'); await press(p, FIRST) }
    const now = await hash(p); if (seen.includes(now)) throw new Error('nobody new to open'); seen.push(now)
    if (paper && await p.locator(`${PAGE} .print-of`).count()) { await press(p, `${PAGE} .print-of`); if (!await p.locator('.ar-room .ar-open').count()) throw new Error('the paper didn’t open'); const how = await x(p); papers++; if (how !== '.ar-room .ar-close' || await hash(p) !== now || await p.locator('.ar-room .ar-open').count()) throw new Error(`the paper's X: ${how}, at ${await hash(p)}`) }
  }
  return seen
}
let papers = 0
const jobs = []
for (const [w, h, touch] of [[390, 844, true], [1440, 900]]) for (const v of VIEWS) {
  if ('small' in v && v.small !== !!touch) continue
  const under = v.on ? 2 : 1, at = `${v.name}, ${w}x${h}`
  const job = (what, run) => jobs.push(async () => { let p; try { p = await open(w, h, touch, START); await run(p) } catch (e) { ok(false, `${at}, ${what}: stopped, ${e.message.split('\n')[0]}`) } finally { await p?.context().close() } })
  for (const many of [1, 2, 3]) job(`${many} people`, async (p) => {
    const seen = await walk(p, v, many), want = seen.slice(0, under).reverse(), went = []
    for (let i = 0; i < 8 && await x(p); i++) went.push(await hash(p))
    ok(went.join() === want.join(), `${at}, ${many} ${many === 1 ? 'person' : 'people'}: out in ${went.length} of ${want.length} presses (${went.join(', ')})`)
    await p.goBack(); await W(p, 700); ok(await hash(p) === START, `${at}, ${many}: and Back never finds a closed page (${await hash(p)})`)
  })
  // Somebody pressed in a paper that was open on somebody's page.
  job('from a paper', async (p) => {
    const seen = await walk(p, v, 2, false), rows = '.ar-room .ar-people button', next = ['p1', 'p2', 'p3', 'p4'].find((id) => !new RegExp(`${id}\\b`).test(seen.join(' '))) // these four have pictures
    const page = v.at === '#/' ? `#/person/${next}` : v.at === '#/everyone' ? `#/everyone/${next}` : `${seen[under - 1]}?person=${next}`; await p.evaluate((h) => { location.hash = h }, page); await W(p, 900)
    await press(p, `${PAGE} .print-of`); await press(p, rows); const went = []; for (let i = 0; i < 8 && await x(p); i++) went.push(await hash(p))
    const want = seen.slice(0, under).reverse(); ok(went.at(-1) === want.at(-1) && went.length <= want.length + 1 && went.slice(-want.length).join() === want.join(), `${at}: past somebody pressed in a paper (${went.join(', ')})`)
  })
  job('Back', async (p) => { const seen = await walk(p, v, 3, false), went = []; for (let i = 1; i < seen.length; i++) { await p.goBack(); await W(p, 700); went.push(await hash(p)) } ok(went.join() === seen.slice(0, -1).reverse().join(), `${at}: Back goes one step at a time (${went.length} steps)`) })
  job('loaded again', async (p) => { const seen = await walk(p, v, 2, false); await p.reload(); await W(p, 1500); const went = []; for (let i = 0; i < 8 && await x(p); i++) went.push(await hash(p)); ok(went.join() === seen.slice(0, under).reverse().join(), `${at}: the same after the page is loaded again (${went.join(', ')})`) })
  job('by its address', async (p) => { const seen = await walk(p, v, 2, false), q = await open(w, h, touch, seen.at(-1)), went = []; for (let i = 0; i < 8 && await x(q); i++) went.push(await hash(q)); await q.context().close(); ok(went.join() === seen.slice(0, under).reverse().join(), `${at}: the same from a link (${went.join(', ')})`) })
}
for (const [w, h, touch] of [[390, 844, true], [1440, 900]]) jobs.push(async () => {
  const p = await open(w, h, touch, START), to = async (h) => { await p.evaluate((h) => { location.hash = h }, h); await W(p, 900) }, went = []
  for (const h of ['#/tree', '#/tree?person=p2', '#/tree?person=p1', '#/tree?person=p1&chapter=the-bet']) await to(h)
  for (let i = 0; i < 8 && await x(p); i++) went.push(await hash(p)); ok(went.join() === '#/tree?person=p1,#/tree', `a chapter, ${w}x${h}: closes to the page it's in, and that to the view (${went.join(', ')})`); await p.context().close()
})
await Promise.all([0, 1, 2, 3, 4, 5, 6, 7].map(async () => { for (let run; (run = jobs.shift());) await run() }))
ok(papers > 20, `a paper was open in between ${papers} times`)
await b.close(); await server?.close?.(); console.log(`${engine}: ${bad.length ? `${bad.length} not ok` : 'all ok'}`); process.exit(bad.length ? 1 : 0)
