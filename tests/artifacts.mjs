// The Artifacts view in a real browser, on the made-up family: node tests/artifacts.mjs [url] [chromium|webkit] [WxH[xt]]
// DENSE=1 draws one dot to a pixel, which takes a lot less memory.
// It needs a build on this Mac, where ?views shows every view. Pointed at a build with the real family, it prints only counts.
import * as pw from 'playwright'
import sharp from 'sharp'
import { startServer } from '../server/server.mjs'
import { lend } from './lend.mjs'

const [urlIn, engine = 'chromium', size = '1440x900'] = process.argv.slice(2)
let server = null, url = urlIn
if (!url) { server = await startServer({ root: 'build/sample', port: +(process.env.PORT ?? 4331), stay: true }); url = `http://localhost:${process.env.PORT ?? 4331}/` }
const [width, height, touch] = size.split('x').map((x) => (x === 't' ? true : +x || x)), on = `${url}?views#/artifacts`
// Whoever opened a browser and is watching its memory can lend it.
const b = await (process.env.DEWEY_BROWSER ? pw[engine].connect(process.env.DEWEY_BROWSER) : pw[engine].launch()), bad = [], done = [], ok = (yes, what) => { (yes ? done : bad).push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
const fresh = async (more = {}) => { const p = await (await b.newContext({ viewport: { width, height }, hasTouch: !!touch, deviceScaleFactor: Number(process.env.DENSE ?? 2), ...more })).newPage(); if (!urlIn) await lend(p); p.setDefaultTimeout(9000); p.said = []; p.on('pageerror', (e) => p.said.push(e.message)); return p }
// It ends up large and on the screen, and not a speck where it set off from.
const big = (p) => p.evaluate(() => { const e = document.querySelector('.ar-stage > .ar-win, .ar-open .ar-ink'), r = e?.getBoundingClientRect(); return !!r && Math.max(r.width, r.height) > Math.min(innerWidth, innerHeight) * 0.45 && r.width > 60 && r.height > 30 && r.top < innerHeight * 0.6 && r.bottom > 40 })
// How many words on the wall are drawn on two lines.
const split = () => { let n = 0; for (const e of document.querySelectorAll('.ar-hung .dw-caption, .ar-hung .dw-small')) { const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let t; while ((t = w.nextNode())) for (const m of t.data.matchAll(/[^\s-]+/g)) { const r = document.createRange(); r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length); if (new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1) n++ } } return n }
// The middle of the frame, since a page can reach past it on every side.
const onIt = async (p) => { const r = await p.locator('.ar-stage > .ar-win').boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2) }
const W = (p, n) => p.waitForTimeout(n), hash = (p) => p.evaluate(() => location.hash)
const shut = (p) => p.waitForFunction(() => !document.querySelector('.ar-open'), null, { timeout: 3000 }).then(() => true, () => false)

