// The narrowest phones, 320 to 360 wide: node tests/narrow.mjs [site folder] [chromium|webkit]
// The site's name, the choice beside it, Find Someone and the row are all on the screen, clear of each other, with every word inside its own button, on all six views and in larger text.
// In Artifacts the words are gone by the top of the row and the pictures go on under it, at 320, 375 and 390. The same at the bar on a computer, at 1280 and 1440, by the bottom edge of somebody's page beside the wall, and while a search dims the rest.
// It proves itself: without the rule for phones under 360, the name and the choice have to touch at 320, where Summary and Timeline are the widest choice.
import * as pw from 'playwright'
import sharp from 'sharp'
import { startServer } from '../server/server.mjs'
import { lend } from './lend.mjs'

const [root = 'build/sample', engine = 'chromium'] = process.argv.slice(2), port = +(process.env.PORT ?? 4336), server = await startServer({ root, port, stay: true })
const b = await pw[engine].launch(engine === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {})
const bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
const VIEWS = ['', 'tree', 'artifacts', 'timeline', 'places', 'summary']

const look = () => {
  const out = [], box = (q) => document.querySelector(q)?.getBoundingClientRect(), text = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect() }
  const all = Object.entries({ 'the name': '.name .dw-case', 'the choice': 'nav.pair', 'Find Someone': '.find-open', 'the row': '.row .dw-bar' }).map(([what, q]) => [what, box(q)])
  for (const [i, [what, r]] of all.entries()) {
    if (!r?.height) { out.push(`${what} isn’t there`); continue }
    if (r.top < 0 || r.left < 0 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1) out.push(`${what} is off the screen`)
    for (const [other, x] of all.slice(i + 1)) if (x?.height && Math.min(r.right, x.right) - Math.max(r.left, x.left) > -4 && Math.min(r.bottom, x.bottom) - Math.max(r.top, x.top) > 0) out.push(`${what} and ${other} touch`)
  }
  for (const a of document.querySelectorAll('nav.pair > a, .row .dw-bar > a')) { const t = text(a), r = a.getBoundingClientRect(); if (t.left < r.left - 1 || t.right > r.right + 1) out.push('a word is wider than its button') }
  if (document.documentElement.scrollWidth > innerWidth) out.push('the page slides sideways')
  return [...new Set(out)]
}

