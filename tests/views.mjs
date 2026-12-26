// The frame around the six views, in a real browser: node tests/views.mjs [url] [chromium|webkit] [WxH[xt]]
// It needs a build on this Mac, where ?views shows every view. It prints only ids.
import * as pw from 'playwright'
import sharp from 'sharp'
import { startServer } from '../server/server.mjs'
import { lend } from './lend.mjs'

const [urlIn, engine = 'chromium', size = '1280x800'] = process.argv.slice(2)
let server = null, url = urlIn
if (!url) { server = await startServer({ root: 'build/sample', port: +(process.env.PORT ?? 4329), stay: true }); url = `http://localhost:${process.env.PORT ?? 4329}/` }
const [width, height, touch] = size.split('x').map((x) => (x === 't' ? true : +x || x)), on = `${url}?views&plain=timeline` // the Timeline is a plain page of names here, so these hold whatever the views become
const b = await pw[engine].launch(engine === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {})
const bad = [], done = [], ok = (yes, what) => { (yes ? done : bad).push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
const site = await (await fetch(new URL('data/site.json', url))).json(), who = site.people.find((x) => x.id !== 'you' && x.name.known && x.pictures.length)
const fresh = async () => { const p = await (await b.newContext({ viewport: { width, height }, hasTouch: !!touch, deviceScaleFactor: touch ? 2 : 1 })).newPage(); p.said = []; p.got = []; p.on('pageerror', (e) => p.said.push(e.message)); p.on('request', (r) => p.got.push(r.url())); return p }
const hash = (p) => p.evaluate(() => location.hash), W = (p, n) => p.waitForTimeout(n), views = ['tree', 'artifacts', 'timeline', 'places', 'summary']
const go = async (p, h, n = 900) => { await p.evaluate((x) => { location.hash = x }, h); await W(p, n) }
// How many pixels of two pictures differ by more than a hair.
const differs = async (a, b) => { const [x, y] = await Promise.all([a, b].map((s) => sharp(s).removeAlpha().raw().toBuffer())); let n = 0; for (let i = 0; i < x.length; i += 3) if (Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2])) > 3) n++; return n }
const small = width <= 760 || (height <= 480 && !!touch)
// Where a phone's row and its choice at the top lead, or a computer's six names.
const WORD = { tree: ['Tree', 'Tree'], artifacts: ['Artifacts', 'Photos'], timeline: ['Story', 'Timeline'], places: ['Map', 'Places'], summary: ['Story', 'Summary'], map: ['Map', 'Family'] }
const names = (p) => p.locator(small ? '.row nav a' : '.views a'), press = (l, x) => l.filter({ hasText: new RegExp(`^${x}$`, 'i') }).click()
const to = async (p, v) => { if (!small) return press(names(p), v === 'map' ? 'Overview' : v); const [word, choice] = WORD[v], lit = await p.locator('.row [aria-current=page]').innerText(); if (lit !== word) { await press(names(p), word); await W(p, 500) } if (await p.locator('.pair [aria-current=page]').innerText() !== choice) { if (await p.locator('.pair.is-dim').count()) { await p.locator('.sheet-x').click(); await W(p, 500) } await press(p.locator('.pair a'), choice) } }
const lit = async (p) => (small ? [await p.locator('.row [aria-current=page]').innerText(), await p.locator('.pair [aria-current=page]').innerText()] : [await p.locator('.views [aria-current=page]').innerText()]).join(' ')
const focus = (p) => p.evaluate(() => document.activeElement?.tagName)