try {
  const p = await fresh(); await p.goto(on); await p.waitForSelector('.ar-hung'); await W(p, 900)
  const wall = await p.evaluate(() => {
    const box = document.querySelector('.ar-wall').getBoundingClientRect(), out = { over: 0, wide: 0, soft: 0, small: 0, n: 0 }
    for (const l of document.querySelectorAll('.ar-line')) {
      let last = -1e9; for (const h of l.children) { const r = h.querySelector('.dw-print').getBoundingClientRect(); out.n++; if (r.left < last) out.over++; last = r.right; if (r.right > box.right + 1) out.wide++ }
    }
    for (const e of document.querySelectorAll('.ar-open *, .ar-wall *, .ar-years *')) if (e.childNodes.length && [...e.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 15) out.small++
    return out
  })
  ok(wall.n > 0 && !wall.over && !wall.wide && !wall.small, `the wall holds together (${JSON.stringify(wall)})`)
  if (!touch) { const list = await p.locator('.ar-years button').allInnerTexts(), years = list.map((x) => (x === 'Today' ? 2000 : +x)); ok(years.length > 1 && years.every((y, i) => !i || y < years[i - 1]), `the list of years goes back in order (${list})`) }
  if (!touch) { const edge = await p.evaluate(() => { const box = document.querySelector('.ar-wall').getBoundingClientRect(), rows = [...document.querySelectorAll('.ar-line')].slice(0, -1); let short = 0, low = 0, run = 0
    for (const l of rows) { const all = [...l.children]; if (box.right - all.at(-1).getBoundingClientRect().right > 1.5) short++; const ends = all.map((c) => [...c.querySelectorAll('.dw-print')].at(-1).getBoundingClientRect().bottom); if (Math.max(...ends) - Math.min(...ends) > 1) low++
      for (const c of all) { const h = [...c.querySelectorAll('.ar-hung button')]; for (let i = 1; i < h.length; i++) if (h[i].querySelector('.dw-print').getBoundingClientRect().top - h[i - 1].lastElementChild.getBoundingClientRect().bottom < 6) run++ } } return { short, low, run } })
    ok(!edge.low && !edge.run && (urlIn ? edge.short < 3 : !edge.short), `every row reaches the edge with its feet on one line, and no words touch the picture under them (${JSON.stringify(edge)})`) }
  ok(await p.evaluate(() => document.activeElement?.tagName) === 'H1', 'its title has the focus')
  ok(!(await p.evaluate(() => document.querySelector('.view-in').scrollWidth > innerWidth + 1)), 'nothing runs off the side')
  const first = p.locator('.ar-hung button').first(), id = await first.getAttribute('data-id'), depth = () => p.evaluate(() => document.querySelector('.view-in').scrollTop), was = await depth()
  await first.click(); await p.waitForSelector('.ar-open'); await W(p, 700)
  ok((await hash(p)).endsWith(`/${encodeURIComponent(id)}`) && await p.evaluate(() => document.activeElement?.tagName) === 'H2', 'a picture opens, with its title in focus and its own address'); ok(await big(p), 'and it’s as big as its frame')
  const tight = await p.evaluate(() => [...document.querySelectorAll('.ar-open button, .ar-open a')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.height < 43.5 || r.width < 24) }).length); ok(!tight, `everything to press in it is big enough (${tight})`)
  if (!touch) { for (const k of ['/', 'Meta+k']) { await p.keyboard.press(k); await W(p, 300) } ok(!await p.locator('.find.is-open').count(), 'Find Someone is put away under a picture, and so are its keys') }
  await p.keyboard.press('Escape'); ok(await shut(p) && !(await hash(p)).includes(encodeURIComponent(id)), 'Escape puts it back'); ok(await depth() === was, 'and the wall hasn’t moved'); ok(await first.evaluate((e) => e === document.activeElement), 'and what opened it has the focus')
  await p.goForward(); await p.waitForSelector('.ar-open'); await W(p, 500); await p.goBack(); ok(await shut(p), 'Forward opens it and Back closes it')
  await first.click(); await W(p, 500); const steps = await p.evaluate(() => history.length)
  for (let i = 0; i < 3; i++) { await p.keyboard.press('ArrowRight'); await W(p, 60) } await W(p, 500)
  ok(await hash(p) !== `#/artifacts/${id}` && await p.evaluate(() => history.length) === steps, 'the arrow keys go on, without filling Back'); ok(await p.locator('.ar-open .ar-held').count() <= 1, 'and only one is there'); ok(await big(p), 'as big as the first')
  // The keyboard, wherever a press has left the focus.
  const inside = () => p.evaluate(() => !!document.activeElement?.closest('.ar-open') && document.activeElement !== document.body); ok(await inside(), 'after the arrows the focus is still in it')
  const here = await hash(p)
  if (!touch) {
    await onIt(p); await W(p, 700); for (let i = 0; i < 40 && await hash(p) === here; i++) { await p.keyboard.press('ArrowRight'); await W(p, 60) }
    ok(await hash(p) !== here, 'after a press on the picture the arrows still get to the next one'); await W(p, 500)
    await p.locator('.ar-open .ar-words').click({ position: { x: 8, y: 8 } }); const a = await hash(p); await p.keyboard.press('ArrowLeft'); await W(p, 400); ok(await hash(p) !== a, 'and after a press on the words')
    await p.locator('.ar-open .ar-turns button').last().click(); await W(p, 400); const c = await hash(p); await p.keyboard.press('ArrowLeft'); await W(p, 400); ok(await hash(p) !== c, 'and after a press on an arrow')
  }
  const seen = new Set(); let left = 0; for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); if (!await inside()) left++; seen.add(await p.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent)) }
  ok(!left && seen.has('Close') && seen.has('Previous') && seen.has('Next'), `Tab goes around everything in it and never out (${left} out)`); await p.keyboard.press('Shift+Tab'); ok(await inside(), 'and backward')
  const who = p.locator('.ar-people button').first(); if (await who.count()) { await who.click(); await p.waitForSelector('.view .sheet h2'); await W(p, 500); await p.keyboard.press('Escape'); await W(p, 700); ok(await p.locator('.ar-open').count() === 1, 'somebody’s page opens over it and closes back to it'); ok(await inside(), 'with the focus back on who was pressed') }
  if (!touch && await who.count()) {
    const on = () => p.locator('.view .sheet h2').count(), pic = async () => (await hash(p)).split('?')[0], a = await pic(), n = await p.evaluate(() => history.length)
    await who.click(); await p.waitForSelector('.view .sheet h2'); await W(p, 500); await p.locator('.view .sheet .sheet-x').first().click(); await W(p, 700); ok(!await on() && await pic() === a && await p.locator('.ar-open').count() === 1, 'its × closes only that page')
    await who.click(); await p.waitForSelector('.view .sheet h2'); await W(p, 500); await p.locator('.ar-turns button').first().click(); await W(p, 900); ok(!await on() && await pic() !== a && await p.locator('.ar-open').count() === 1, 'an arrow closes that page and goes on to the next picture')
    await p.keyboard.press('Escape'); ok(await shut(p) && !/lent|\?/.test((await hash(p)).slice(11)), `and one Escape after that closes the picture (${await hash(p)})`); await p.locator('.ar-hung button').first().click(); await p.waitForSelector('.ar-open'); await W(p, 700)
  }
  await p.locator('.ar-open .ar-close').click({ clickCount: 2, delay: 20 }).catch(() => {}); ok(await shut(p) && /^#\/artifacts(\/photos|\/records)?$/.test(await hash(p)), `pressed twice, Close closes it once (${await hash(p)})`)
  if (!touch) ok(await p.evaluate(() => { const of = (s) => { const c = getComputedStyle(document.querySelector(s)); return [c.fontFamily, c.fontWeight].join() }, all = [...document.querySelectorAll('.ar-choices button')]; return of('.ar-choices button') === of('.views a') && all.every((e) => parseFloat(getComputedStyle(e, '::before').height) >= 44) }), 'its choices are in the same type as the views’ names, and tall enough to press')
  if (!touch) for (const s of ['Records', 'Photos', 'Everything']) { await p.locator('.ar-choices button', { hasText: s }).click(); await W(p, 250); ok(await p.locator('.ar-choices [aria-pressed=true]').innerText() === s, `${s} is picked`) }
  ok(!p.said.length, `no errors ${[...new Set(p.said)].join(' | ')}`); await p.context().close()

  // No word on the wall is ever broken in two.
  const g = await fresh(); await g.goto(on)
  for (const end of touch ? ['/photos', '/records'] : ['', '/photos', '/records']) { await g.goto(on + end); await g.reload(); await g.waitForSelector('.ar-hung'); await W(g, 600); const cut = await g.evaluate(split); ok(!cut, `${end.slice(1) || 'everything'}: every word is in one piece (${cut} broken)`) }
  if (!touch) { // The last of a tall record's words fade before the panel's edge, and at its end nothing is left under the fade.
    await g.setViewportSize({ width: 1280, height: 420 }); await g.goto(`${on}/${encodeURIComponent(id)}`); await g.waitForSelector('.ar-open h2'); await W(g, 900)
    const card = g.locator('.ar-open .ar-read'), many = await card.evaluate((e) => { const p = e.querySelector('p') ?? e.querySelector('h2'); for (let n = 0; n < 14; n++) { const q = p.cloneNode(true); q.className = 'dw-story'; q.textContent = 'The page goes on a little longer than the screen does here.'; p.after(q) } return e.scrollHeight - e.clientHeight })
    // How uneven the last ten pixels are, over the middle of the panel: words there would show.
    const edge = async (up, high) => { const r = await card.boundingBox(), { data, info } = await sharp(await g.screenshot({ clip: { x: r.x + 40, y: r.y + r.height - up - high, width: r.width - 80, height: high } })).greyscale().raw().toBuffer({ resolveWithObject: true }); let a = 255, b = 0; for (let i = 0; i < data.length; i += info.channels) { a = Math.min(a, data[i]); b = Math.max(b, data[i]) } return b - a }
    const seen = []; for (const y of [0, 9, 18, 27, 36]) { await card.evaluate((e, y) => { e.scrollTop = y }, y); await W(g, 60); seen.push(await edge(7, 5)) } ok(many > 60 && Math.max(...seen) < 24, `a tall record's words are gone before the panel's edge (${seen})`)
    const end = await card.evaluate((e) => { e.scrollTop = e.scrollHeight; const f = parseFloat(getComputedStyle(e).scrollPaddingBottom), w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let low = 0, n; while ((n = w.nextNode())) { const r = document.createRange(); r.selectNodeContents(n); low = Math.max(low, r.getBoundingClientRect().bottom) } return Math.round(low - (e.getBoundingClientRect().bottom - f)) }); ok(end <= 6, `and at its end the last line is clear of the fade (${end})`)
  }
  await g.context().close()

  const l = await fresh({ reducedMotion: 'reduce' }); await l.goto(`${on}/${encodeURIComponent(id)}`); await l.waitForSelector('.ar-open h2'); await W(l, 300); await l.locator('.ar-open .ar-close').click(); ok(await shut(l) && await l.locator('.ar-hung').count() > 0, 'a shared link opens the picture, and closing it leaves the wall')
  // Left while it's still loading, for the Tree and back, and reloaded on the way. Nothing it had planned to do may run without its wall.
  const q = await fresh()
  for (const ms of [0, 8, 16, 33, 60, 120, 250, 500]) {
    await q.goto(on); await q.reload({ waitUntil: 'commit' }); if (ms > 60) await q.waitForSelector('.view').catch(() => {}); await W(q, ms); await q.evaluate(() => { location.hash = '#/tree' }).catch(() => {}); await W(q, 250)
    await q.evaluate(() => { location.hash = '#/artifacts' }); await q.waitForSelector('.ar-hung'); await W(q, ms); await q.evaluate(() => { location.hash = '#/tree' }); await W(q, 120); await q.reload(); await q.waitForSelector('.view[data-view="tree"]'); await W(q, 120)
  }
  ok(!q.said.length, `left for the Tree mid-load and reloaded, it has nothing to complain about ${[...new Set(q.said)].join(' | ')}`); await q.context().close()
  if (!urlIn) {
    // The made-up family as it comes, with one picture nobody has dated.
    const s = await (await b.newContext({ viewport: { width, height }, hasTouch: !!touch })).newPage(); s.setDefaultTimeout(9000); const ids = () => s.evaluate(() => [...document.querySelectorAll('.ar-hung button')].map((e) => e.dataset.id)), choice = () => s.evaluate(() => [...document.querySelectorAll('.ar-choices, nav.pair')].filter((e) => e.getClientRects().length).length)
    await s.goto(`${on}/photos`); await s.waitForSelector('.ar-hung'); ok((await ids()).includes('merrow-bench') && !(await ids()).includes('merrow-harbour') && await choice() === 1, `one without a year isn’t on the wall (${await ids()})`)
    await s.goto(`${url}?views#/person/p4`); await s.reload(); ok(await s.waitForFunction(() => /harbor/i.test(document.querySelector('.sheet')?.innerHTML ?? ''), null, { timeout: 9000 }).then(() => true, () => false), 'and it’s on the page of whoever is in it'); await s.context().close()
    // Only one kind has a year: it opens on that, with no choice to make.
    for (const [gone, end] of [['photos', ''], ['records', '/records']]) {
      const c = await (await b.newContext({ viewport: { width, height }, hasTouch: !!touch })).newPage(); c.setDefaultTimeout(9000)
      await lend(c, (j) => { for (const all of [j.people, j.relatives]) for (const x of Array.isArray(all) ? all : Object.values(all ?? {})) x.pictures &&= x.pictures.map((y) => ((y.kind === 'Record') === (gone === 'records') ? { ...y, year: null } : y)); return j })
      await c.goto(on + end); await c.waitForSelector('.view h1'); ok(await c.waitForSelector('.ar-hung').then(() => true, () => false) && !await c.locator('.view', { hasText: 'Nothing here yet.' }).count() && await c.evaluate(() => ![...document.querySelectorAll('.ar-choices, nav.pair')].some((e) => e.getClientRects().length)), `with no dated ${gone} it opens on the others, and the choice is gone`); await c.context().close()
    }
    const m = await fresh(); await m.goto(`${on}/records/lent-20`); await m.locator('.ar-ways button', { hasText: 'Whole Page' }).click(); await W(m, 1100); ok(await big(m), 'Whole Page comes up large, at the top'); await m.locator('.ar-ways button', { hasText: 'Just This Part' }).click(); await W(m, 1100); ok(await big(m), 'and so does the part again')
    await m.goto(`${on}/records/lent-5`); await m.waitForSelector('.ar-open h2'); if (await m.locator('.ar-ways button', { hasText: 'Whole Page' }).count()) { await m.locator('.ar-ways button', { hasText: 'Whole Page' }).click(); await W(m, 1100); ok(await big(m), 'and from a strip') } await m.context().close()
    await l.goto(`${on}/records/lent-20`); const way = (t) => l.locator('.ar-ways button', { hasText: t }), frame = () => l.locator('.ar-stage > .ar-win').boundingBox(); await way('Whole Page').waitFor(); await W(l, 500); const part = await frame()
    ok(await l.locator('.ar-open .ar-band').count() === 1, 'a record opens on its page, with its line in gold'); await way('Whole Page').click(); await W(l, 500); const all = await frame()
    /* on a phone both are as wide as the screen */ ok(Math.max(Math.abs(all.width - part.width), Math.abs(all.height - part.height)) > 20 && await way('Just This Part').count() === 1, 'Whole Page shows all of it'); await way('Just This Part').click(); await W(l, 500); { const back = await frame(); ok(Math.abs(back.height - part.height) < 1 && Math.abs(back.width - part.width) < 1, 'and Just This Part goes back') }
  }
  await l.goto(`${on}/nothing-here`); await l.waitForSelector('.ar-hung'); ok(await shut(l), 'an address that means nothing shows the wall'); await l.context().close()
  if (!touch) {
    const k = await fresh({ reducedMotion: 'reduce' }); await k.goto(on); await k.waitForSelector('.ar-hung'); await W(k, 500)
    let hid = 0; for (let i = 0; i < 40; i++) { await k.keyboard.press('Tab'); hid += await k.evaluate(() => { const e = document.activeElement; if (!e?.closest('.ar-wall')) return 0; const r = e.querySelector('.dw-print').getBoundingClientRect(); return +(r.bottom < 90 || r.top > innerHeight - 98) }) } ok(!hid, `Tab never leaves a picture under the controls (${hid})`)
    const y = k.locator('.ar-years button').last(); if (await y.count()) { await y.focus(); await k.keyboard.press('Enter'); await W(k, 300); ok(await k.evaluate(() => !!document.activeElement?.closest('.ar-wall')), 'a year pressed by key goes to its first picture') }
    await k.locator('.ar-hung button').first().click(); await k.waitForSelector('.ar-open'); for (let i = 0; i < 12; i++) { await k.keyboard.press('ArrowRight'); await W(k, 150) } await k.keyboard.press('Escape'); await shut(k); await W(k, 200)
    ok(await k.evaluate(() => { const e = document.activeElement, r = e?.getBoundingClientRect(); return !!e?.closest('.ar-wall') && r.bottom > 0 && r.top < innerHeight }), 'closed far from where it opened, the wall shows the one you were on'); await k.context().close()
  }
  if (touch && !urlIn) {
    const r = await fresh(); await r.goto(`${on}/records`); await r.waitForSelector('.ar-hung'); await W(r, 500); const ids = await r.evaluate(() => [...document.querySelectorAll('.ar-line')].slice(0, 2).map((l) => [...l.querySelectorAll('[data-id]')].map((e) => e.dataset.id).join())); ok(ids.join(' ') === 'lent-20 lent-5', `records open on the ones picked for it, one to a row (${ids.join(' ')})`)
    await r.locator('[data-id="lent-20"]').click(); await r.waitForSelector('.ar-open h2'); await W(r, 700); ok(await big(r), 'one that showed only a part opens whole'); await r.locator('.ar-open .ar-close').click(); ok(await shut(r), 'and closes'); await r.context().close()
    const s = await fresh({ viewport: { width: 844, height: 390 }, isMobile: engine === 'chromium' || undefined }); await s.goto(`${on}/${encodeURIComponent(id)}`); await s.waitForSelector('.ar-open h2'); await W(s, 800); if (await s.evaluate(() => matchMedia('(pointer: coarse)').matches)) { const e = await s.evaluate(() => ({ row: getComputedStyle(document.querySelector('.row')).visibility, stage: document.querySelector('.ar-stage')?.clientHeight })); ok(e.row === 'hidden' && e.stage === 366, `held sideways a photo has the whole screen (${JSON.stringify(e)})`) } await s.context().close()
  }
  if (touch) { // Every frame of an opening, from the wall to its place: it's never gone, never smaller than where it began or ends, and it lands where it stays.
    const t = await fresh(); await t.goto(on)
    for (const end of ['/photos', '/records']) {
      await t.goto(on + end); await t.reload(); await t.waitForSelector('.ar-hung'); await W(t, 600)
      const all = await t.evaluate(() => [...document.querySelectorAll('.ar-hung button')].filter((e) => !e.matches('[data-part]') && !e.querySelector('[data-part]')).slice(0, 4).map((e) => e.dataset.id ?? e.closest('[data-id]').dataset.id))
      for (const [n, one] of all.entries()) {
        const film = await t.evaluate((one) => new Promise((done) => {
          const it = document.querySelector(`.ar-wall [data-id="${CSS.escape(one)}"]`), press = it.matches('button') ? it : it.querySelector('button') ?? it; it.scrollIntoView({ block: 'center' })
          const from = it.querySelector('.ar-glass-in').getBoundingClientRect(), shots = []; let t0 = 0
          const box = (e) => { const r = e.getBoundingClientRect(); return [r.width, r.height, r.left, r.top].map(Math.round) }
          const look = (at) => {
            t0 ||= at; const fly = document.querySelector('.ar-flying'), e = document.querySelector('.ar-stage > .ar-win, .ar-open .ar-ink')
            shots.push(fly && getComputedStyle(fly).display !== 'none' ? ['flies', ...box(fly)] : e && getComputedStyle(e).visibility === 'visible' ? ['there', ...box(e)] : ['gone', 0, 0, 0, 0])
            if (at - t0 < 1300) requestAnimationFrame(look); else done({ from: [from.width, from.height].map(Math.round), shots })
          }
          press.click(); requestAnimationFrame(look)
        }), one)
        const { from, shots } = film, flown = shots.filter((x) => x[0] === 'flies'), last = shots.at(-1), first = shots.findIndex((x) => x[0] !== 'gone'), lands = flown.at(-1) ?? [], least = [0, 1].map((k) => Math.min(from[k], last[k + 1]) * 0.94 - 2)
        const small = shots.slice(first).filter((x) => x[0] === 'gone' || x[1] < least[0] || x[2] < least[1]).length, near = [1, 2, 3, 4].every((k) => Math.abs(lands[k] - last[k]) <= 6)
        ok(first <= 2 && flown.length > 3 && !small && near && last[0] === 'there', `${end.slice(1)} ${n + 1} grows from the wall into its place (${flown.length} frames in the air, ${small} too small or gone, from ${from} to ${last.slice(1)}, landing at ${lands.slice(1)})`)
        await t.evaluate(() => document.querySelector('.ar-open .ar-close').click()); await shut(t); await W(t, 300)
      }
    }
    ok(!t.said.length, `opening made no errors ${t.said.join(' | ')}`); await t.context().close()
  }
  if (touch) { // The phone turns while a picture is on its way. It's there at its new size at once, or gone, and never lands where its place used to be.
    const t = await fresh(), put = () => t.evaluate(() => { const e = document.querySelector('.ar-stage > .ar-win, .ar-open .ar-ink'), r = e?.getBoundingClientRect(), fly = document.querySelector('.ar-flying'); return { flies: !!fly && getComputedStyle(fly).display !== 'none', shown: !!e && getComputedStyle(e).visibility === 'visible', moving: document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.target?.matches?.('.ar-flying, .ar-flying img, .ar-win, .ar-held')).length, w: Math.round(r?.width ?? 0), h: Math.round(r?.height ?? 0), l: Math.round(r?.left ?? 0), t: Math.round(r?.top ?? 0) } })
    const sizes = [{ width: height, height: width }, { width, height }], frames = () => t.evaluate(() => new Promise((ok) => { let n = 4; const f = () => (n-- ? requestAnimationFrame(f) : ok()); f() }))
    for (const [what, end] of [['a photo', '/photos'], ['a record', '/records']]) for (const [from, to] of [sizes.toReversed(), sizes]) {
      await t.setViewportSize(from); await t.goto(on + end); await t.reload(); await t.waitForSelector('.ar-hung'); await W(t, 600); const at = `${what}, turned ${to.width > to.height ? 'sideways' : 'upright'}`
      // Pressed in the page, and turned while the flight is held near its start, so a slow run can't miss it.
      const hold = () => t.evaluate(() => new Promise((ok) => { let n = 0; const f = () => { const all = document.getAnimations().filter((a) => a.effect?.target?.matches?.('.ar-flying, .ar-flying img, .ar-win, .ar-held')); if (all.length || ++n > 60) { for (const a of all) { a.pause(); a.currentTime = 60 } ok(all.length) } else requestAnimationFrame(f) }; f() }))
      await t.evaluate(() => { const e = [...document.querySelectorAll('.ar-hung button')].find((e) => !e.matches('[data-part]') && !e.querySelector('[data-part]')) /* one that shows only a part of its page fades, and never flies */; e.scrollIntoView({ block: 'center' }); e.click() })
      const n = await hold(); await t.setViewportSize(to); await frames(); const now = await put(); await W(t, 900); const then = await put()
      ok(n > 0 && !now.flies && now.shown && !now.moving && now.w === then.w && now.h === then.h && now.l === then.l && now.t === then.t && await big(t), `${at} on its way in, it's there at its new size (${JSON.stringify([n, now, then])})`)
      await t.setViewportSize(from); await W(t, 900); await t.evaluate(() => document.querySelector('.ar-open .ar-close').click()); const m = await hold(); await t.setViewportSize(to); await W(t, 150)
      ok(m > 0 && !await t.locator('.ar-open').count() && await t.evaluate(() => { const e = document.activeElement, r = e?.querySelector('.dw-print')?.getBoundingClientRect(); return !!r && getComputedStyle(e.querySelector('.dw-print')).visibility === 'visible' && r.bottom > 0 && r.top < innerHeight }), `${at} on its way out, it's back on the wall and in sight (${m})`)
    }
    ok(!t.said.length, `turning made no errors ${t.said.join(' | ')}`); await t.context().close()
  }
  if (touch) { // a finger, since a mouse never pulls the words
    const t = await fresh(); await t.goto(`${on}/${encodeURIComponent(id)}`); await t.waitForSelector('.ar-open h2'); await W(t, 900)
    const pull = (from) => t.evaluate(async (from) => { const e = document.querySelector('.ar-scroll'); e.scrollTop = from; await new Promise((ok) => setTimeout(ok, 60)); const say = (k, y) => e.dispatchEvent(new PointerEvent(k, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: 180, clientY: y })); say('pointerdown', 300); for (let y = 310; y < 700; y += 30) { say('pointermove', y); await new Promise((ok) => setTimeout(ok, 16)) } say('pointerup', 700); return e.scrollTop }, from)
    await t.evaluate(() => { document.querySelector('.ar-scroll > :last-child').style.paddingBottom = '900px' }); const at = await pull(200); await W(t, 700); ok(at > 0 && await t.locator('.ar-open').count() === 1, `partway down, a finger scrolls the words and the sheet stays (${at})`)
    await pull(0); ok(await shut(t), 'from its top, a pull down closes it'); await t.context().close()
  }
  const n = await fresh(); await n.route(/\/img\//, (r) => r.abort()); await n.goto(on); await n.waitForSelector('.ar-no-shot'); ok(true, 'a picture that doesn’t load says so'); await n.locator('.ar-hung button').first().click(); await n.waitForSelector('.ar-open h2'); ok(!n.said.length, 'and still opens to its words'); await n.context().close()
} catch (e) { ok(false, `stopped: ${urlIn ? e.message.split('\n')[0] : e.message.slice(0, 1500)}`) } finally { await b.close(); await server?.close?.() }
console.log(`${engine} ${size}: ${done.length} ok, ${bad.length} not`); process.exit(bad.length ? 1 : 0)
