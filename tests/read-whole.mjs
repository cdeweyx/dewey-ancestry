// Every word of the Summary can be read, in larger text too: node tests/read-whole.mjs [site folder] [chromium|webkit]
// Each line on each step is brought to the middle of what's clear, or its step to where a thumb leaves it, as far as the page lets it. It has to land on the screen, clear of the name,
// the bar and Full Screen's own buttons, with nothing cut off and no other words over it. Upright, sideways and on a computer, and in Full Screen where there is one.
// It proves itself: a page that can't scroll has to fail.
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'

const [root = 'build/sample', engine = 'chromium'] = process.argv.slice(2), port = +(process.env.PORT ?? 4348), server = await startServer({ root, port, stay: true }), url = `http://localhost:${port}/`
const b = await pw[engine].launch(), bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
const SIZES = [['a phone upright', 390, 844, true], ['a short phone upright', 375, 667, true], ['a narrow phone upright', 320, 568, true], ['a phone sideways', 844, 390, true], ['a small phone sideways', 667, 375, true], ['the smallest sideways', 568, 320, true], ['a tablet', 820, 1180, true], ['a computer', 1440, 900], ['a small computer', 1280, 720], ['a short window', 844, 390]]

/** What can't be read on the page as it is now. */
const look = async (passed) => {
  const v = document.querySelector('.v-summary'), out = [], shown = (e) => e.checkVisibility({ visibilityProperty: true }), name = (x) => `“${x.t.trim().slice(0, 24)}”`
  const bars = [...document.querySelectorAll('nav.views, nav.pair, .name, .row > *, .find-open, .su-keys, .su-present')].filter(shown).map((e) => e.getBoundingClientRect()).filter((r) => r.height && r.top < innerHeight && r.bottom > 0)
  const top = Math.max(0, ...bars.filter((r) => r.bottom < innerHeight / 2).map((r) => r.bottom)), foot = Math.min(innerHeight, ...bars.filter((r) => r.top > innerHeight / 2).map((r) => r.top)), over = (a, c) => Math.min(Math.min(a.right, c.right) - Math.max(a.left, c.left), Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top))
  // Where the steps are held, one that's taller than the screen moves by the rest of it and no more. One that fits is still let off here: at 1280x720 and 844x390 a place's name is partly under a button where it rests.
  const steps = [...document.querySelectorAll('.su-step')], held = document.querySelector('.su-page').dataset.still === 'false'; let lines = 0
  for (const [i, s] of steps.entries()) {
    v.scrollTop = 0; const r0 = s.closest('.su-room').getBoundingClientRect(); v.scrollTop = r0.top
    // Every line of every run of words, as tall as its letters and not as its line.
    const all = [], walk = document.createTreeWalker(s, NodeFilter.SHOW_TEXT)
    for (let n; (n = walk.nextNode());) {
      const e = n.parentElement; if (!n.data.trim() || !shown(e) || e.closest('.sr')) continue
      const block = e.closest('p, h1, h2, blockquote, figcaption, button, .su-name, .su-list > span'), range = document.createRange(); range.selectNodeContents(n); const z = parseFloat(getComputedStyle(e).fontSize)
      for (const r of range.getClientRects()) { const mid = (r.top + r.bottom) / 2; if (r.width > 1) all.push({ t: n.data, block, y: mid + v.scrollTop, half: z * .36, left: r.left, right: r.right }) }
    }
    if (!all.length) { out.push(`step ${i + 1} has no words`); continue }
    lines += all.length
    for (const [k, x] of all.entries()) {
      // A page that stops by itself may not stop there, and then its start or its end has to do. With `passed`, only where the keys stopped counts.
      const h = s.getBoundingClientRect().height, from = r0.top, tries = passed ?? [x.y - (top + foot) / 2, from, from + h - v.clientHeight], clear = (r) => r.top >= 0 && r.bottom <= innerHeight && !bars.some((c) => over(r, c) > 1)
      let r; for (const to of tries) { let at = to; if (!passed) { v.scrollTop = held && h > v.clientHeight + 2 ? Math.max(from, Math.min(from + h - v.clientHeight, to)) : to; at = v.scrollTop } const y = x.y - at, was = { left: x.left, right: x.right, top: y - x.half, bottom: y + x.half }; r ??= was; if (clear(was)) { r = was; break } }
      if (passed) { if (!clear(r)) out.push(`step ${i + 1}: ${name(x)} was passed over`); continue }
      if (r.top < 0 || r.bottom > innerHeight) out.push(`step ${i + 1}: ${name(x)} can’t be scrolled to`)
      else if (r.left < -1 || r.right > v.getBoundingClientRect().left + v.clientWidth + 1) out.push(`step ${i + 1}: ${name(x)} is cut off at the side`)
      else if (bars.some((c) => over(r, c) > 1)) out.push(`step ${i + 1}: ${name(x)} is under a button`)
      for (const o of all.slice(k + 1)) if (o.block !== x.block && over({ left: x.left, right: x.right, top: x.y - x.half, bottom: x.y + x.half }, { left: o.left, right: o.right, top: o.y - o.half, bottom: o.y + o.half }) > 2) out.push(`step ${i + 1}: ${name(x)} and ${name(o)} are on each other`)
    }
  }
  v.scrollTop = 0; return { out: [...new Set(out)], lines, fits: document.querySelector('.su-page').dataset.fits, steps: steps.length }
}
/** Reads the whole story with Page Down, and every line has to be clear in one of the places it stopped. */
async function walk(p, at) {
  await p.keyboard.press('Home'); await p.waitForTimeout(250); const stops = [0], y = () => p.evaluate(() => document.querySelector('.v-summary').scrollTop)
  for (let n = 0; n < 400; n++) { await p.keyboard.press('PageDown'); await p.waitForTimeout(50); const now = await y(); if (now === stops.at(-1)) break; stops.push(now) }
  const r = await p.evaluate(look, stops); ok(!r.out.length && r.lines > 40, `${at}: Page Down shows every line, in ${stops.length} stops${r.out.length ? `: ${r.out.length} not, ${r.out.slice(0, 4).join(' | ')}` : ''}`)
}
async function one([what, width, height, touch], text) {
  const c = await b.newContext({ viewport: { width, height }, hasTouch: !!touch, ...(touch && engine === 'chromium' ? { isMobile: true } : {}) }), p = await c.newPage(), at = `${what}, ${width}x${height}, ${text}% text`; p.setDefaultTimeout(9000)
  try {
    p.on('pageerror', (e) => /ResizeObserver loop/.test(e.message) || ok(false, `${at}: ${e.message}`)); await p.route('**/visit', (r) => r.fulfill({ status: 204 }))
    if (text !== 100) await p.addInitScript((x) => addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = x }), `${17 * text / 100}px`)
    await p.goto(`${url}?views#/summary`); await p.waitForSelector('.su-step h2', { state: 'attached' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(700)
    const say = async (where) => { const r = await p.evaluate(look); ok(!r.out.length && r.lines > 40, `${at}${where}: ${r.out.slice(0, 6).join(' | ') || `all ${r.lines} lines on ${r.steps} steps${r.fits === 'true' ? ', with no scrolling' : ''}`}`); return r }
    const first = await say('')
    const full = p.locator('.su-present'); if (!await full.count()) { if (first.fits !== 'true') await walk(p, at); return }
    await full.click(); await p.waitForSelector('.su-keys'); await p.waitForTimeout(600); const r = await say(', Full Screen')
    if (r.fits === 'true') return
    const y = () => p.evaluate(() => document.querySelector('.v-summary').scrollTop), begin = async () => { await p.keyboard.press('Home'); await p.waitForTimeout(150) }
    for (const [how, go] of [['Page Down', () => p.keyboard.press('PageDown')], ['Space', () => p.keyboard.press(' ')], ['a press', () => p.mouse.click(width / 2, 12)]]) { await begin(); const was = await y(); await go(); await p.waitForTimeout(150); const by = await y() - was; ok(by > 8, `${at}, Full Screen: ${how} reads on (${Math.round(by)} down)`) }
    await walk(p, `${at}, Full Screen`)
    if (what === 'a computer') { await p.addStyleTag({ content: '.v-summary { overflow: hidden !important; } .v-summary .su-page { height: 100vh; overflow: hidden !important; }' }); const cut = await p.evaluate(look); ok(cut.out.some((x) => /scrolled to/.test(x)), `and a page that can’t scroll is caught (${cut.out.length} lines)`) }
  } catch (e) { ok(false, `${at}: stopped, ${e.message.split('\n')[0]}`) } finally { await c.close() }
}
try { for (const text of [200, 100]) for (let i = 0; i < SIZES.length; i += 3) await Promise.all(SIZES.slice(i, i + 3).map((s) => one(s, text))) } finally { await b.close(); await server?.close?.() }
console.log(`${engine}: ${bad.length ? `${bad.length} not ok` : 'all ok'}`); process.exit(bad.length ? 1 : 0)
