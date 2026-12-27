// On a phone, closing somebody's page leaves the Tree at them, and nobody sees it move. On a computer it goes back to where it was: node tests/tree-closes.mjs [site folder or address] [chromium|webkit]
// Every way to somebody (Find, a name inside another page, an address) with every way out (the ×, Back, Escape), always for somebody who's off the screen when their page opens.
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'
import { buildFamily } from '../app/src/data/family.ts'
import { nameFor } from '../app/src/data/words.ts'
import { buildKin } from '../app/src/views/tree/kin.ts'
import { phoneLayout, walkThrough } from '../app/src/views/tree/phone.ts'

const [root = 'build/sample', engine = 'chromium'] = process.argv.slice(2), live = root.startsWith('http'), port = +(process.env.PORT ?? 4361), server = live ? null : await startServer({ root, port, stay: true }), url = live ? root.replace(/\/$/, '') : `http://localhost:${port}`
const b = await pw[engine].launch(), bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }, flat = (s) => s.replace(/[\u00a0\u2011\s-]+/g, ' ').trim()
const f = buildFamily(await (await fetch(`${url}/data/site.json`)).json()), kin = buildKin(f), line = walkThrough(kin, null), tall = (s) => phoneLayout(kin, { width: 390, top: 84, bottom: 4 }, s?.key).height
// A grandparent on the line it starts on, and one beside it with the longest line of their own.
const near = line.find((s) => s.back === 2), aside = kin.slots.filter((s) => s.back === 2 && !line.includes(s)).sort((x, y) => tall(y) - tall(x))[0], WHO = [['on the line', near.person.id], ['on another line', aside.person.id]]

const phone = { viewport: { width: 390, height: 664 }, hasTouch: true }, side = { viewport: { width: 844, height: 390 }, hasTouch: true }, small = { viewport: { width: 360, height: 740 }, hasTouch: true }, calm = { ...phone, reducedMotion: 'reduce' }, desk = { viewport: { width: 1280, height: 800 } }
const open = (p) => p.evaluate(() => new URLSearchParams(location.hash.split('?')[1]).get('person'))
const settled = async (p) => { let was = '', n = 0; for (let i = 0; i < 60 && n < 5; i++) { const now = await p.evaluate(() => { const v = document.querySelector('.view-in'); return `${Math.round(v.scrollTop)} ${v.scrollHeight} ${document.querySelector('.view > .sheet')?.getBoundingClientRect().top}` }); n = now === was ? n + 1 : 0; was = now; await p.waitForTimeout(100) } }
/** Whether their name on the page is clear of the name at the top, the bar, and Back to Conor when it's up. */
const sight = (p, id) => p.evaluate((id) => {
  const s = window.treeStage, keys = s.scene.nodes.filter((n) => n.id === id && n.label).map((n) => n.key).filter((k) => !document.querySelector(`.tree-layer [data-key="${CSS.escape(k)}"]`)?.closest('.is-waiting')), back = document.querySelector('.tree-back.is-on')?.getBoundingClientRect(), top = document.querySelector('.tree-head').offsetHeight, foot = Math.min(innerHeight - document.querySelector('.tree-room').offsetHeight, back?.top ?? Infinity)
  const at = keys.map((k) => document.querySelector(`.tree-layer [data-key="${CSS.escape(k)}"]`)?.getBoundingClientRect()).filter(Boolean).map((r) => [Math.round(r.top), Math.round(r.bottom)]); return { yes: at.some(([y0, y1]) => y0 >= top - 2 && y1 <= foot + 2), says: `${JSON.stringify(at)} in ${top} to ${Math.round(foot)}` }
}, id)
const start = async (how, share) => {
  const c = await b.newContext(how), p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', (e) => /ResizeObserver loop/.test(e.message) || ok(false, e.message)); await p.route('**/visit', (r) => r.fulfill({ status: 204 })); await p.route('**/alive', (r) => r.abort())
  await p.goto(`${url}/?views#/tree`); await p.waitForFunction(() => window.treeStage?.scene); await p.waitForTimeout(1200)
  if (share !== undefined) { await p.evaluate(async (x) => { const v = document.querySelector('.view-in'); for (let i = 0; i < 4; i++) { v.scrollTop = (v.scrollHeight - v.clientHeight) * x; await new Promise((d) => setTimeout(d, 120)) } }, share); await settled(p) }
  return p
}
const WAYS = {
  async 'an address'(p, id) { await p.evaluate((id) => { location.hash = `#/tree?person=${id}` }, id) },
  async Find(p, id) { await p.locator('.find-open').click(); await p.locator('.find input').fill(nameFor(f, f.get(id))); const row = p.locator(`#hit-${id}`); if (!await row.count()) await p.locator('.find-results button').filter({ hasText: 'See All' }).click(); await row.click() },
  // From whoever is at the top of the line, by the red line on their page.
  async 'a name inside another page'(p, id) {
    await p.evaluate((id) => { location.hash = `#/tree?person=${id}` }, line.at(-1).person.id); await settled(p)
    const names = p.locator('.view > .sheet .line-of button'), find = async () => (await names.allTextContents()).findIndex((t) => flat(t).startsWith(flat(nameFor(f, f.get(id))))); let i = await find()
    if (i < 0) { await names.filter({ hasText: /More/ }).first().click(); i = await find() } if (i < 0) throw new Error('their name isn’t on the page')
    await names.nth(i).click(); await p.waitForFunction((id) => location.hash.includes(`person=${id}`), id)
  },
}
const OUT = { 'the ×': (p) => p.locator('.view > .sheet .sheet-x').click(), Back: (p) => p.goBack(), Escape: (p) => p.keyboard.press('Escape') }