try {
  const c = await b.newContext({ viewport: { width: 320, height: 640 }, hasTouch: true }), p = await c.newPage(); p.on('pageerror', (e) => ok(false, `an error on the page: ${e.message}`))
  await p.goto(`http://localhost:${port}/`); await p.waitForSelector('.row .dw-bar'); await p.waitForSelector('nav.pair')
  for (const wide of [320, 340, 359, 360]) for (const size of ['', '20px', '24px', '34px']) {
    const wrong = []; await p.evaluate((x) => { document.documentElement.style.fontSize = x }, size); await p.setViewportSize({ width: wide, height: 640 })
    for (const v of VIEWS) { await p.evaluate((x) => { location.hash = `#/${x}` }, v); await p.waitForTimeout(500); wrong.push(...(await p.evaluate(look)).map((x) => `${v || 'map'}: ${x}`)) }
    ok(!wrong.length, `${wide} wide, ${size || 'usual'} text, ${VIEWS.length} views: ${wrong.join(', ') || 'every control is there and clear'}`)
  }
  await p.evaluate(() => { document.documentElement.style.fontSize = ''; location.hash = '#/timeline' }); await p.setViewportSize({ width: 320, height: 640 }); await p.waitForTimeout(500)
  const gone = await p.evaluate(() => { let n = 0; const strip = (l) => { for (let i = l.cssRules.length - 1; i >= 0; i--) { const r = l.cssRules[i]; if (/359(\.\d+)?px/.test(r.conditionText ?? '')) { l.deleteRule(i); n++ } else if (r.cssRules?.length && r.deleteRule) strip(r) } }; for (const s of document.styleSheets) try { strip(s) } catch { /* a sheet from elsewhere */ } return n })
  await p.waitForTimeout(300); ok(gone > 0 && (await p.evaluate(look)).includes('the name and the choice touch'), `and without the rule for narrow phones this check stops it (${gone} taken out)`)
  // Artifacts, with a caption and then a heading brought to the top edge of the row's glass.
  const dots = (s) => sharp(s).removeAlpha().raw().toBuffer(), differs = async (a, b) => { const [x, y] = await Promise.all([a, b].map(dots)); let n = 0; for (let i = 0; i < x.length; i += 3) if (Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2])) > 3) n++; return n }
  const who = (await (await fetch(`http://localhost:${port}/data/site.json`)).json()).people.find((x) => x.id !== 'you' && x.name.known && x.pictures.length)
  for (const [wide, size, tall = 740, by = ''] of [[320, ''], [375, ''], [390, ''], [390, '34px'], [1280, '', 800], [1440, '', 900], [1440, '', 900, 'beside'], [1440, '', 900, 'searching']]) {
    const beside = by === 'beside', searching = by === 'searching', phone = wide < 760, c = await b.newContext({ viewport: { width: wide, height: tall }, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1 }), p = await c.newPage(); await lend(p); p.on('pageerror', (e) => ok(false, `an error on the page: ${e.message}`))
    await p.goto(`http://localhost:${port}/?views#/artifacts${beside ? `?person=${who.id}` : ''}`); await p.waitForSelector('.ar-hung button'); if (beside) await p.waitForSelector('[data-beside] .ar-hung'); if (searching) { await p.locator('.find-open').first().click(); await p.locator('.find input').fill(who.name.short); await p.waitForSelector('.ar-hung.is-dim', { state: 'attached' }) } await p.evaluate((x) => { document.documentElement.style.fontSize = x }, size); await p.waitForTimeout(700)
    const style = (id, css) => p.evaluate(([id, css]) => { document.getElementById(id)?.remove(); if (css) document.head.insertAdjacentHTML('beforeend', `<style id="${id}">${css}</style>`) }, [id, css]), WORDS = '.ar-wall .dw-caption, .ar-wall .dw-small, .ar-wall h2 { visibility: hidden !important }', PRINTS = '.ar-wall .dw-print { visibility: hidden !important }'
    const top = await p.evaluate(([phone, beside]) => (beside ? innerHeight - parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--panel-foot')) : Math.ceil(document.querySelector(phone ? '.row .dw-bar' : 'nav.views').getBoundingClientRect().top)), [phone, beside]), two = phone && await p.evaluate(() => document.querySelector('.row .dw-bar').classList.contains('is-two')); await style('no-row', '.row, nav.views, .sheet, .find, .ar-years { visibility: hidden !important }')
    const shot = async () => { await p.waitForTimeout(150); return p.screenshot({ clip: { x: 0, y: top, width: wide, height: tall - top } }) }
    for (const [what, q] of [['caption', searching ? '.is-dim .dw-caption' : '.ar-hung .dw-caption'], phone ? ['heading', '.ar-wall h2'] : ['picture', '.ar-hung .dw-print']]) {
      const put = await p.evaluate(([q, top]) => { const box = document.querySelector('.view-in'); for (const e of [...document.querySelectorAll(q)].slice(1)) { const r = e.getBoundingClientRect(), by = r.top + r.height / 2 - top; if (box.scrollTop + by < 0) continue; const was = box.scrollTop; box.scrollTop += by; if (Math.abs(box.scrollTop - was - by) < 2 && !box.hasAttribute('data-end')) return true } return false }, [q, top]); await p.waitForTimeout(500)
      const all = await shot(); await style('no-prints', PRINTS); const said = await shot(); await style('no-words', WORDS); const none = await shot(); await style('no-prints', ''); const prints = await shot(); await style('no-words', ''); await style('no-prints', PRINTS); await style('no-fade', '.ar-wall.ar-wall::before { display: none !important }'); const bare = await shot(); for (const x of ['no-prints', 'no-fade']) await style(x, '')
      const shown = await differs(said, none), would = await differs(bare, none), under = await differs(prints, none), both = await differs(all, prints)
      ok(put && !shown && !both && (would > 60 || what === 'picture'), `${wide} wide${size && `, ${size} text`}${two ? ', two rows' : ''}${beside ? ', beside somebody’s page' : searching ? ', dimmed by a search' : ''}: ${what === 'picture' ? 'with half a picture at the edge no words are under it' : `half a ${what} at the glass is gone by its edge`} (${shown} and ${both} dots, ${would} without the fade), with ${under} of the pictures under it`); if (what !== 'caption') ok(under > 500, 'and the pictures still go on under it')
    }
    const last = await p.evaluate(async (top) => { const box = document.querySelector('.view-in'); box.scrollTop = box.scrollHeight; await new Promise((r) => setTimeout(r, 600)); const w = [...document.querySelectorAll('.ar-hung .dw-small, .ar-hung .dw-caption')].map((e) => e.getBoundingClientRect().bottom); return { low: Math.round(top - Math.max(...w)), fade: getComputedStyle(document.querySelector('.ar-wall'), '::before').opacity } }, top)
    ok(last.low >= 0 && last.fade === (beside ? '1' : '0'), `and at the end the last words are clear, ${last.low}px above the glass`); await c.close()
  }
} catch (e) { ok(false, `stopped: ${e.message.split('\n')[0]}`) } finally { await b.close(); await server?.close?.() }
console.log(bad.length ? `\n${bad.length} wrong` : '\nAll clear'); process.exit(bad.length ? 1 : 0)
