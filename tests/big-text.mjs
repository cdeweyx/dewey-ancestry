// The Overview in large text: node tests/big-text.mjs [site folder] [chromium|webkit]
// The controls are all on the screen, clear of each other, from the first frame. On a computer the bar of years is as wide as its years,
// and at the usual size it's 62 wide.
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'

const [root = 'build/sample', engine = 'chromium'] = process.argv.slice(2), port = +(process.env.PORT ?? 4335), server = await startServer({ root, port, stay: true })
const b = await pw[engine].launch(engine === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {})
const bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
const PHONES = [[844, 390], [932, 430], [740, 360], [667, 375], [568, 320], [430, 932], [390, 844], [360, 640]], CASES = [...PHONES.flatMap((s) => [[...s, 100], [...s, 130], [...s, 150], [...s, 200]]), [1280, 720, 200], [1440, 900, 200]]

try {
  for (const [w, h, size] of CASES) {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1000, isMobile: w < 1000 }), p = await c.newPage()
    await p.addInitScript((size) => { const set = () => (document.documentElement ? (document.documentElement.style.fontSize = `${1.0625 * size}%`) : requestAnimationFrame(set)); set() }, size)
    await p.goto(`http://localhost:${port}/`); await p.waitForSelector('.hud'); await p.waitForTimeout(400)
    const wrong = await p.evaluate(() => {
      const all = Object.entries({ 'the name': '.name .dw-case', 'Find Someone': '.find-open', 'the row': '.row .dw-bar, nav.views', 'the choice': 'nav.pair', 'the years': '.over-years' }).flatMap(([what, q]) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r?.height ? [[what, r]] : what === 'the choice' || what === 'the years' ? [] : [[what, null]] }), out = []
      for (const [i, [what, r]] of all.entries()) {
        if (!r) { out.push(`${what} isn’t there`); continue }
        if (r.top < 0 || r.left < 0 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1) out.push(`${what} is off the screen`)
        for (const [other, x] of all.slice(i + 1)) if (x && Math.min(r.right, x.right) - Math.max(r.left, x.left) > 2 && Math.min(r.bottom, x.bottom) - Math.max(r.top, x.top) > 2) out.push(`${what} and ${other} touch`)
      }
      return out
    })
    ok(!wrong.length, `${w}x${h}, text at ${size}%: ${wrong.join(', ') || 'every control is there and clear'}`); await c.close()
  }
  // Until the lens has stood in one place for half a second.
  const still = async (p) => { let was = null, same = 0; for (let i = 0; i < 60 && same < 3; i++) { await p.waitForTimeout(250); const at = await p.evaluate(() => document.querySelector('.over-years .dw-years-lens').getBoundingClientRect().top); same = at === was ? same + 1 : 0; was = at } }
  // The map's years are the same strip as every other view's: 85 wide, steps of 44, and a lens 5 in from the glass all round with 12 beside its word, or more in larger text.
  for (const [w, h] of [[1280, 720], [1440, 900]]) for (const size of [100, 150, 200]) {
    const c = await b.newContext({ viewport: { width: w, height: h } }), p = await c.newPage()
    await p.addInitScript((size) => { const set = () => (document.documentElement ? (document.documentElement.style.fontSize = `${1.0625 * size}%`) : requestAnimationFrame(set)); set() }, size)
    await p.goto(`http://localhost:${port}/`); await p.waitForSelector('.over-years'); await p.waitForSelector('.sky.drawn', { state: 'attached', timeout: 60000 })
    const look = () => p.evaluate(() => {
      const q = (x) => document.querySelector(`.over-years ${x}`), box = (e) => e.getBoundingClientRect(), of = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect() }, glass = box(document.querySelector('.over-years')), lens = box(q('.dw-years-lens')), word = of(q('.dw-years-lens .dw-years-one')), all = [...document.querySelectorAll('.years-track > .dw-years-one')]
      return { wide: glass.width, side: innerWidth - glass.right, gaps: [lens.left - glass.left, glass.right - lens.right, lens.top - glass.top, glass.bottom - lens.bottom], beside: Math.min(word.left - lens.left, lens.right - word.right), step: box(all[1]).top - box(all[0]).top, tall: lens.height, corners: [document.querySelector('.over-years'), q('.dw-years-lens')].map((e) => getComputedStyle(e).borderRadius).join(), fonts: new Set(all.map((e) => getComputedStyle(e).font)).size, word: q('.dw-years-lens').textContent, marks: all.slice(0, 2).map((e) => e.textContent) }
    })
    // Home goes to the oldest birth, which can be between two hundreds: the lens rests that far along, with its own year.
    const near = (a, x) => Math.abs(a - x) < .6, today = await look(); await p.focus('.years-track'); await p.waitForTimeout(1200); await p.keyboard.press('Home'); await still(p); const back = await look()
    const same = [today, back].every((x) => near(x.gaps[0], 5) && near(x.gaps[1], 5) && x.beside >= 11.5 && near(x.step, 44) && near(x.tall, 44) && near(x.side, 32) && x.corners === '27px,22px' && x.fonts === 1 && (size > 100 || x.wide >= 84 && x.wide < 86)) && near(today.gaps[3], 5) && +back.word < +back.marks[1] && near(back.gaps[2], 5 + 44 * (back.word - back.marks[0]) / (back.marks[1] - back.marks[0]))
    ok(same, `${w}x${h}, text at ${size}%: the years are ${today.wide.toFixed(0)} wide, ${today.beside.toFixed(1)} beside ${today.word} and ${back.beside.toFixed(1)} beside ${back.word}${same ? '' : ` ${JSON.stringify([today, back])}`}`); await c.close()
  }
} catch (e) { ok(false, `stopped: ${e.message.split('\n')[0]}`) } finally { await b.close(); await server?.close?.() }
console.log(`${engine}: ${bad.length ? `${bad.length} not ok` : 'all ok'}`); process.exit(bad.length ? 1 : 0)