const jobs = []
for (const [where, id] of WHO) for (const way of Object.keys(WAYS)) for (const out of Object.keys(OUT)) {
  if (where !== 'on the line' && way === 'a name inside another page') continue // they aren't on that page's red line
  jobs.push([`${way}, ${where}, ${out}`, async (say) => {
    const p = await start(phone, 0), far = await sight(p, id); if (far.yes) return ok(false, `${say}: they were in sight before, so this checks nothing`)
    await WAYS[way](p, id); await settled(p)
    // Back from somebody reached through another page goes to that page first, and closes that one.
    let last = await open(p); if (out === 'Back') for (let i = 0; i < 30 && await p.evaluate(() => (history.state?.trail ?? []).at(-1)?.includes('person=')); i++) { await p.goBack(); await p.waitForTimeout(250); last = await open(p) } await settled(p)
    const covered = await p.evaluate(() => document.querySelector('.view > .sheet').getBoundingClientRect().top <= document.querySelector('.tree-head').offsetHeight + 8)
    await p.evaluate(() => { const v = document.querySelector('.view-in'); window.went = []; const on = () => { window.went.push(Math.round(v.scrollTop)); if (window.went.length < 90) requestAnimationFrame(on) }; on() })
    await OUT[out](p); await p.waitForFunction(() => !location.hash.includes('person=')); await p.waitForTimeout(400); await settled(p)
    const went = await p.evaluate(() => Math.max(...window.went) - Math.min(...window.went)), end = await sight(p, last)
    ok(end.yes, `${say}: they're in sight, ${end.says}`); if (covered) ok(went <= 1, `${say}: nobody sees it move, ${went}px`)
    await p.context().close()
  }])
}
for (const [name, how] of [['a small phone', small], ['a phone on its side', side]]) for (const [where, id] of WHO) jobs.push([`${name}, ${where}`, async (say) => { const p = await start(how, 0); await WAYS['an address'](p, id); await settled(p); await OUT.Escape(p); await p.waitForTimeout(400); await settled(p); const s = await sight(p, id); ok(s.yes, `${say}: they're in sight, ${s.says}`); await p.context().close() }])
// Closed before the page is all the way up, so the tree goes there in sight. With less motion it's simply there.
for (const [name, how] of [['closed at once', phone], ['closed at once, less motion', calm]]) jobs.push([name, async (say) => {
  const p = await start(how, 0)
  // The × in the first frame the page is there. Every frame after says where the tree is, and whether the page covers it.
  const got = await p.evaluate((id) => new Promise((done) => {
    const v = document.querySelector('.view-in'), head = document.querySelector('.tree-head').offsetHeight + 8, went = [], t = performance.now(); let shut = false; location.hash = `#/tree?person=${id}`
    const on = () => { const page = document.querySelector('.view > .sheet'); if (page && !shut) { shut = true; page.querySelector('.sheet-x').click() } went.push([Math.round(v.scrollTop), !!page && page.getBoundingClientRect().top <= head]); if (performance.now() - t < 2200) requestAnimationFrame(on); else done(went) }; on()
  }), near.person.id), seen = got.slice(1).map(([y, under], i) => (under ? 0 : Math.abs(y - got[i][0]))), all = Math.abs(got.at(-1)[0] - got[0][0]), s = await sight(p, near.person.id)
  ok(!await open(p) && s.yes, `${say}: it's closed and they're in sight, ${s.says}`); ok(how === calm ? new Set(got.map(([y]) => y)).size <= 2 : Math.max(...seen) < all * 0.6, `${say}: it ${how === calm ? 'doesn’t travel' : 'glides'}, ${all}px and at most ${Math.max(...seen)} in one frame`); await p.context().close()
}])
// Somebody who can be seen is left where they are, on the line or beside it.
for (const [name, on] of [['a name on the line', true], ['a name beside it, with branches', false]]) jobs.push([name, async (say) => {
  const p = await start(phone, 0.6), key = await p.evaluate((on) => { const { scene: s } = window.treeStage, walk = new Set(s.walk.map((q) => q.key)), v = document.querySelector('.view-in'), roots = new Set(s.over.map((o) => o.root)); return s.nodes.filter((n) => n.label && n.slot && walk.has(n.key) === on && (on || roots.has(n.key)) && n.y - v.scrollTop > 180 && n.y - v.scrollTop < 420)[0]?.key }, on)
  if (!key) { await p.context().close(); return ok(false, `${say}: nobody to press`) }
  const y = () => p.evaluate(() => Math.round(document.querySelector('.view-in').scrollTop)), a = await y(); await p.locator(`.tree-layer [data-key="${key}"]`).click(); await p.waitForFunction(() => location.hash.includes('person=')); const id = await open(p); await settled(p); const o = await y(); await OUT['the ×'](p); await p.waitForTimeout(400); await settled(p); const z = await y(), s = await sight(p, id)
  ok(z === o && (!on || z === a), `${say}: nothing moves as it closes, ${a}, ${o}, ${z}`); ok(s.yes, `${say}: they're in sight, ${s.says}`); await p.context().close()
}])
// A computer goes back to where it was.
for (const [where, id] of WHO) jobs.push([`a computer, ${where}`, async (say) => {
  const p = await start(desk), at = () => p.evaluate(() => { const s = window.treeStage, c = s.cam; return JSON.stringify([s.scene.nodes.map((n) => n.key).sort(), ...[c.x, c.y, c.z].map((q) => Math.round(q.to * 100))]) }), a = await at(); await p.evaluate((id) => { location.hash = `#/tree?person=${id}` }, id); await p.waitForTimeout(900); const o = await at(); await OUT.Escape(p); await p.waitForTimeout(900); ok(o !== a && await at() === a, `${say}: it's where it was`); await p.context().close()
}])

await Promise.all(Array.from({ length: 3 }, async () => { for (let j; (j = jobs.shift());) await j[1](j[0]).catch((e) => ok(false, `${j[0]}: ${e.message.split('\n')[0]}`)) }))
await b.close(); await server?.close?.()
console.log(`${engine}: ${bad.length ? `${bad.length} not ok` : 'all ok'}`); process.exit(bad.length ? 1 : 0)
