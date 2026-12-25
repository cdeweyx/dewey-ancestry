// The narrowest phones, 320 to 360 wide: node tests/narrow.mjs [site folder] [chromium|webkit]
// The site's name, the choice beside it, Find Someone and the row are all on the screen, clear of each other, with every word inside its own button, on all six views and in larger text.
// It proves itself: without the rule for phones under 360, the name and the choice have to touch at 320, where Summary and Timeline are the widest choice.
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'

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
  const c = await b.newContext({ viewport: { width: 320, height: 640 }, hasTouch: true }), p = await c.newPage(); p.on('pageerror', (e) => bad.push(e.message))
  await p.goto(`http://localhost:${port}/`); await p.waitForSelector('.row .dw-bar'); await p.waitForSelector('nav.pair')
  for (const wide of [320, 340, 359, 360]) for (const size of ['', '20px', '24px', '34px']) {
    const wrong = []; await p.evaluate((x) => { document.documentElement.style.fontSize = x }, size); await p.setViewportSize({ width: wide, height: 640 })
    for (const v of VIEWS) { await p.evaluate((x) => { location.hash = `#/${x}` }, v); await p.waitForTimeout(500); wrong.push(...(await p.evaluate(look)).map((x) => `${v || 'map'}: ${x}`)) }
    ok(!wrong.length, `${wide} wide, ${size || 'usual'} text, ${VIEWS.length} views: ${wrong.join(', ') || 'every control is there and clear'}`)
  }
  await p.evaluate(() => { document.documentElement.style.fontSize = ''; location.hash = '#/timeline' }); await p.setViewportSize({ width: 320, height: 640 }); await p.waitForTimeout(500)
  const gone = await p.evaluate(() => { let n = 0; const strip = (l) => { for (let i = l.cssRules.length - 1; i >= 0; i--) { const r = l.cssRules[i]; if (/359(\.\d+)?px/.test(r.conditionText ?? '')) { l.deleteRule(i); n++ } else if (r.cssRules?.length && r.deleteRule) strip(r) } }; for (const s of document.styleSheets) try { strip(s) } catch { /* a sheet from elsewhere */ } return n })
  await p.waitForTimeout(300); ok(gone > 0 && (await p.evaluate(look)).includes('the name and the choice touch'), `and without the rule for narrow phones this check stops it (${gone} taken out)`)
} catch (e) { ok(false, `stopped: ${e.message.split('\n')[0]}`) } finally { await b.close(); await server?.close?.() }
console.log(bad.length ? `\n${bad.length} wrong` : '\nAll clear'); process.exit(bad.length ? 1 : 0)
