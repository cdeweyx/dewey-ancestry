// The Story as a film: node tests/film.mjs [site folder] [chromium|webkit]
// It's scrolled the way a finger does it, and everything is measured before the page's own code hears of it, since an iPhone moves the page first and tells it after. The words of a line
// have to be where they were on the last frame, there has to be a picture between two lines, and nothing may lie over the words. Then the keys, a link to a line, less motion, and what's read aloud.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'

const [root = 'build/sample-film', engine = 'chromium'] = process.argv.slice(2), port = +(process.env.PORT ?? 4357), server = await startServer({ root, port, stay: true }), url = `http://localhost:${port}/`
const folder = readdirSync(path.join(root, 'parts')).map((x) => path.join(root, 'parts', x, 'story.json')).find((x) => existsSync(x)), film = JSON.parse(readFileSync(folder, 'utf8')), long = film.shots.flatMap((s) => s.says.map((x) => x.long ?? 1)), spots = [0]
for (const l of long) spots.push(spots.at(-1) + l)
const b = await pw[engine].launch(engine === 'chromium' ? { channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu'] } : {}), bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }, few = (all) => `${all.slice(0, 5).join(', ')}${all.length > 5 ? ` and ${all.length - 5} more` : ''}`

const look = async ({ long, spots }) => {
  const box = document.querySelector('.v-summary'), stage = document.querySelector('.su-x-stage'), lines = [...document.querySelectorAll('.su-x-line')], side = document.querySelector('.su-x-side'), next = () => new Promise((d) => requestAnimationFrame(d)), top = box.getBoundingClientRect().top, H = box.clientHeight
  const was = new Map(), shook = new Set(), back = new Set(), empty = [], over = new Set(), out = [], tops = []; let frames = 0, seen = 0, off = 0
  const see = (n) => {
    frames++; off = Math.max(off, Math.abs(stage.getBoundingClientRect().top - top))
    lines.forEach((l, k) => { if (+l.style.opacity < .08) return; seen++; const y = l.getBoundingClientRect().top - top; if (was.has(k) && Math.abs(was.get(k) - y) > 1.5) shook.add(`${k + 1} by ${Math.round(y - was.get(k))}px`); was.set(k, y) })
    tops.push(side.getBoundingClientRect().top); const [a, b, c] = tops.slice(-3); if (c !== undefined && (b - a) * (c - b) < 0 && Math.min(Math.abs(b - a), Math.abs(c - b)) > 4) back.add(n)
  }
  for (const way of [1, -1]) for (let q = 0; q < long.length; q++) {
    const i = way > 0 ? q : long.length - 1 - q
    for (let n = 0; n <= 14; n++) { const t = Math.min(1, Math.max(0, n / 14 + (n > 0 && n < 13 ? .02 * Math.sin(n * 2.1) : 0))); box.scrollTop = (way > 0 ? spots[i] + long[i] * t : spots[i + 1] - long[i] * t) * H; see(i + 1); await next() }
  }
  const settle = async (y) => { box.scrollTop = y * H; for (let n = 0; n < 24; n++) await next() }, words = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect() }
  for (let i = 0; i < long.length; i++) {
    if (i) { await settle(spots[i]); if (getComputedStyle(document.querySelector('.su-x-lines')).visibility !== 'visible' && ![...document.querySelectorAll('.su-x-layer')].some((l) => +l.style.opacity > .3)) empty.push(i) }
    await settle(spots[i] + long[i] * .62); const said = [lines[i], side].filter((e) => e.textContent).map(words), l = said[0]
    if (+lines[i].style.opacity < .9 || l.top < top || l.bottom > top + H || l.left < 0 || l.right > innerWidth) out.push(i + 1)
    for (const e of document.querySelectorAll('.su-x-whole, .su-x-layer figcaption, .su-x-note, .su-next')) { const layer = e.closest('.su-x-layer'); if (layer && +layer.style.opacity < .5) continue; const r = e.getBoundingClientRect(); if (r.height && said.some((w) => Math.min(r.right, w.right) - Math.max(r.left, w.left) > 1 && Math.min(r.bottom, w.bottom) - Math.max(r.top, w.top) > 1)) over.add(`${e.className || e.tagName.toLowerCase()} at ${i + 1}`) }
  }
  return { shook: [...shook], back: [...back], over: [...over], empty, out, frames, seen, off }
}
const open = async (w, h, touch, less, hash = '#/summary') => {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, reducedMotion: less ? 'reduce' : 'no-preference', ...(touch && engine === 'chromium' ? { isMobile: true } : {}) }), p = await c.newPage()
  p.on('pageerror', (e) => /ResizeObserver loop/.test(e.message) || ok(false, e.message)); await p.route('**/visit', (r) => r.fulfill({ status: 204 }))
  await p.goto(`${url}?views${hash}`); await p.waitForSelector('.su-x-film'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1200); return p
}
const said = (p) => p.evaluate(() => document.querySelector('.su-x-line[data-on]')?.textContent), firsts = film.shots.flatMap((s) => s.says.map((x) => x.t.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').slice(0, 14))), is = (t, n) => !!t && t.replace(/\s/g, ' ').startsWith(firsts[n])

await Promise.all([[390, 664, true], [375, 553, true], [1280, 800]].map(async ([w, h, touch]) => {
  const p = await open(w, h, touch), at = `${w}x${h}`, r = await p.evaluate(look, { long, spots })
  ok(r.seen > r.frames / 3 && r.off < 1, `the stage holds still, ${at}: ${r.frames} frames, words seen ${r.seen} times, off by ${r.off}px at most`)
  ok(!r.shook.length, `every line's words hold still, ${at}: ${few(r.shook) || 'all of them'}`)
  ok(!r.back.length, `the small label never jumps back, ${at}: ${few(r.back) || 'it never does'}`)
  ok(!r.empty.length, `there's always a picture between two lines, ${at}: ${r.empty.length ? `nothing after ${few(r.empty)}` : 'always'}`)
  ok(!r.out.length, `every line is on the screen, ${at}: ${r.out.length ? `not ${few(r.out)}` : 'all of them'}`)
  ok(!r.over.length, `nothing lies over the words, ${at}: ${few(r.over) || 'nothing'}`)
  await p.context().close()
}))
{
  // A scene's pictures are unpacked before it comes in. Unpacked in the frame they're first drawn, they hold a phone up.
  const p = await open(390, 664, true), r = await p.evaluate(async ({ all }) => {
    const box = document.querySelector('.v-summary'), asked = new Set(), own = HTMLImageElement.prototype.decode, layers = [...document.querySelectorAll('.su-x-layer')], late = new Set(); let seen = 0
    HTMLImageElement.prototype.decode = function () { asked.add(this); return own.call(this) }
    for (let y = 0; y <= all; y += .12) { box.scrollTop = y * box.clientHeight; await new Promise((d) => requestAnimationFrame(d)); layers.forEach((l, k) => { if (k > 2 && +l.style.opacity > 0) for (const i of l.querySelectorAll('img')) { seen++; if (!asked.has(i)) late.add(k + 1) } }) }
    return { late: [...late], seen }
  }, { all: spots.at(-1) })
  ok(r.seen && !r.late.length, `every scene's pictures are ready before it comes in: ${r.late.length ? `not ${few(r.late)}` : 'all of them'}`); await p.context().close()
}
{
  const p = await open(1280, 800); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(2600); ok(is(await said(p), 1), 'the down key plays to the next line'); await p.keyboard.press('ArrowUp'); await p.waitForTimeout(2600); ok(is(await said(p), 0), 'and the up key goes back')
  await p.keyboard.press('End'); await p.waitForTimeout(900); ok(is(await said(p), long.length - 1), 'End goes to the last line')
  const whole = film.shots.find((s) => s.pic && film.pics[s.pic].id)?.at; await p.goto(`${url}?views#/summary/${whole}`); await p.waitForTimeout(1500); ok(is(await said(p), film.shots.slice(0, film.shots.findIndex((s) => s.at === whole)).reduce((n, s) => n + s.says.length, 0)), `a link to ${whole} opens there`)
  await p.click('.su-x-whole'); await p.waitForTimeout(700); ok(await p.evaluate(() => !!document.querySelector('dialog[open], [role=dialog]')), 'the whole page opens from it'); await p.keyboard.press('Escape'); await p.waitForTimeout(500); ok(await p.evaluate(() => !document.querySelector('dialog[open]') && !!document.querySelector('.su-x-film')), 'and Escape comes back to the film')
  const heard = await p.evaluate(() => { const hid = (e) => !!e.closest('[aria-hidden=true]') || getComputedStyle(e).display === 'none' || getComputedStyle(e).visibility === 'hidden'; return { h1: [...document.querySelectorAll('.su-x-film h1')].map((h) => h.textContent), lines: [...document.querySelectorAll('.su-x-line')].filter((l) => !hid(l)).length, places: [...document.querySelectorAll('.su-x-said section[aria-label]')].length, bare: [...document.querySelectorAll('.su-x-film button')].filter((x) => !(x.getAttribute('aria-label') || x.textContent.trim())).length } })
  ok(heard.h1.length === 1 && heard.h1[0] && heard.lines === long.length && heard.places > 2 && !heard.bare, `read aloud, it has one title, all ${long.length} lines in order, where they are, and a name on every button`); await p.context().close()
}
{
  const p = await open(390, 664, true, true), H = await p.evaluate(() => document.querySelector('.v-summary').clientHeight), at = async (y) => { await p.evaluate((y) => { document.querySelector('.v-summary').scrollTop = y }, y); await p.waitForTimeout(350); return p.evaluate(() => [...document.querySelectorAll('.su-x-layer, .su-x-still')].filter((e) => +e.style.opacity > 0).map((e) => `${e.dataset.shot ?? e.dataset.still} ${e.style.transform} ${[...e.querySelectorAll('.su-x-sheet, .su-x-photo-in')].map((x) => x.style.transform)}`).join('|')) }
  const i = 11, a = await at((spots[i] + .3) * H), c = await at((spots[i] + .8) * H); ok(a && a === c, 'with less motion a line has one picture, and it stays put while the page is scrolled'); ok(is(await said(p), i), 'and its words are there'); await p.context().close()
}
// In a small window no words sit under a button, run off the top or lie on each other, on any line.
const under = async () => {
  const wait = (n) => new Promise((d) => setTimeout(d, n)), box = document.querySelector('.v-summary'), n = document.querySelectorAll('.su-x-line').length, bad = new Map(), say = (what, i) => bad.set(what, bad.get(what) ?? i + 1)
  const words = (e) => { const out = [], t = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); while (t.nextNode()) { const r = document.createRange(); r.selectNodeContents(t.currentNode); out.push(...r.getClientRects()) } return out }
  const shows = (e) => { let o = 1; for (let x = e; x && x !== box; x = x.parentElement) o *= +getComputedStyle(x).opacity; return o > .3 && e.checkVisibility({ visibilityProperty: true }) }, meet = (a, c) => Math.min(a.right, c.right) - Math.max(a.left, c.left) > 1 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 2
  for (let i = 0; i < n; i++) {
    if (i) dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); await wait(100)
    const press = [...document.querySelectorAll('button, .dw-bar')].filter((e) => !e.closest('.su-x-line') && e.checkVisibility({ visibilityProperty: true, opacityProperty: true })).map((e) => [e, e.getBoundingClientRect()])
    for (const e of [...document.querySelectorAll('.su-x-last, .su-x-item, .su-x-note, .su-x-layer figcaption, .su-x-line[data-on], .su-x-side')].filter(shows)) for (const r of words(e)) {
      const what = e.classList[0] ?? 'a caption'; if (r.top < 0 || r.bottom > innerHeight) say(`${what} off the screen`, i)
      for (const [q, c] of press) if (meet(r, c)) say(`${what} under ${q.getAttribute('aria-label') || q.textContent.slice(0, 20)}`, i)
    }
    const names = [...document.querySelectorAll('.su-x-last')].filter(shows).map(words); names.forEach((a, k) => names.slice(k + 1).forEach((c) => { if (a.some((x) => c.some((y) => meet(x, y)))) say('two names on each other', i) }))
  }
  return [...bad].map(([what, i]) => `${what} on line ${i}`)
}
for (const some of [[[1280, 720], [1024, 600], [900, 500]], [[844, 390], [844, 390, true], [800, 560]]]) await Promise.all(some.map(async ([w, h, touch]) => { const p = await open(w, h, touch, true), r = await p.evaluate(under); ok(!r.length, `no words are under a button, ${w}x${h}${touch ? ' by touch' : ''}: ${few(r) || 'none'}`); await p.context().close() }))
// What a shot asks for: a photo that opens to all of it once its names have gone, a road drawn a leg at a time, and a button that says what it opens.
const first = (k) => film.shots.slice(0, k).reduce((n, s) => n + s.says.length, 0), shotOf = (yes) => film.shots.findIndex(yes), opener = shotOf((s) => s.opens), endOf = first(opener) + film.shots[opener].says.length - 1
const opened = (k) => {
  const l = document.querySelector(`[data-shot='${k}']`), q = (c) => l.querySelector(c), p = q('.su-x-photo'), r = p.getBoundingClientRect(), up = l.closest('.su-x-stage').getBoundingClientRect(), img = q('.su-x-photo-in'), mid = (e, end) => { const m = e.getScreenCTM(), at = e.getPointAtLength(end ? e.getTotalLength() : 0); return at.x * m.a + m.e }
  const drops = [...l.querySelectorAll('.su-x-drop path')].map((e) => mid(e, false)), off = Math.max(...[...l.querySelectorAll('.su-x-tree path')].map((e) => Math.min(...drops.map((x) => Math.abs(x - mid(e, true))))))
  return { w: p.offsetWidth, h: p.offsetHeight, names: +q('.su-x-tree').style.opacity, shape: img.naturalWidth / img.naturalHeight, off, inside: r.left >= up.left - 1 && r.right <= up.right + 1 && r.top >= up.top - 1 && r.bottom <= up.bottom + 1 }
}
await Promise.all([[1280, 800], [390, 664, true]].map(async ([w, h, touch]) => {
  const p = await open(w, h, touch), at = `${w}x${h}`, to = async (i, f) => { await p.evaluate((y) => { const v = document.querySelector('.v-summary'); v.scrollTop = y * v.clientHeight }, spots[i] + long[i] * f); await p.waitForTimeout(700); return p.evaluate(opened, opener) }
  const same = (a, c) => Math.abs(a.w - c.w) < 2 && Math.abs(a.h - c.h) < 2 && Math.abs(a.names - c.names) < .02, all = (x) => x.names < .01 && Math.abs(x.w / x.h - x.shape) < .01 && x.inside, cut = (x) => x.names > .99 && x.w / x.h > x.shape * 1.2 && x.off < 2
  // The photo may have lines before the one it opens in, or none: the closing photo of a film can say one thing
  const shut = await to(endOf, .2), before = endOf > first(opener) ? await to(endOf - 1, .62) : shut, half = await to(endOf, .38), end = await to(endOf, 1)
  ok(cut(before) && cut(shut) && same(before, shut), `the last names stand over part of the photo until they go, ${at}`)
  ok(half.names < .1 && half.h < shut.h + (end.h - shut.h) * .35, `they've gone before it opens far, ${at}: ${half.names.toFixed(2)} of them left`)
  ok(all(end) && end.h > shut.h * 1.05, `then it opens to the whole picture, ${at}: ${shut.w}x${shut.h} to ${end.w}x${end.h}`)
  await to(endOf - 1, .62); const back = await to(endOf, .2), again = await to(endOf, 1); ok(same(back, shut) && cut(back) && same(again, end), `a line back and forward again, it shuts and opens the same, ${at}`)
  // The window changes size while it's open
  await p.setViewportSize({ width: w - 12, height: h - 60 }); await p.waitForTimeout(500); const less = await to(endOf, 1); await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(500); const shut2 = await to(endOf, .2)
  ok(all(less) && same(shut2, shut) && cut(shut2), `a window that changes size while it's open leaves the names over the right heads, ${at}: off by ${shut2.off.toFixed(1)}px`)
  // Away part way through, and back
  await to(endOf, .45); const part = await p.evaluate(opened, opener); await p.locator('nav.dw-bar button, nav.dw-bar a').filter({ hasText: /^(Overview|Map)$/ }).filter({ visible: true }).first().click(); await p.waitForFunction(() => !document.querySelector('.su-x-film')); await p.waitForTimeout(400); await p.goBack(); await p.waitForSelector('.su-x-film'); await p.waitForTimeout(1500)
  const there = await p.evaluate(opened, opener), done = await to(endOf, 1); ok(is(await said(p), endOf) && same(part, there) && part.h > shut.h && part.h < end.h && same(done, end), `left part way and come back to, it's as far open as it was, and opens the rest of the way, ${at}`); await p.context().close()
  const q = await open(w, h, touch, true, `#/summary/${film.shots[opener].at}/${film.shots[opener].says.length}`), at1 = await q.evaluate(opened, opener); ok(all(at1) && same(at1, end), `with less motion the whole picture is there at once, ${at}`); await q.context().close()
}))
{
  // The dots and names on the map's lines, as they're drawn: a line that's begun has a dot, and a place has its name once the line is there. Lines from earlier that are lit again don't count.
  const k = shotOf((s) => s.says.some((x) => film.lines.filter((l) => l.over && x.draw?.includes(l.id)).length > 1)), i = first(k), legs = film.shots[k].says[0].draw.map((id) => film.lines.find((l) => l.id === id)), lit = (film.shots[k].says[0].bright ?? []).filter((id) => !legs.some((l) => l.id === id)).length, p = await open(390, 664, true)
  await p.evaluate(() => { const c = CanvasRenderingContext2D.prototype, clear = c.clearRect, write = c.fillText, arc = c.arc; window.__names = []; window.__dots = 0; c.clearRect = function (...a) { if (this.canvas.matches('.su-x-lines')) { window.__names = []; window.__dots = 0 } return clear.apply(this, a) }; c.fillText = function (...a) { if (this.canvas.matches('.su-x-lines') && this.globalAlpha > .9) window.__names.push(a[0]); return write.apply(this, a) }; c.arc = function (...a) { if (this.canvas.matches('.su-x-lines') && this.globalAlpha > .5) window.__dots++; return arc.apply(this, a) } })
  const see = async (f) => { await p.evaluate((y) => { const v = document.querySelector('.v-summary'); v.scrollTop = y * v.clientHeight }, spots[i] + long[i] * f); await p.waitForTimeout(700); return p.evaluate((lit) => ({ names: window.__names, begun: window.__dots / 4 - lit }), lit) }
  const [a, c] = legs.map((l) => l.ends[1]), [one, two] = legs.map((l) => l.over), has = (x, ...y) => [a, c].every((n) => x.names.includes(n) === y.includes(n))
  const going = await see((one[0] + one[1]) / 2), rest = [await see(one[1] + .01), await see(two[0] - .01)], on = await see((two[0] + two[1]) / 2), end = await see(.62)
  ok(going.begun === 1 && has(going), 'a road starts with its first leg'); ok(rest.every((x) => x.begun === 1 && has(x, a)), 'it rests at the first place, with only that name there'); ok(on.begun === 2 && has(on, a), 'then the next leg sets out from there'); ok(end.begun === 2 && has(end, a, c), 'and by the end of the line it has come to both')
  const buttons = film.shots.filter((s) => s.kind === 'paper' && film.pics[s.pic].id), says = []; for (const s of buttons) { await p.goto(`${url}?views#/summary/${s.at}`); await p.waitForTimeout(1300); says.push(await p.locator('.su-x-whole').innerText()) }
  ok(buttons.some((s) => s.press) && buttons.some((s) => !s.press) && buttons.every((s, n) => says[n] === (s.press ?? 'See the Whole Page')), `the button under a page says what the film tells it to: ${says.join(', ')}`); await p.context().close()
}
// A family photo stands clear of the bar in any window, cut or open.
{
  const at = film.shots.flatMap((s, k) => (s.tree ? s.says.map((_, n) => [k, first(k) + n]) : [])), SIZES = [[1280, 720], [1366, 650], [1024, 600], [844, 390, true], [844, 390], [900, 500], [667, 375, true], [1280, 480], [1100, 540], [800, 560], [390, 844, true], [375, 553, true], [844, 331, true]], under = [], over = [], small = film.shots.flatMap((s, k) => (s.cap && s.caption ? [[k, first(k)]] : []))
  const one = async ([w, h, touch]) => {
    const p = await open(w, h, touch, true); for (const [k, i] of at) {
      await p.evaluate((y) => { const v = document.querySelector('.v-summary'); v.scrollTop = y * v.clientHeight }, spots[i] + long[i] * .62); await p.waitForTimeout(250)
      const by = await p.evaluate((k) => { const l = document.querySelector(`[data-shot='${k}']`), r = l.querySelector('.su-x-photo').getBoundingClientRect(), bar = [...document.querySelectorAll('nav.dw-bar')].filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true })).map((e) => e.getBoundingClientRect()); return !bar.length || +l.style.opacity < .9 || r.height < 60 ? 'not there' : Math.round(Math.max(...bar.map((c) => (Math.min(r.right, c.right) > Math.max(r.left, c.left) ? Math.min(r.bottom, c.bottom) - Math.max(r.top, c.top) : 0)))) }, k)
      if (by === 'not there' || by > 0) under.push(`${w}x${h} line ${i + 1}: ${by}`)
    }
    for (const [k, i] of small) {
      await p.evaluate((y) => { const v = document.querySelector('.v-summary'); v.scrollTop = y * v.clientHeight }, spots[i] + long[i] * .62); await p.waitForTimeout(250)
      const by = await p.evaluate((k) => { const l = document.querySelector(`[data-shot='${k}']`); return +l.style.opacity < .9 ? 999 : Math.round(l.querySelector('.su-x-photo').getBoundingClientRect().bottom - l.querySelector('figcaption').getBoundingClientRect().top) }, k); if (by > 0) over.push(`${w}x${h} line ${i + 1}: ${by}`)
    } await p.context().close()
  }
  for (let n = 0; n < SIZES.length; n += 3) await Promise.all(SIZES.slice(n, n + 3).map(one))
  ok(at.length > 3 && !under.length, `a family photo is never under the bar, at ${SIZES.length} sizes: ${few(under) || 'never'}`); ok(small.length > 1 && !over.length, `a small photo's caption is under it, never over a face: ${few(over) || 'never'}`)
}
// Full Screen, for a TV: the same line, nothing else on the page, the keys and the bar move it, and leaving is on the line it got to.
{
  const p = await open(1920, 1080), n = 11, count = () => p.locator('.su-count').innerText(); await p.evaluate((y) => { const v = document.querySelector('.v-summary'); v.scrollTop = y * v.clientHeight }, spots[n] + .6); await p.waitForTimeout(900)
  await p.locator('.su-present').click(); await p.waitForSelector('.su-keys'); await p.waitForTimeout(1200); ok(is(await said(p), n) && await count() === `${n + 1} of ${long.length}`, `Full Screen opens on the line it's pressed on (${await count()})`)
  const left = await p.evaluate(() => [...document.querySelectorAll('nav.dw-bar, .find-open, .su-present, .su-next')].filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true })).map((e) => e.className)); ok(!left.length, `nothing else is on the page there (${left})`)
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(2600); await p.locator('.su-keys [aria-label="Next"]').click(); await p.waitForTimeout(2600); ok(is(await said(p), n + 2), `the arrow key and Next each go on one line (${await count()})`)
  const r = await p.evaluate(under); ok(!r.length, `no words are under its buttons: ${few(r) || 'none'}`); await p.keyboard.press('Home'); await p.waitForTimeout(900)
  await p.locator('[aria-label="Leave Full Screen"]').click(); await p.waitForSelector('.su-keys', { state: 'detached' }); await p.waitForTimeout(1200); ok(is(await said(p), 0) && await p.locator('.su-present').isVisible(), 'and leaving is on the line it got to'); await p.context().close()
}
// Pressed while the page is still settling from a scroll, Full Screen is on the line that's there, and so is leaving it, by its button or by the browser's own way out.
await Promise.all([0, 120, 500, 900].map(async (ms) => {
  const p = await open(1280, 800), n = 11, m = 14, to = (i, q, ms) => p.evaluate(async ({ y, q, ms }) => {
    const v = document.querySelector('.v-summary'), a = v.scrollTop, b = y * v.clientHeight; for (let k = 1; k <= 12; k++) { v.scrollTop = a + (b - a) * k / 12; await new Promise((d) => requestAnimationFrame(d)) }
    if (ms) await new Promise((d) => setTimeout(d, ms)); if (q) document.querySelector(q).click(); else if (document.fullscreenElement) await document.exitFullscreen(); else document.querySelector('[aria-label="Leave Full Screen"]').click()
  }, { y: spots[i] + .6, q, ms })
  await to(n, '.su-present', ms); await p.waitForSelector('.su-keys'); await p.waitForTimeout(1200); const on = await p.locator('.su-count').innerText(); ok(is(await said(p), n) && on === `${n + 1} of ${long.length}`, `Full Screen pressed ${ms} ms after a scroll opens on the line that's there (${on})`)
  await to(m, ms === 120 ? null : '[aria-label="Leave Full Screen"]', ms); await p.waitForSelector('.su-keys', { state: 'detached' }); await p.waitForTimeout(1200); ok(is(await said(p), m), `and left ${ms} ms after a scroll, it's still on its line`); await p.context().close()
}))
// Part way through, then away and back. It leaves the moment the address says the line, since one more small scroll after that used to hide a lost place.
await Promise.all([[1280, 800], [390, 664, true]].map(async ([w, h, touch]) => {
  const p = await open(w, h, touch), at = `${w}x${h}`, i = 11, named = film.shots.flatMap((s) => s.says).findIndex((x, n) => n && /\]\(p/.test(x.t)), here = () => p.evaluate(() => location.hash), words = async (n = i) => is(await said(p), n)
  const leave = (to, n = i) => p.evaluate(async ({ y, to }) => {
    const box = document.querySelector('.v-summary'), was = location.hash, a = box.scrollTop, b = y * box.clientHeight, next = () => new Promise((d) => requestAnimationFrame(d))
    for (let n = 1; n <= 20; n++) { box.scrollTop = a + (b - a) * n / 20; await next() }
    for (const t = performance.now(); location.hash === was && performance.now() - t < 5000;) await new Promise((d) => setTimeout(d, 4))
    const line = location.hash; if (to) [...document.querySelectorAll('nav.dw-bar button, nav.dw-bar a')].find((e) => to.includes(e.textContent.trim()) && e.offsetWidth).click(); return line
  }, { y: spots[n] + .6, to })
  const anew = async () => { await p.goto('about:blank'); await p.goto(`${url}?views#/summary`); await p.waitForSelector('.su-x-film'); await p.waitForTimeout(1200) }
  const press = (to) => p.locator('nav.dw-bar button, nav.dw-bar a').filter({ hasText: to }).filter({ visible: true }).first().click()
  for (const [away, to] of [['the map', ['Overview', 'Map']], ['the Tree', ['Tree']]]) for (const back of ['Back', 'Story']) {
    await anew(); const line = await leave(to); await p.waitForFunction(() => !document.querySelector('.su-x-film')); await p.waitForTimeout(500)
    if (back === 'Back') await p.goBack(); else await press('Story'); await p.waitForSelector('.su-x-film'); await p.waitForTimeout(1200)
    ok(line !== '#/summary' && await here() === line && await words(), `away to ${away} and back by ${back === 'Back' ? 'Back' : 'pressing Story'} is on the same line, ${at}`)
  }
  await anew(); await leave(null, i); await p.waitForTimeout(400); await leave(null, i + 4); await p.waitForTimeout(400); await leave(['Overview', 'Map']); await p.waitForTimeout(500); await press('Story'); await p.waitForTimeout(1500); ok(await words(), `forward a few lines and back again, then away: it's the line it was left at, ${at}`)
  for (const back of ['Back', 'Story']) { await anew(); await p.evaluate(async (y) => { const v = document.querySelector('.v-summary'); v.scrollTop = y * v.clientHeight; await new Promise((d) => setTimeout(d, 60)); [...document.querySelectorAll('nav.dw-bar button, nav.dw-bar a')].find((e) => ['Overview', 'Map'].includes(e.textContent.trim()) && e.offsetWidth).click() }, spots[i] + .6); await p.waitForTimeout(500); if (back === 'Back') await p.goBack(); else await press('Story'); await p.waitForSelector('.su-x-film'); await p.waitForTimeout(1500); ok(await words(), `left while it's still scrolling, then ${back === 'Back' ? 'Back' : 'pressing Story'}: it's where it was left, ${at}`) }
  await anew(); const line = await leave(); await p.reload(); await p.waitForSelector('.su-x-film'); await p.waitForTimeout(1200); ok(await here() === line && await words(), `loaded again, it's on the same line, ${at}`)
  await anew(); const at2 = await leave(null, named); await p.waitForTimeout(900); await p.locator('.su-x-line[data-on] a').first().click(); await p.waitForTimeout(900); ok(/person=/.test(await here()), `a name opens its page, ${at}`)
  await p.keyboard.press('Escape'); await p.waitForTimeout(900); ok(await here() === at2 && await words(named), `and closing it is on the same line, ${at}`)
  await p.evaluate(() => { location.hash = '#/summary' }); await p.waitForTimeout(900); ok(is(await said(p), 0), `the Story's own address is the first line, ${at}`)
  await p.context().close()
}))
await b.close(); await server?.close?.()
console.log(`${engine}: ${bad.length ? `${bad.length} not ok` : 'all ok'}`); process.exit(bad.length ? 1 : 0)
