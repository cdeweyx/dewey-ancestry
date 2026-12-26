// The Summary holds still while it's scrolled: node tests/steady.mjs [site folder] [chromium|webkit]
// An iPhone moves the page first and tells it after, so anything the page's own code moves back against the scroll is a frame late, and it shakes.
// Here the page is scrolled the same way: unevenly, like a finger, and it hears of each move a frame after it's on the screen. On every frame the words of a step have to be where they
// were on the last one, and no name may go one way and jump back. It's looked at down and up, and again halfway, where there has to be something on the page.
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'

const [root = 'build/sample', engine = 'chromium'] = process.argv.slice(2), port = +(process.env.PORT ?? 4351), server = await startServer({ root, port, stay: true }), url = `http://localhost:${port}/`
const b = await pw[engine].launch(), bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }

const look = async () => {
  const box = document.querySelector('.v-summary'), page = document.querySelector('.su-page'), steps = [...document.querySelectorAll('.su-step')], flyers = [...document.querySelectorAll('.su-flyer:not(.is-town)')], top = box.getBoundingClientRect().top, high = box.clientHeight
  const clear = (e) => { let v = 1; for (; e && e !== box; e = e.parentElement) v *= +getComputedStyle(e).opacity; return v }, seen = (e) => { const r = e.getBoundingClientRect(); return r.bottom > top && r.top < top + high && clear(e) > .08 ? r.top - top : null }
  const next = () => new Promise((done) => requestAnimationFrame(done)), tops = [...document.querySelectorAll('.su-room')].map((r) => r.getBoundingClientRect().top - top + box.scrollTop), shook = [], back = [], empty = []; let frames = 0, words = 0
  box.style.scrollSnapType = 'none'
  const slide = async (i, to) => {
    const low = Math.min(i, to), said = new Map(), names = [[], [], []]
    for (let n = 0; n <= 26; n++) {
      const t = Math.min(1, Math.max(0, n / 25 + (n > 0 && n < 24 ? .014 * Math.sin(n * 2.1) : 0))); box.scrollTop = tops[i] + (tops[to] - tops[i]) * t; frames++
      for (const k of [low, low + 1]) { const y = seen(steps[k].querySelector('.su-said')); if (y !== null) { words++; said.set(k, [...(said.get(k) ?? []), y]) } }
      const flying = 'flying' in page.dataset
      for (const k of [0, 1, 2]) { const all = (flying ? [flyers[k]] : [low, low + 1].map((s) => steps[s].querySelector(`[data-name="${k}"]`))).filter(Boolean).map(seen).filter((y) => y !== null); names[k].push(all[0] ?? null) }
      await next()
    }
    for (const [k, all] of said) { const by = Math.max(...all) - Math.min(...all); if (by > 1.5) shook.push(`${k + 1} by ${Math.round(by)}px`) }
    for (const all of names) for (let n = 2; n < all.length; n++) if (all.slice(n - 2, n + 1).every((y) => y !== null)) { const u = all[n - 1] - all[n - 2], v = all[n] - all[n - 1]; if (u * v < 0 && Math.min(Math.abs(u), Math.abs(v)) > 4) back.push(`${i + 1} to ${to + 1} by ${Math.round(Math.min(Math.abs(u), Math.abs(v)))}px`) }
    await next(); await next()
  }
  for (let i = 0; i < steps.length - 1; i++) await slide(i, i + 1)
  for (let i = steps.length - 1; i > 0; i--) await slide(i, i - 1)
  for (let i = 0; i < steps.length - 1; i++) { box.scrollTop = (tops[i] + tops[i + 1]) / 2; await next(); await next(); await next(); if (![...flyers, ...document.querySelectorAll('.su-flyer.is-town'), ...[i, i + 1].map((k) => steps[k].querySelector('.su-said, .su-list'))].some((e) => getComputedStyle(e).visibility === 'visible' && seen(e) !== null)) empty.push(i + 1) }
  return { shook: [...new Set(shook)], back: [...new Set(back)], empty, frames, words, moves: page.dataset.moves, still: page.dataset.still, steps: steps.length }
}
for (const [w, h, touch, less] of [[390, 664, true], [375, 667, true], [1280, 800], [390, 664, true, true]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, reducedMotion: less ? 'reduce' : 'no-preference', ...(touch && engine === 'chromium' ? { isMobile: true } : {}) }), p = await c.newPage(), at = `${w}x${h}`
  p.on('pageerror', (e) => /ResizeObserver loop/.test(e.message) || ok(false, e.message)); await p.route('**/visit', (r) => r.fulfill({ status: 204 }))
  await p.goto(`${url}?views#/summary`); await p.waitForSelector('.su-step h2', { state: 'attached' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(900)
  if (less) { ok(await p.evaluate(() => document.querySelector('.su-page').dataset.still === 'true' && ![...document.querySelectorAll('.su-step')].some((s) => getComputedStyle(s).position === 'sticky')), `with less motion each step is a page of its own, ${at}`); await c.close(); continue }
  const r = await p.evaluate(look), few = (all) => `${all.slice(0, 5).join(', ')}${all.length > 5 ? ` and ${all.length - 5} more` : ''}`
  ok(r.moves === 'true' && r.still === 'false' && r.steps > 12 && r.words > r.frames / 3, `the names slide, ${at}: ${r.frames} frames on ${r.steps} steps, words seen ${r.words} times`)
  ok(!r.shook.length, `every step's words hold still, ${at}: ${few(r.shook) || 'all of them'}`)
  ok(!r.back.length, `no name jumps back, ${at}: ${few(r.back) || 'none does'}`)
  ok(!r.empty.length, `halfway between two steps there's something on the page, ${at}: ${r.empty.length ? `nothing after ${few(r.empty)}` : 'always'}`)
  await c.close()
}
await b.close(); await server?.close?.()
console.log(`${engine}: ${bad.length ? `${bad.length} not ok` : 'all ok'}`); process.exit(bad.length ? 1 : 0)
