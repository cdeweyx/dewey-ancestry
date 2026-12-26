// Pinched all the way out, an opened picture settles back exactly where it was, clear of its title, and one finger sideways still goes on to the next one: node tests/pinch.mjs [chromium|webkit]
// On a phone, with a whole page and a photo. The fingers end off to one side, lift one after the other, and go past the smallest size. The family is made up.
// Chromium gets real touches. WebKit has no way to give two in a test, so there the page is sent what two fingers would send.
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'
import { lend } from './lend.mjs'

const engine = process.argv.find((x) => /^(chromium|webkit)$/.test(x)) ?? 'chromium', port = +(process.env.PORT ?? 4353)
const server = await startServer({ root: process.env.ROOT ?? 'build/sample', port, stay: true }), on = `http://localhost:${port}/?views#/artifacts`
const b = await (process.env.DEWEY_BROWSER ? pw[engine].connect(process.env.DEWEY_BROWSER) : pw[engine].launch()), bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }

/** Where everything is: the sheet, the picture's window, and what's in it. */
const look = (p) => p.evaluate(() => {
  const at = (q) => { const r = document.querySelector(`.ar-open ${q}`).getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 2) / 2) }
  return { sheet: at('.ar-leaf'), window: at('.ar-win'), picture: at('.ar-held'), foot: at('header')[1] + at('header')[3], near: document.querySelector('.ar-stage').hasAttribute('data-near') }
})
const same = (a, z) => ['sheet', 'window', 'picture'].every((k) => a[k].every((v, i) => Math.abs(v - z[k][i]) <= 1)) && !z.near && z.window[1] >= z.foot

/** Fingers by number, each put down, moved and lifted when it's told to. */
async function hand(p) {
  const held = new Map(), W = (n) => p.waitForTimeout(n)
  let send
  if (engine === 'chromium') {
    const cdp = await p.context().newCDPSession(p)
    send = (type, ids) => cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd', cancel: 'touchCancel' }[type], touchPoints: type === 'cancel' ? [] : [...held].filter(([id]) => type !== 'up' || ids.includes(id)).map(([id, [x, y]]) => ({ id, x, y })) })
  } else {
    // A finger that isn't real can't be captured, so whoever asks for it gets it here.
    await p.evaluate(() => { const has = window.has = new Map(), on = window.on = new Map(), tell = (e, id) => e.dispatchEvent(new PointerEvent('lostpointercapture', { bubbles: true, pointerId: id, pointerType: 'touch' })); Element.prototype.setPointerCapture = function (id) { const was = has.get(id) ?? on.get(id); has.set(id, this); if (was && was !== this) tell(was, id) }; Element.prototype.hasPointerCapture = function (id) { return has.get(id) === this } })
    send = (type, ids) => p.evaluate(([type, all]) => { for (const [n, [x, y]] of all) { const id = n + 10; if (type === 'down') on.set(id, document.elementFromPoint(x, y)); (has.get(id) ?? on.get(id)).dispatchEvent(new PointerEvent(`pointer${type}`, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: !n, clientX: x, clientY: y, buttons: type === 'up' ? 0 : 1 })); if (type === 'up' || type === 'cancel') { has.delete(id); on.delete(id) } } }, [type, ids.map((id) => [id, held.get(id)])])
  }
  const down = async (id, at) => { held.set(id, at); await send('down', [id]) }
  const move = async (to, steps = 10) => { const from = new Map(held); for (let n = 1; n <= steps; n++) { for (const [id, z] of Object.entries(to)) { const a = from.get(+id); held.set(+id, [a[0] + (z[0] - a[0]) * n / steps, a[1] + (z[1] - a[1]) * n / steps]) } await send('move', Object.keys(to).map(Number)); await W(16) } }
  const up = async (id) => { await send('up', [id]); held.delete(id) }
  const cancel = async () => { await send('cancel', [...held.keys()]); held.clear() }
  return { down, move, up, cancel, W }
}