try {
  // Off: nobody can tell the views are there.
  const off = await fresh(); await off.goto(`${url}#/tree`); await W(off, 1500)
  if (!(await off.locator('.views, .row').count())) ok(!(await off.locator('.view').count()), 'with none ready, a view’s address leads to the map and there’s no switcher'); await off.context().close()

  const p = await fresh(); await p.goto(on); await p.waitForSelector('.hud', { timeout: 60000 })
  // Search is there from the first screen, in the place it keeps.
  {
    const at = () => p.evaluate(() => { const r = document.querySelector('.find').getBoundingClientRect(); return [r.left, r.top].map(Math.round).join() }), a = await p.locator('.find').count() ? await at() : 'none'
    ok(await p.evaluate(() => { const f = document.querySelector('.find-open'), r = f.getBoundingClientRect(); return f.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) }), 'nothing on the first screen covers it')
    if (small) {
      const low = await p.evaluate(() => [...document.querySelectorAll('.row a')].map((e) => Math.round(e.getBoundingClientRect().height))); ok(low.every((h) => h >= 44), `the row's words are at least 44px tall to press (${low})`)
      const gap = await p.evaluate(() => { const f = document.querySelector('.find').getBoundingClientRect(), r = document.querySelector('.row .dw-bar').getBoundingClientRect(); return [Math.round(r.left), Math.round(innerWidth - f.right), Math.round(f.left - r.right)] }); ok(Math.abs(gap[0] - gap[1]) <= 1 && gap[2] === 10, `the first screen has the whole row, in the middle (${gap})`)
      await p.click('.find-open'); await p.waitForSelector('.find.is-open'); await p.keyboard.type(who.name.short); await W(p, 500); ok(await p.locator('[id^=hit-]').count() > 0 && await p.evaluate(() => document.activeElement?.tagName === 'INPUT'), 'pressing it there opens Find Someone, ready to type')
      await p.goBack(); await W(p, 700); ok(await p.locator('.sky:not(.covered)').count() && !(await p.locator('.find.is-open').count()), 'Back returns to the first screen'); await p.click('.find-open'); await p.keyboard.type(who.name.short); await W(p, 500); await p.keyboard.press('Enter'); await p.waitForSelector('.sheet h2', { timeout: 15000 }); await W(p, 1200)
      ok(await hash(p) === `#/person/${who.id}`, 'and picking somebody opens their page'); await p.goto(on); await p.reload(); await p.waitForSelector('.hud', { timeout: 60000 })
    }
    else ok(await p.locator('.find-open').isVisible(), 'Find Someone is on the first screen')
    await W(p, 3000); ok(await at() === a, `and it doesn’t move when the map comes in (${a} ${await at()})`)
  }
  const cam = () => p.evaluate(() => { const c = window.__flight?.cam; return c ? [c.x, c.z, c.d].map((x) => +x.toFixed(3)) : null })
  const came = () => new Set(p.got.flatMap((u) => /assets\/(tree|artifacts|plain|places|summary)-[^/]*\.js/.exec(u)?.[1] ?? [])), code = () => came().size, first = code() // a view can come in two files, and a picture opened before this shares one of the Artifacts'
  await go(p, `#/person/${who.id}`, 6000); let before = await cam()
  for (const v of views) {
    await to(p, v); await p.waitForSelector(`.view[data-view=${v}] h1`, { timeout: 8000 }); await W(p, 200)
    ok(await hash(p) === `#/${v}` && await focus(p) === 'H1' && (await lit(p)).toLowerCase() === (small ? WORD[v].join(' ') : v).toLowerCase(), `${v} opens from the switcher, with its title in focus`)
  }
  ok(first <= 1 && code() === views.length, `each view’s code came when it was opened (${first} before, ${code()} after)`)
  const spot = `#/person/${who.id}${small ? '?on=map' : ''}` // on a phone a page doesn't wait on the map, but a place on it does
  if (small) { await go(p, spot, 2500); before = await cam(); await to(p, 'summary'); await W(p, 400) }
  await to(p, 'map'); await W(p, 1800); const after = await cam()
  ok(await hash(p) === spot && JSON.stringify(before) === JSON.stringify(after), `the map comes back where it was (${before} then ${after})`)
  // A phone passes through a word's other choice on the way to some of them, so there the steps are compared with where they led.
  const now = await hash(p); await p.goBack(); await W(p, 400); ok(/^#\/(summary|places)$/.test(await hash(p)), 'Back returns to the view before'); await p.goForward(); await W(p, 700); ok(await hash(p) === now, 'and forward to the map')
  if (!small) { for (const v of [...views].reverse()) { await p.goBack(); await W(p, 250); if (await hash(p) !== `#/${v}`) ok(false, `Back to ${v}: ${await hash(p)}`) } }

  // The lit word goes back to the start of its view, and closes whatever is over it.
  await go(p, `#/tree/fan/x?person=${who.id}`); await press(names(p), 'Tree'); await W(p, 800); ok(await hash(p) === '#/tree/fan' && !(await p.locator('.view .sheet').count()), `the lit word closes the page and goes back to the start (${await hash(p)})`)
  ok(await p.locator('.pair [aria-current=page]').innerText() === 'Fan', 'and stays in its half')
  await go(p, '#/artifacts'); await to(p, 'tree'); await W(p, 600); ok(await hash(p) === (small ? '#/tree' : '#/tree/fan'), 'coming back to a word finds the half it was left in, and the other is one press away')
  // Nothing to press is under 44, no text is under 15, and it all fits.
  const tight = await p.evaluate(() => [...document.querySelectorAll('.views a, .pair a, .row a, .find-open, .name')].flatMap((e) => { const r = e.getBoundingClientRect(), z = parseFloat(getComputedStyle(e).fontSize); const h = e.closest('.dw-bar')?.getBoundingClientRect().height ?? r.height; return r.width >= 44 && h >= 44 && (z >= 15 || !e.innerText) && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight ? [] : [`${e.innerText || 'find'} ${Math.round(r.width)}x${Math.round(r.height)} at ${z}px`] })); ok(!tight.length, `everything in it is big enough and on the screen ${tight}`)
  const lens = () => p.evaluate(() => [...document.querySelectorAll('.dw-bar')].filter((b) => b.checkVisibility() && b.querySelector('.dw-lens') && b.querySelector('[aria-current]')).map((b) => { const l = b.querySelector('.dw-lens').getBoundingClientRect(), a = b.querySelector('[aria-current]').getBoundingClientRect(); return Math.round(Math.max(Math.abs(l.left - a.left), Math.abs(l.width - a.width))) }))
  await go(p, '#/timeline', 900); const under = await lens(); ok(under.length > 0 && under.every((x) => x <= 1), `the lens is under the lit word (${under})`)
  // Nothing in the frame lies on anything else in it.
  const crossed = () => p.evaluate(() => { const all = [...document.querySelectorAll('.name, .pair, .views, .find, .row > *')].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => [e.className || e.tagName, e.getBoundingClientRect()]), hit = []; for (const [i, [n, a]] of all.entries()) for (const [m, c] of all.slice(i + 1)) if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) hit.push(`${n} on ${m}`); return hit })
  for (const at of ['#/', '#/tree', '#/artifacts', '#/places']) { await go(p, at, 700); const hit = await crossed(); if (hit.length) ok(false, `${at}: ${hit}`) }
  // What scrolls under the bar can't be read through it.
  await go(p, '#/tree'); ok(await p.evaluate(() => { const v = document.querySelector('.view'), a = getComputedStyle(v, '::after'), bar = [...document.querySelectorAll('.views, .row')].find((x) => x.checkVisibility()).getBoundingClientRect(); const solid = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--edge-of-bar')) || innerHeight - bar.top; return a.opacity === '1' && a.maskImage !== 'none' && Math.abs(innerHeight - bar.top - solid) < 3 }), 'a page is gone by the time it reaches the bar')
  await go(p, '#/summary'); await p.locator('.name').click(); await W(p, 100); ok(await p.evaluate(() => /^url/.test(document.querySelector('.name-map').style.getPropertyValue('--strip'))), 'the name unfolds a real piece of the map, even from another view'); await W(p, 1500); ok(await hash(p) === '#/' && await p.locator('.sky').isVisible(), 'the name goes home from a view')
  // Closer without a wheel: the map pressed twice, and plus and minus from anywhere.
  if (!touch) {
    const d = () => p.evaluate(() => window.__flight.cam.d), d0 = await d(); await p.mouse.dblclick(width * .72, height * .6); await W(p, 1600); const d1 = await d(); ok(d1 < d0 * .8, `pressing the map twice goes closer (${d0.toFixed(1)} to ${d1.toFixed(1)})`)
    await p.locator('.name').focus(); await p.keyboard.press('-'); await W(p, 1500); const d2 = await d(); await p.keyboard.press('+'); await W(p, 1500); ok(d2 > d1 * 1.2 && await d() < d2 * .85, 'and so do plus and minus, wherever the focus is')
  }
  // The room the map keeps for the frame, in pixels, with 76 more under the first tip.
  const pad = () => p.evaluate(() => { const i = window.__flight.inset?.(); return i && [i.top, i.right, i.bottom - (document.querySelector('.hint') ? 76 : 0), i.left].join() }); await go(p, '#/', 1200)
  if (await pad()) {
    const at = await pad(); ok(at === (small ? '0,0,98,0' : '76,0,104,0'), `the map keeps room for the frame and nothing else (${at})`)
    if (small) { await p.setViewportSize({ width: height, height: width }); await W(p, 700); const over = await pad(); await p.setViewportSize({ width, height }); await W(p, 700); ok(over === '54,0,68,0' && await pad() === at, `and only what the name and the row take when it's held sideways (${over})`) }
  }
  // A view that scrolls and has a list of names: the first one that's still like that.
  let list = ''; for (const v of ['timeline', 'artifacts']) { await go(p, `#/${v}`); if (await p.evaluate(() => { const e = document.querySelector('.view-in'); return !!e && e.scrollHeight > e.clientHeight + 200 && e.querySelectorAll('button').length > 12 })) { list = v; break } }
  if (small) {
    // The top of a phone. The clock's own space can only be put on in Chrome's engine.
    const cdp = engine === 'chromium' ? await p.context().newCDPSession(p) : null, clock = cdp ? 59 : 0
    if (cdp) { await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59, topMax: 59, bottom: 34, bottomMax: 34 } }); await W(p, 500) }
    const veil = await p.evaluate(() => { const e = document.querySelector('.mist.is-top'), c = getComputedStyle(e), r = e.getBoundingClientRect(); return { shown: c.display === 'block' && c.visibility === 'visible', press: c.pointerEvents, top: r.top, tall: r.height, fades: /linear-gradient/.test(c.maskImage || c.webkitMaskImage) } })
    ok(veil.shown && veil.press === 'none' && veil.top === 0 && veil.fades && Math.abs(veil.tall - clock - Math.min(96, height * 0.18)) < 1, `the map fades under the clock (${clock}px of its own space), and can still be pressed there (${JSON.stringify(veil)})`)
    // And by eye, over black in place of the map: the first line of the screen is the page's own color, and it goes from there to nothing with no edge in it.
    const mist = await p.evaluate(() => { document.head.insertAdjacentHTML('beforeend', '<style id="bare">body * { visibility: hidden !important } .mist.is-top { visibility: visible !important } html, body { background: #000 !important }</style>'); return getComputedStyle(document.documentElement).getPropertyValue('--dw-mist').trim() })
    const strip = await sharp(await p.screenshot({ clip: { x: 0, y: 0, width: 20, height: Math.round(clock + 110) } })).removeAlpha().raw().toBuffer({ resolveWithObject: true }), lines = Array.from({ length: strip.info.height }, (_, y) => strip.data[y * strip.info.width * 3 + 1]); await p.evaluate(() => document.querySelector('#bare').remove())
    const jump = Math.max(...lines.slice(1).map((v, i) => Math.abs(v - lines[i]))); ok(Math.abs(lines[0] - parseInt(mist.slice(3, 5), 16)) <= 2 && lines.at(-1) <= 2 && jump <= 8, `and the fade starts in the page's own color and has no edge in it (from ${lines[0]} to ${lines.at(-1)}, at most ${jump} from one line to the next)`)
    await go(p, '#/everyone', 700); const head = await p.evaluate(() => { const y = (s) => Math.round(document.querySelector(s).getBoundingClientRect().top); return { name: y('.name'), first: y('.view h1'), mask: getComputedStyle(document.querySelector('.view'), '::after').maskImage } })
    ok(head.name === 10 + clock && head.first === 88 + clock && head.mask.includes(`${62 + clock}px`) && head.mask.includes(`${102 + clock}px`) && head.mask.split('rgb').length >= 9, `a page starts under the name and fades by it (${head.name}, ${head.first})`)
    if (cdp && await pad()) { await go(p, '#/person/' + who.id, 1500); const [t] = (await pad()).split(','); ok(+t === 64 + clock, `with a page open, the map keeps a face clear of the name and the clock (${t})`) }
    // Larger type, as somebody sets it in the browser: two rows of two, and only then.
    const room = ([at, plain]) => {
      const $ = (x) => document.querySelector(x).getBoundingClientRect(), text = (x) => { const r = document.createRange(); r.selectNodeContents(x); return r.getBoundingClientRect() }, out = [], bar = $('.row .dw-bar'), words = [...document.querySelectorAll('.row .dw-bar > a')].map(text), find = $('.find')
      if (words.some((a) => a.right > bar.right - 4 || a.left < bar.left + 4) || words.some((a, n) => words.some((c, m) => m > n && Math.min(a.right, c.right) > Math.max(a.left, c.left) - 4 && Math.min(a.bottom, c.bottom) > Math.max(a.top, c.top)))) out.push(`words at ${at}`)
      if (Math.abs(find.top + find.bottom - bar.top - bar.bottom) > 2 || find.left < bar.right + 6) out.push(`search at ${at}`)
      if (plain && bar.height !== 52) out.push(`two rows at ${at}`)
      if ($('.pair').left < $('.name .dw-case').right + 4) out.push(`the choices at ${at}`); return out
    }
    const large = []; for (const wide of [360, 390, 430]) for (const v of ['tree', 'timeline', 'artifacts']) for (const px of ['', '22px', '27px', '34px']) {
      await p.evaluate((x) => { document.documentElement.style.fontSize = x }, px); await p.setViewportSize({ width: wide, height: height - 1 }); await p.setViewportSize({ width: wide, height }); await go(p, `#/${v}`, 160)
      large.push(...await p.evaluate(room, [`${wide} ${v} ${px}`, !px]))
    }
    await p.evaluate(() => { document.documentElement.style.fontSize = '' }); await p.setViewportSize({ width, height: height - 1 }); await p.setViewportSize({ width, height }); await W(p, 300); ok(!large.length, `in large type every word at the top and bottom has its room ${large.join(', ')}`)
    // A phone can also enlarge the words after our own sizes are worked out, which no size of ours can cap.
    const m = await (await b.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage(), twice = []; await m.goto(`${on}#/timeline`); await m.waitForSelector('.view h1')
    for (const wide of [360, 390, 430]) for (const [px, more] of [['', '150%'], ['150%', '150%'], ['150%', '200%']]) for (const v of ['timeline', 'artifacts']) { await m.evaluate(([x, y]) => { const s = document.documentElement.style; s.fontSize = x; s.webkitTextSizeAdjust = s.textSizeAdjust = y }, [px, more]); await m.setViewportSize({ width: wide, height }); await go(m, `#/${v}`, 250); twice.push(...await m.evaluate(room, [`${wide} ${v} ${px} ${more}`, false])); twice.push(...await m.evaluate((at) => { const r = document.createRange(), c = document.querySelector('.name .dw-case'); r.selectNodeContents(c); const n = r.getBoundingClientRect(), f = c.getBoundingClientRect(); return [...(n.right > f.right || n.left < f.left ? [`the sign at ${at}`] : []), ...(document.querySelector('.skip').getBoundingClientRect().bottom > 0 ? [`the hidden link at ${at}`] : [])] }, `${wide} ${v} ${px} ${more}`)) }
    ok(!twice.length, `and when the phone enlarges it again ${twice.join(', ')}`); await m.context().close()
    if (cdp) { await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: {} }); await W(p, 300) }
    await go(p, `#/${list || 'timeline'}?person=${who.id}`, 900); ok(await p.evaluate(() => +getComputedStyle(document.querySelector('.name')).zIndex > 6), 'the name is dimmed once, by itself'); ok(await p.locator('.name.is-dim').count() === 1 && await p.evaluate(() => document.querySelector('.pair.is-dim') && !document.querySelector('.pair').inert && document.querySelector('.name').inert && !document.querySelector('.row .dw-bar').inert), 'an open page dims the name and the choices, and the choices and the row still work')
    const veiled = () => p.evaluate(() => getComputedStyle(document.querySelector('.view'), '::before').backgroundImage.includes('rgb(166, 173, 182)')), still = await veiled(); await p.evaluate(() => { document.querySelector('.view-in').scrollTop = 200 }); await W(p, 300); ok(!still && await veiled(), 'what has moved up behind the name stays covered with a page open'); await p.evaluate(() => { document.querySelector('.view-in').scrollTop = 0 }); await W(p, 300)
    ok(await p.evaluate(() => { const a = getComputedStyle(document.querySelector('.view'), '::after'), e = document.querySelector('.view .sheet'); return a.opacity === '1' && +a.zIndex >= +getComputedStyle(e).zIndex && a.backgroundColor === getComputedStyle(e, '::before').backgroundColor }), 'the open page ends before the row, in its own color')
    await p.evaluate(() => document.querySelector('.view .sheet').classList.add('full')); await W(p, 300); ok(await p.evaluate(() => ['.name', '.pair'].every((x) => getComputedStyle(document.querySelector(x)).opacity === '0')), 'a page pulled all the way up has the top to itself'); await p.evaluate(() => document.querySelector('.view .sheet').classList.remove('full'))
    const top = await p.evaluate(() => { const r = document.querySelector('.row').getBoundingClientRect(); return !!document.elementFromPoint(r.left + 60, r.top + 20)?.closest('.row') }); ok(top, 'the row is on top of the open page'); await go(p, '#/person/' + who.id, 2000)
    const seen = () => p.locator('.row').isVisible(), upright = await seen(); await p.locator('.sheet .who-face, .sheet .print-of').first().click(); await p.waitForSelector('.ar-open h2', { timeout: 8000 }); const over = await seen(); await p.setViewportSize({ width: height, height: width }); await W(p, 400); const side = await seen(); await p.goBack(); await W(p, 900); const after2 = await seen(); await p.setViewportSize({ width, height }); await W(p, 400); ok(upright && over && !side && after2, `a picture on a phone held sideways has the screen to itself, and the row comes back (${[upright, over, side, after2]})`)
    await go(p, `#/person/${who.id}`, 2500); const behind = await p.evaluate(() => { const s = document.querySelector('.sheet').getBoundingClientRect(), r = document.querySelector('.row').getBoundingClientRect(); return [Math.round(s.bottom), Math.round(r.top)] }); ok(behind[0] > behind[1], `an open page goes on behind the row (${behind})`); ok(await p.evaluate(() => { const s = document.querySelector('.sheet-scroll'); s.scrollTop = 1e6; return s.lastElementChild.getBoundingClientRect().bottom <= document.querySelector('.row').getBoundingClientRect().top + 1 }), 'and its last line can be scrolled clear of it')
    await p.click('.find-open'); await p.waitForSelector('.find.is-open'); await W(p, 300); ok(!(await p.locator('.row').isVisible()), 'the row steps aside for Find someone'); await p.goBack(); await W(p, 600); ok(await p.locator('.row').isVisible(), 'and comes back')
  }

  // Under an open page's last line there's nothing to read: not its own words, and not the view's. The view is scrolled until some of its words are right there.
  // A phone's page goes on below its row, from its top, and it's looked at once more with the fade taken away, when that has to show.
  const wordy = []
  // The made-up wall is too short to bring a caption down there on a computer, so it's lent more pictures, in a window of its own.
  const own = p, lent = small || urlIn ? p : await fresh(); if (lent !== p) { await lend(lent); await lent.goto(`${on}#/artifacts`); await lent.waitForSelector('.ar-hung button') }
  for (const v of [...views, 'everyone']) {
    const p = v === 'artifacts' ? lent : own
    await go(p, '#/' + v, 700); await p.evaluate(() => { const e = document.querySelector('.view-in'); if (e && e.scrollHeight > e.clientHeight + 300) e.scrollTop = 140 })
    await go(p, v === 'everyone' ? `#/everyone/${who.id}` : `#/${v}?person=${who.id}`, 1200); if (small) await p.evaluate(() => { document.querySelector('.view .sheet-scroll').scrollTop = 0 })
    // From the page's own blank, 12px above its edge, to the bottom of the screen. A phone's page goes on below the screen, so there it's from the top of the row.
    const foot = await p.evaluate(() => { const r = document.querySelector('.view .sheet').getBoundingClientRect(), row = document.querySelector('.row')?.getBoundingClientRect(), y = Math.ceil(r.bottom > innerHeight ? row.top : r.bottom - 12), round = r.bottom > innerHeight ? 0 : 28, x = Math.max(0, Math.ceil(r.left)) + round // inside its round corners, where the view can be seen
      document.head.insertAdjacentHTML('beforeend', '<style id="no-bar">.views, .row, .find { visibility: hidden !important }</style>'); return { x, y, width: Math.min(innerWidth, Math.floor(r.right)) - round - x, height: innerHeight - y } })
    const there = v !== 'places' && await p.evaluate((foot) => {
      const box = document.querySelector('.view-in'), near = () => [...(box?.querySelectorAll('*') ?? [])].filter((e) => !e.closest('.sheet') && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 2)).flatMap((e) => { const w = document.createRange(); w.selectNodeContents(e); return [...w.getClientRects()] }).filter((r) => r.height && r.right > foot.x + 20 && r.left < foot.x + foot.width - 20), y = foot.y + 22
      for (const r of near().sort((a, b) => Math.abs(a.top - y) - Math.abs(b.top - y)).slice(0, 12)) { const was = box.scrollTop; box.scrollTop += r.top - y; if (Math.abs(box.scrollTop - was - (r.top - y)) < 2) return true; box.scrollTop = was } return false
    }, foot); if (there) { wordy.push(v); await W(p, 400) }
    // The wall's pictures go on under the page and the bar on a computer. Their captions don't, so there it's only the words that are looked for.
    if (v === 'artifacts' && !small) await p.evaluate(() => document.head.insertAdjacentHTML('beforeend', '<style id="no-prints">.ar-wall .dw-print { visibility: hidden !important }</style>'))
    const shot = () => p.screenshot({ clip: foot }), all = await shot()
    await p.evaluate((map) => document.head.insertAdjacentHTML('beforeend', `<style id="no-words">${map ? '' : '.view-in, '}.sheet-scroll { visibility: hidden !important }</style>`), v === 'places'); // its map goes on beside the page, as it should
    await W(p, 200); const none = await shot(); let bare = none
    if (small || there) { await p.evaluate(() => { document.querySelector('#no-words').disabled = true; document.head.insertAdjacentHTML('beforeend', '<style id="no-fade">.view.view.view::after, .ar-wall.ar-wall::before { display: none !important }</style>') }); await W(p, 200); bare = await shot() }
    const off = await differs(all, none), would = await differs(bare, none); await p.evaluate(() => { for (const x of ['#no-bar', '#no-words', '#no-fade', '#no-prints']) document.querySelector(x)?.remove() })
    ok(foot.height > 50 && off < 9 && (!(small || there) || would > 500), `nothing shows under the foot of a page over ${v} (${foot.height}px, ${off} pixels${small || there ? `, and ${would} without its fade` : ''}${there ? ', with words of its own there' : ''})`)
  }
  if (lent !== own) await lent.context().close()
  ok(wordy.length > 0, `and some views had words to put there (${wordy.join(', ')})`)

  // A person's page over that view.
  if (list) {
  await go(p, `#/${list}`); await p.evaluate(() => { document.querySelector('.view-in').scrollTop = 90 }); await W(p, 200); const depth = await p.evaluate(() => document.querySelector('.view-in').scrollTop)
  const fades = () => p.evaluate(() => { const c = getComputedStyle(document.querySelector('.view'), '::after'); return [+c.getPropertyValue('--head-fade'), +c.getPropertyValue('--foot-fade')].join() }); await W(p, 300); const mid1 = await fades(); await p.evaluate(() => { document.querySelector('.view-in').scrollTop = 1e6 }); await W(p, 500); const end1 = await fades(); await p.evaluate(() => { document.querySelector('.view-in').scrollTop = 0 }); await W(p, 500); const top1 = await fades(); await p.evaluate(() => { document.querySelector('.view-in').scrollTop = 90 }); await W(p, 300)
  ok(`${top1} ${mid1} ${end1}` === '0,1 1,1 1,0', `words fade under the name once they've moved, and before the bar until the end (${top1} ${mid1} ${end1})`)
  const button = p.locator('.view-in button').nth(12); await button.click(); await p.waitForSelector('.view .sheet h2'); await W(p, 600)
  ok((await hash(p)).startsWith(`#/${list}?person=`) && await focus(p) === 'H2', 'a page opens over the view, with the name in focus'); const steps = await p.evaluate(() => history.length)
  // Nothing behind a page, a card or what somebody types in shows through it.
  const clear = await p.evaluate(() => { const probe = document.createElement('i'); probe.className = 'dw dw-glass is-read dw-card'; document.querySelector('.view').append(probe); const c = [getComputedStyle(document.querySelector('.view .sheet'), '::before'), getComputedStyle(probe)].map((x) => `${x.backgroundColor} ${x.opacity}`); probe.remove(); return c }); ok(clear.every((x) => /^rgb\(.* 1$/.test(x)), `a page and a card are solid (${clear})`)
  await p.keyboard.press('Escape'); await W(p, 700)
  ok(await hash(p) === `#/${list}` && !(await p.locator('.view .sheet').count()), 'Escape closes it back to the view'); ok(await p.evaluate(() => document.querySelector('.view-in').scrollTop) === depth, 'and the view hasn’t moved')
  ok(await button.evaluate((x) => x === document.activeElement), 'and the button that opened it has the focus again'); ok(await p.evaluate(() => history.length) === steps, 'without adding a step')
  await go(p, '#/tree'); await go(p, `#/${list}`, 200); await p.goBack(); await W(p, 300); await p.goBack(); await W(p, 500); ok(await p.evaluate(() => document.querySelector('.view-in').scrollTop) === depth, 'Back to a view finds it scrolled to where it was')
  }
  await go(p, '#/timeline')
  if (!touch) { await p.keyboard.press('/'); await p.waitForSelector('.find.is-open'); await p.keyboard.type(who.name.short); await W(p, 400); await p.keyboard.press('Enter'); await W(p, 900); ok(await hash(p) === `#/timeline?person=${who.id}`, 'Find someone opens their page over the view') }
  // The room the page takes reaches the view, as the numbers a view would slide by.
  const room = () => p.evaluate(() => { const s = document.querySelector('.view .sheet'); return s ? Math.round(innerWidth - s.offsetLeft) : 0 })
  if (!touch) { await go(p, `#/tree?person=${who.id}`, 1200); const mid = await p.evaluate(() => { const b = document.querySelector('.views').getBoundingClientRect(), s = document.querySelector('.view .sheet').getBoundingClientRect(); const c = document.querySelector('.pair').getBoundingClientRect(); return [Math.round(b.left + b.width / 2), Math.round(b.top - s.bottom), Math.round(s.top - c.bottom)] }); ok(Math.abs(mid[0] - width / 2) <= 1 && mid[1] >= 15 && mid[2] >= 0 && await p.locator('.pair').isVisible(), `the bar and the choices hold still, and a page stops above the one and below the other (${mid})`); const w = await room(), has = await p.evaluate(() => document.querySelector('.view-in').dataset.inset); ok(w > 24 && has === `${w} 0`, `the view knows the room a page takes (${has})`); await go(p, '#/tree', 900); ok(await p.evaluate(() => document.querySelector('.view-in').dataset.inset) === '0 0', 'and that it’s given back') }
  ok(!p.said.length, `no errors${p.said.length ? `: ${[...new Set(p.said)].join(' | ')}` : ''}`); await p.context().close()

  // A picture opened over a view covers the frame, the name too.
  const c = await fresh(); await c.goto(`${on}#/artifacts`); await c.waitForSelector('.view h1'); await W(c, 300); await c.evaluate(() => { const e = document.createElement('i'); e.dataset.cover = ''; document.querySelector('.view').append(e) }); await W(c, 100)
  ok(await c.evaluate(() => ['.name', '.pair', '.views', '.find', '.row'].filter((x) => { const e = document.querySelector(x); return e && getComputedStyle(e).visibility === 'visible' }).join()) === (small ? '.row' : ''), 'an open picture has the page to itself, and a phone keeps its row'); await c.context().close()

  // A shared link, with nothing before it.
  const s = await fresh(); await s.goto(`${on}#/timeline/1880?person=${who.id}`); await s.waitForSelector('.view .sheet h2', { timeout: 15000 }); await W(s, 600)
  ok(await focus(s) === 'H2', 'a link to a page over a view opens both'); ok(!(await s.evaluate(() => window.__flight)) && !s.got.some((u) => /parts\/flight/.test(u)), 'and loads nothing of the map')
  await s.locator('.view .sheet-x').click(); await W(s, 600); ok(await hash(s) === '#/timeline/1880', 'closing it stays in the view')
  await go(s, '#/summary?person=nobody-here', 600); ok(/can.t find/i.test(await s.locator('.view').innerText()), 'an old link says so'); await s.context().close()

  // Somebody living has a parent who isn't in the file: nothing on the page says so.
  const g = await fresh(), lone = []; await g.route(/data\/first-[^/]*\.json/, async (r) => { const x = await (await r.fetch()).json(); for (const q of x.people) if (q.living && q.back === 1) for (const y of q.parents) if (!y.id) { y.role = 'father'; lone.push(q.id) } await r.fulfill({ json: x }) })
  await g.goto(`${on}#/timeline`); await g.waitForSelector('.view h1'); await g.click('.find-open'); await g.waitForSelector('.find-near li'); await W(g, 300)
  const alone = (q) => g.locator(q).evaluateAll((all) => [all.length, all.filter((x) => /^\W*(grand|step)?(father|mother|parent)\W*$/i.test(x.innerText)).length])
  const near = await alone('.find-near li'); await g.keyboard.type('grandfather'); await W(g, 500); const typed = await alone('.found li'); await go(g, '#/everyone', 900); const every = await alone('.every li')
  ok(lone.length && [near, every].every((x) => x[0] > 1) && ![near, typed, every].some((x) => x[1]), `Find Someone and Everyone have no row for a missing parent of somebody living (${near} ${typed} ${every})`);
  ok(await g.evaluate(() => { const n = document.querySelector('.name'), r = n.getBoundingClientRect(), h = document.querySelector('.every h1').getBoundingClientRect(); return n.checkVisibility() && r.bottom <= h.top && document.querySelector('.every li').innerText.length > 2 }), 'Everyone has the same name on it as every view, above its title')
  if (touch) { await go(g, `#/everyone/${who.id}`, 1200); await g.setViewportSize({ width: height, height: width }); await W(g, 700); ok(await g.evaluate(() => getComputedStyle(document.querySelector('.every'), '::before').opacity) === '0' && !(await g.locator('.name.is-dim').count()), 'held sideways, an open page dims nothing') }
  // Everyone makes room for a page and for search: no name is ever under either, whoever was pressed stays where they were, and closing puts the list back.
  if (!touch) for (const wide of [1440, 1280, 1024]) {
    await g.setViewportSize({ width: wide, height: 900 }); await go(g, '#/everyone', 700); await g.evaluate(() => { document.querySelector('.every-in').scrollTop = 260 }); await W(g, 150)
    const list = () => g.evaluate(() => { const e = document.querySelector('.every-in'), at = [...document.querySelectorAll('.every-in li')].map((x) => { const r = document.createRange(); r.selectNodeContents(x); const b = r.getBoundingClientRect(); return [x.getBoundingClientRect().left, b.right, b.top, b.height] }), side = document.querySelector('.every .sheet, .find-results')?.getBoundingClientRect().left ?? innerWidth
      return { cols: new Set(at.map((x) => Math.round(x[0]))).size, left: Math.round(Math.min(...at.map((x) => x[0]))), clear: Math.round(side - Math.max(...at.map((x) => x[1]))), y: e.scrollTop, on: Math.round(document.querySelector('.every-in [aria-current]')?.getBoundingClientRect().top ?? 0) } })
    const whole = await list(), nth = await g.locator('.every-in li button').evaluateAll((all) => { const seen = all.map((x, i) => [i, x.getBoundingClientRect()]).filter(([, r]) => r.top > 150 && r.bottom < innerHeight - 170); return seen.sort((a, b) => b[1].left - a[1].left)[0][0] })
    const y = await g.locator('.every-in li button').nth(nth).evaluate((x) => Math.round(x.getBoundingClientRect().top)); await g.locator('.every-in li button').nth(nth).click(); await g.waitForSelector('.every .sheet h2'); await W(g, 700); const beside = await list()
    await g.keyboard.press('Escape'); await W(g, 700); const back = await list(), cols = { 1440: 2, 1280: 1, 1024: 1 }[wide]
    ok(whole.cols === (wide < 1200 ? 2 : 3) && beside.cols === cols && beside.clear >= 16 && Math.abs(beside.on - y) <= 1 && (wide < 1200 || beside.left === whole.left) && back.y === whole.y && back.cols === whole.cols, `at ${wide}, Everyone makes room for a page (${JSON.stringify([whole, beside, back, y])})`)
    await g.click('.find-open'); await W(g, 600); const hunt = await list(); await g.keyboard.type(who.name.short); await W(g, 300); await g.keyboard.press('Enter'); await W(g, 60); const moved = await g.evaluate(() => document.querySelector('.every-in').scrollTop); await W(g, 700); const then = await list()
    ok(hunt.cols === cols && hunt.clear >= 16 && then.y === hunt.y && moved === hunt.y && then.left === hunt.left, `and for search, and a page opened from it moves nothing (${JSON.stringify([hunt, then])})`); await g.keyboard.press('Escape'); await W(g, 600)
  }
  if (!touch) await g.setViewportSize({ width, height })
  // The × has clear space around it at every width and size of type: 12px from the portrait, and nothing of the name under it.
  if (small && height > width) {
    const near = [], face = site.people.find((x) => x.name.known && x.pictures.some((q) => q.face) && x.id !== 'you'); await go(g, `#/everyone/${face.id}`, 1200)
    for (const w of [320, 360, 390, 430]) for (const px of ['', '20px', '24px', '34px']) { await g.setViewportSize({ width: w, height }); await g.evaluate((x) => { document.documentElement.style.fontSize = x }, px); await W(g, 120)
      const gap = await g.evaluate(() => { const x = document.querySelector('.every .sheet-x').getBoundingClientRect(), t = document.createRange(); t.selectNodeContents(document.querySelector('.every .sheet h2')); const far = (r) => Math.max(r.left - x.right, x.left - r.right, r.top - x.bottom, x.top - r.bottom); return [far(document.querySelector('.every .who-face .dw-round').getBoundingClientRect()), Math.min(...[...t.getClientRects()].map(far))].map(Math.round) })
      if (gap[0] < 12 || gap[1] < 4) near.push(`${w} ${px}: ${gap}`) }
    await g.evaluate(() => { document.documentElement.style.fontSize = '' }); await g.setViewportSize({ width, height }); ok(!near.length, `the × has clear space beside a portrait and a name (${near.join(' | ')})`)
  }
  // The small name at the top of a phone's page keeps 12px from the ×, however long it is, and a label never stands alone as a link.
  if (small && height > width) {
    const long = [...site.people].filter((x) => x.name.known && x.lines.length > 2).sort((x, y) => y.name.short.length - x.name.short.length)[0]; await go(g, `#/everyone/${long.id}`, 1200)
    const got = await g.evaluate(async () => { const s = document.querySelector('.every .sheet-scroll'); s.scrollTop = 1e5; await new Promise((r) => setTimeout(r, 400)); const n = document.querySelector('.every .sheet-name'), t = document.createRange(); t.selectNodeContents(n); return [Math.round(document.querySelector('.every .sheet-x').getBoundingClientRect().left - t.getBoundingClientRect().right), [...document.querySelectorAll('.life > .told .how-is, .line-of .how-is')].map((x) => x.innerText).join()] })
    ok(got[0] >= 12 && /^(How We Know,?)+$/.test(got[1]), `the small name keeps clear of the ×, and the links say How We Know (${got})`)
  }
  // A page that would stop just short of the line it can reach goes all the way, so no sliver of what's under it shows.
  if (small && height > width) {
    await go(g, `#/everyone/${who.id}`, 1200); const tops = []
    for (const short of [10, 40]) { await g.evaluate((n) => { const s = document.querySelector('.every .sheet-scroll'), e = s.parentElement; s.style.cssText = `flex: none; box-sizing: border-box; max-height: none; height: ${parseFloat(getComputedStyle(e).maxHeight) - parseFloat(getComputedStyle(e).paddingBottom) - n}px` }, short); await W(g, 400); tops.push(await g.evaluate(() => Math.round(document.querySelector('.every .sheet').getBoundingClientRect().top))) }
    ok(tops.join() === '64,104', `a page 10px short of the top line goes up to it, and one 40px short stays (${tops})`)
  }
  { await go(g, '#/everyone', 700); const rows = await g.locator('.every-in li button').evaluateAll((all) => all.map((b) => { const [n, s] = b.querySelector('.words-of').children, r = b.getBoundingClientRect(), f = b.querySelector('.dw-round')?.getBoundingClientRect(), a = n.getBoundingClientRect(), l = s.getBoundingClientRect(); return { high: Math.round(r.height), under: !s.innerText || l.top >= a.bottom - 1 && Math.abs(l.left - a.left) < 1, face: !f || Math.abs((f.top + f.bottom) / 2 - (a.top + l.bottom) / 2) < 1.5 && (f.right <= a.left || f.left >= Math.max(a.right, l.right) - 1) && f.width === 40 } })
    ), high = rows.map((x) => x.high).sort((a, b) => a - b); ok(high[0] === 57 && high[high.length >> 1] === 57 && rows.every((x) => x.under && x.face), `every row in Everyone is the same shape, with its line under the name (${high[0]} to ${high.at(-1)})`) }
  // Everyone's own layout stays out of a page that's open over it.
  if (!touch) { await go(g, `#/everyone/${who.id}`, 1200); const over = await g.evaluate(() => { const s = document.querySelector('.every .sheet').getBoundingClientRect(), w = document.querySelector('.every .sheet-scroll').getBoundingClientRect(); return [Math.round(document.querySelector('.views').getBoundingClientRect().top - s.bottom), Math.round(s.width - w.width)] }); ok(over[0] >= 15 && over[1] === 0, `a page over Everyone stops above the bar and fills its panel (${over})`) } await g.context().close()

  // A picture that isn't the family's says so in the same words everywhere. The files' own word for it is never on the screen, or read out.
  const t = await fresh(), shown = [], old = []; await t.route(/data\/[^/]*\.json/, async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replace(/"kind":"(Photo|Record)"/g, '"kind":"From the time"').replace(/("kind":"From the time"[^{}]*?"label":)(null|"[^"]*")/g, '$1"From the time"') }) })
  await t.goto(`${on}#/timeline`); await t.waitForSelector('.view h1'); const read = async (at) => { const x = await t.evaluate(() => [document.body.innerText, [...document.body.querySelectorAll('*')].flatMap((e) => ['aria-label', 'alt', 'title', 'placeholder'].map((a) => e.getAttribute(a) ?? '')).join(' ')].join(' ')); if (/not from the family/i.test(x)) shown.push(at); if (/from the time/i.test(x)) old.push(at) }
  for (const v of views) { await go(t, `#/${v}`, 900); await read(v) }
  await go(t, '#/artifacts', 900); await t.locator('.ar-hung button').first().click(); await W(t, 1200); await read('a picture open'); const how = t.locator('button', { hasText: 'How We Know' }).first(); if (await how.count()) { await how.click(); await W(t, 200); await read('how we know') } await t.keyboard.press('Escape'); await W(t, 700)
  const kept = site.people.find((x) => x.id !== 'you' && x.name.known && x.pictures.length > 1); await go(t, `#/timeline?person=${kept.id}`, 1200); await read('a page'); await t.locator('.sheet .print-of').first().click(); await W(t, 1500); await read('its picture')
  ok(shown.includes('a page') && shown.includes('its picture') && !old.length, `a picture that isn’t the family’s says “Not from the family” (${shown}), and never the old words (${old})`); await t.context().close()

  // A page says how sure we are of somebody's years, even when a line under it gives the same years on record.
  { const d = await fresh(), whose = site.people.filter((x) => x.born && x.died && !x.living && x.back > 2).slice(0, 3).map((x) => x.id)
    const told = (id) => { const p = site.people.find((x) => x.id === id); return { text: `Lived from ${p.born.year} to ${p.died.year}.`, label: 'On record', source: 'A page' } }
    await d.route(/data\/[^/]*\.json/, async (r) => { const res = await r.fetch(), x = await res.json(); for (const id of whose) { const p = Array.isArray(x.people) ? x.people.find((y) => y.id === id) : x.people[id]; if (p?.born) p.born.label = 'Probably'; if (p?.lines) p.lines.unshift(told(id)) } await r.fulfill({ response: res, json: x }) })
    await d.goto(`${on}#/timeline`); await d.waitForSelector('.view h1'); const said = []; for (const id of whose) { await go(d, `#/timeline?person=${id}`, 900); said.push(await d.locator('.sheet .years').innerText()) }
    ok(said.length === 3 && said.every((x) => /^probably \d/i.test(x)), `a page never leaves out that somebody's years are only probable (${said})`); await d.context().close() }

  // One view's files never come.
  const n = await fresh(); await n.goto(`${on}#/timeline`); await n.waitForSelector('.view h1'); await n.route(/assets\/places-[^/]*\.js/, (r) => r.abort()); await go(n, '#/places', 1500)
  ok(/didn.t open/i.test(await n.locator('.view [role=alert]').innerText()), 'a view that doesn’t load says so'); await to(n, 'tree'); await W(n, 500); ok(await n.locator('.view h1').count(), 'and the others still open'); await n.context().close()
} catch (e) { ok(false, `stopped: ${e.message.split('\n')[0]}`) } finally { await b.close(); await server?.close?.() }
console.log(`${engine} ${size}: ${done.length} ok, ${bad.length} not`); process.exit(bad.length ? 1 : 0)