try {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 1, ...(engine === 'chromium' ? { isMobile: true } : {}) })
  for (const what of ['a whole page', 'a photo']) {
    const p = await c.newPage(), said = []; p.setDefaultTimeout(9000); p.on('pageerror', (e) => said.push(e.message)); await lend(p)
    // The bigger copy comes when the test says so.
    await p.addInitScript(() => { const was = HTMLImageElement.prototype.decode; let let_go = null; window.wait = () => { window.held = new Promise((ok) => { let_go = ok }) }; window.come = () => { let_go?.(); window.held = null }; HTMLImageElement.prototype.decode = async function () { await window.held; return was.call(this) } })
    await p.goto(`${on}/${what === 'a photo' ? 'lent-1' : 'lent-20'}`); await p.waitForSelector('.ar-open .ar-held'); await p.waitForTimeout(1200)
    if (what !== 'a photo') { await p.locator('.ar-open button', { hasText: 'Whole Page' }).first().click(); await p.waitForTimeout(1200) }
    let h = await hand(p); const start = await look(p), [l, t, w, high] = start.window, X = l + w / 2, Y = Math.min(t + high / 2, 560)
    ok(!start.near && start.window[1] >= start.foot, `${what}: it opens under its title ${JSON.stringify(start)}`)
    const closer = async (gap = 40) => { await h.down(0, [X - gap, Y - gap]); await h.down(1, [X + gap, Y + gap]); await h.move({ 0: [X - 130, Y - 150], 1: [X + 130, Y + 150] }) }
    const lift = async (order, wait = 90) => { for (const id of order) { await h.up(id); await h.W(wait) } }
    const settled = async (how) => { await h.W(900); await p.evaluate(() => { document.querySelector('.ar-scroll').scrollTop = 0 }); await h.W(60); const z = await look(p); ok(same(start, z), `${what}: ${how}${same(start, z) ? '' : ` ${JSON.stringify(z)}`}`); if (!same(start, z)) { await p.reload(); await p.waitForSelector('.ar-open .ar-held'); await h.W(1200); if (what !== 'a photo') { await p.locator('.ar-open button', { hasText: 'Whole Page' }).first().click().catch(() => {}); await h.W(1200) } h = await hand(p) } }
    const out = async (end = [[X - 20, Y - 20], [X + 20, Y + 20]], steps = 12) => { await h.down(0, [X - 130, Y - 150]); await h.down(1, [X + 130, Y + 150]); await h.move({ 0: end[0], 1: end[1] }, steps) }

    await closer(); await lift([1, 0]); await h.W(900); const big = await look(p); ok(big.near && big.picture[2] > start.picture[2] * 1.5, `${what}: pinched in, it stays close ${JSON.stringify(big.picture)}`)
    await out(); await lift([0, 1], 0); await settled('pinched out, with the fingers lifted together')
    for (const order of [[0, 1], [1, 0]]) { await closer(); await lift(order); await h.W(700); await out(); await lift(order); await settled(`finger ${order[0] + 1} lifted first`) }
    await closer(); await lift([0, 1]); await h.W(700); await out([[X + 90, Y + 120], [X + 120, Y + 150]]); await lift([0, 1]); await settled('ending off to one side')
    await out([[X - 8, Y - 8], [X + 8, Y + 8]]); await lift([1, 0]); await settled('pinched smaller than it goes, from where it starts')
    await closer(); await lift([1, 0]); await h.W(700); await out(); await h.up(0); await h.move({ 1: [X + 60, Y + 90] }, 6); await h.up(1); await settled('one finger lifted and the other still moving')
    await closer(); await lift([1, 0]); await h.W(700); await out(); await h.cancel(); await settled('the phone taking the touch away')
    // Close up it lies under the words too, so a finger can land on those.
    const low = await p.evaluate(() => { const r = document.querySelector('.ar-open section.ar-words').getBoundingClientRect(); return r.top + 24 })
    for (const order of [[0, 1], [1, 0]]) { await closer(); await lift([1, 0]); await h.W(700); const at = [[X - 110, Y - 150], [X + 110, low]], onWords = await p.evaluate(([x, y]) => !!document.elementFromPoint(x, y).closest('.ar-words'), at[1]); for (const id of order) { await h.down(id, at[id]); await h.W(40) } await h.move({ 0: [X - 20, Y - 20], 1: [X + 20, Y + 20] }, 12); await lift([0, 1]); if (!onWords) ok(false, `${what}: nobody's finger was on the words`); await settled(`one finger on the words under it, ${order[0] ? 'first' : 'second'}`) }
    // The first finger starts to pull the sheet down before the second one lands.
    await h.down(0, [X - 60, Y - 60]); await h.move({ 0: [X - 60, Y - 20] }, 4); await h.down(1, [X + 60, Y + 100]); await h.move({ 0: [X - 10, Y + 10], 1: [X + 20, Y + 50] }); await lift([0, 1]); await settled('one finger pulling down before the other lands')
    await p.evaluate(() => wait()); await closer(); await lift([1, 0]); await h.W(700); await h.down(0, [X - 130, Y - 150]); await h.down(1, [X + 130, Y + 150]); await h.move({ 0: [X - 70, Y - 80], 1: [X + 70, Y + 80] }, 6); await p.evaluate(() => come()); await h.W(80); await h.move({ 0: [X - 15, Y - 15], 1: [X + 15, Y + 15] }, 6); await lift([0, 1]); await settled('the sharp copy landing halfway through')
    await closer(); await lift([1, 0]); await h.W(700); await out(); await lift([1, 0], 0); await h.W(60); await h.down(0, [X, Y]); await h.W(120); await h.move({ 0: [X, Y - 40] }, 4); await h.up(0); await settled('a finger catching it on its way back')
    // And after all that, one finger still does what it did: a press comes closer, and the next goes back.
    await h.down(0, [X, Y]); await h.up(0); if (engine === 'webkit') await p.evaluate(([x, y]) => document.elementFromPoint(x, y).click(), [X, Y]); await h.W(900); ok(engine === 'webkit' || (await look(p)).near, `${what}: a press still comes closer`)
    if (what === 'a photo') { // Sideways, one finger goes on to the next one, and slowly enough to be drawn again on the way.
      await p.reload(); await p.waitForSelector('.ar-open .ar-held'); h = await hand(p); await h.W(1200); const was = await p.evaluate(() => location.hash)
      await h.down(0, [X + 120, Y]); await h.move({ 0: [X - 120, Y + 6] }, 20); await h.up(0); await h.W(900); const now = await p.evaluate(() => location.hash), z = await look(p); ok(now !== was && z.window[1] >= z.foot, `one finger sideways goes on to the next one (${was} to ${now})`)
    }
    ok(!said.length, `${what}: no errors ${said.join(' | ')}`); await p.close()
  }
} catch (e) { ok(false, `stopped: ${e.message.split('\n')[0]}`) } finally { await b.close(); await server?.close?.() }
console.log(`${engine}: ${bad.length ? `${bad.length} not ok` : 'all ok'}`); process.exit(bad.length ? 1 : 0)
