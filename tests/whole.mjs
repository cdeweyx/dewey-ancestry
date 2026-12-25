// A picture that may only be shown whole is never trimmed, and is never a round face, in any view: node tests/whole.mjs [chromium|webkit]
// It needs a build on this Mac. Every picture of the made-up family gets the mark here, three odd shapes among them, and every view is asked to show them.
// Then the same visit without the mark, to be sure this sees a trimmed picture when there is one.
import * as pw from 'playwright'
import sharp from 'sharp'
import { startServer } from '../server/server.mjs'

const [engine = 'chromium'] = process.argv.slice(2), port = +(process.env.PORT ?? 4343), server = await startServer({ root: 'build/sample', port, stay: true }), url = `http://localhost:${port}/`
const b = await pw[engine].launch(engine === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {})
const bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
// A standing photo, a wide one of a team, and a long strip of a page. `odd-` is only ever in their addresses.
const ODD = { tall: ['Photo', 700, 1500], team: ['Photo', 2000, 700], strip: ['Record', 2400, 260] }, ink = Object.fromEntries(await Promise.all(Object.entries(ODD).map(async ([k, [, w, h]]) => [k, await sharp({ create: { width: w, height: h, channels: 3, background: '#7a8f6a' } }).webp().toBuffer()])))
const site = await (await fetch(`${url}data/site.json`)).json(), who = site.people.find((x) => x.id !== 'you' && !x.living && x.name.known && x.pictures.some((y) => y.kind !== 'Photo'))
const odd = (k, whole) => ({ id: `odd-${k}`, kind: ODD[k][0], people: [who.id], title: `The ${k} one`, caption: '', why: '', sure: '', source: 'Made up', url: null, year: 1920, about: false, width: ODD[k][1], height: ODD[k][2], sizes: [{ w: ODD[k][1], src: `img/odd-${k}.webp` }], zoom: null, reads: '', label: 'On record', missing: '', face: whole ? null : [{ w: ODD[k][1], src: `img/odd-${k}.webp` }] })
const LONG = ' Featherstonehaugh Cholmondeley'
const mark = (x, whole) => (whole ? { ...x, whole: true, zoom: null, line: undefined, face: null } : x)
/** What the packer would have written, had every picture a rule: see `keepWhole` in tools/site/pack.mjs. */
function change(name, j, whole) {
  // The family comes in two files: a list of everybody, and then the rest of what's known about some of them, by id.
  const all = Array.isArray(j.people) ? [...j.people, ...(j.relatives ?? [])] : Object.entries(j.people ?? {}).map(([id, p]) => Object.assign(p, { id }))
  if (!whole) for (const p of all) if (p.name) { p.name.full += LONG; p.name.short += LONG } // a face keeps its shape beside a long name
  for (const p of all) if (p.pictures) p.pictures = [...(p.id === who.id ? Object.keys(ODD).map((k) => mark(odd(k, whole), whole)) : []), ...p.pictures.map((x) => mark(x, whole))]
  const ids = Object.keys(ODD).map((k) => `odd-${k}`)
  if (name === 'moments.json') j.moments = j.moments.map((m, i) => ({ ...m, picture: ids[i % 3], look: undefined, phone: undefined, mark: undefined, small: undefined, cuts: undefined, show: undefined, whole }))
  if (name === 'atlas.json') j.areas = j.areas.map((a, i) => ({ ...a, pictures: [{ id: ids[i % 3], at: [50, 50], trim: 0.1, round: [0.5, 0.5, 0.8] }] }))
  // A picture with a rule has no round face and gives no lines, so the packer stops when a step asks for either. Only the photo at the end can be one.
  if (name === 'story.json') { const end = j.steps.find((s) => s.photo); j.steps = [...j.steps.filter((s) => s !== end && !(whole && (s.faces || s.lines))), ...ids.map((id, i) => { const [, w, h] = Object.values(ODD)[i]; return { ...end, photo: { ...end.photo, id, w, h, sizes: [{ w, src: `img/${id}.webp` }] } } })] }
  return j
}
/** Every picture on the page that shows less than all of itself, or sits in a circle. What can be scrolled to counts as shown, but not a window onto a strip. */
const trimmed = (p) => p.evaluate(() => {
  const out = [], seen = new Set()
  for (const im of document.querySelectorAll('img')) {
    const r = im.getBoundingClientRect(), s = getComputedStyle(im); if (!/\/img\//.test(im.currentSrc) || !im.naturalWidth || r.width < 2 || r.height < 2 || s.visibility === 'hidden') continue
    const n = im.naturalWidth / im.naturalHeight, box = r.width / r.height, name = `${im.currentSrc.replace(/.*\/img\/(\w{4}-?\w{0,5}).*/, '$1')} in .${(im.closest('[class]:not(img)')?.className ?? '').toString().split(' ').join('.')}`; seen.add(im.currentSrc)
    const w = s.objectFit === 'cover' ? Math.max(r.width, r.height * n) : s.objectFit === 'contain' ? Math.min(r.width, r.height * n) : r.width, h = s.objectFit === 'fill' ? r.height : w / n, [px, py] = s.objectPosition.split(' ').map((v) => parseFloat(v) / 100), x = r.left + (r.width - w) * px, y = r.top + (r.height - h) * py
    if (s.objectFit === 'fill' && Math.abs(box / n - 1) > 0.03 && Math.abs(r.height - r.width / n) > 1.5 /* a thin strip's own height is a whole number of pixels */) out.push(`${name} is stretched`)
    let l = Math.max(x, r.left), t = Math.max(y, r.top), e = Math.min(x + w, r.right), d = Math.min(y + h, r.bottom), round = parseFloat(s.borderRadius) && (s.borderRadius.includes('%') ? parseFloat(s.borderRadius) >= 30 : parseFloat(s.borderRadius) > r.width * 0.3)
    for (let up = im.parentElement; up && up !== document.body && !up.matches('.view-in, .sheet, .page, [role=dialog]'); up = up.parentElement) {
      const q = getComputedStyle(up), a = up.getBoundingClientRect(), hides = (v) => v === 'hidden' || v === 'clip'
      if (hides(q.overflowX) || up.matches('.ar-ink')) { l = Math.max(l, a.left); e = Math.min(e, a.right) } if (hides(q.overflowY)) { t = Math.max(t, a.top); d = Math.min(d, a.bottom) }
      if (q.borderRadius.includes('%') && parseFloat(q.borderRadius) >= 30) round = true
      if (up.matches('button, li, figure')) break
    }
    const shows = (Math.max(0, e - l) * Math.max(0, d - t)) / (w * h); if (round) out.push(`${name} is in a circle`); else if (shows < 0.985) out.push(`${name} shows ${Math.round(shows * 100)}%`)
  }
  for (const e of document.querySelectorAll('.dw-round')) { const w = e.offsetWidth, h = e.offsetHeight; if (w && Math.abs(w - h) > 0.5) out.push(`a round face is squeezed, ${w} by ${h}, in .${(e.parentElement.closest('[class]')?.className ?? '').toString().split(' ').join('.')}`) }
  return { out: [...new Set(out)], seen: seen.size }
})

/** One visit to everywhere a picture can be. Gives back what was trimmed, place by place, and how many places had a picture to look at. */
async function visit(width, height, touch, whole) {
  const c = await b.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch && engine === 'chromium', deviceScaleFactor: touch ? 2 : 1, reducedMotion: 'reduce' }), p = await c.newPage(), found = [], had = [], none = [], W = (n) => p.waitForTimeout(n)
  p.setDefaultTimeout(15000); p.on('pageerror', (e) => found.push(`an error: ${e.message}`))
  await p.route(/\/odd-(\w+)\.webp/, (r) => r.fulfill({ contentType: 'image/webp', body: ink[/odd-(\w+)\.webp/.exec(r.request().url())[1]] }))
  await p.route(/\.json(\?|$)/, async (r) => { const got = await r.fetch(), j = await got.json().catch(() => null); return j ? r.fulfill({ response: got, json: change(r.request().url().split('/').pop().split('?')[0], j, whole) }) : r.fulfill({ response: got }) })
  const look = async (where) => { await p.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 4000 }).catch(() => {}); const x = await trimmed(p); (x.seen ? had : none).push(where); found.push(...x.out.map((o) => `${where}: ${o}`)) }
  /** All the way down, so what's only fetched near the window is there too. */
  const down = async (where) => { for (let i = 0; i < 12; i++) { await look(where); const more = await p.evaluate(() => { const e = [...document.querySelectorAll('.view-in, .sheet, .page, .every, .every-in')].filter((x) => x.scrollHeight > x.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(x).overflowY)).pop() ?? document.scrollingElement, was = e.scrollTop; e.scrollTop += e.clientHeight * 0.8; return e.scrollTop > was + 1 }); if (!more) break; await W(350) } }
  const go = async (h, where, n = 1300) => { await p.evaluate((x) => { location.hash = x }, h); await W(n); await down(where) }
  await p.goto(`${url}?views`); await p.waitForSelector('.hud'); await W(1500); await look('the Overview')
  await go('#/everyone', 'Everyone'); await go(`#/person/${who.id}`, 'a person’s page')
  const all = p.locator('.pictures .act', { hasText: /Pictures/ }); if (await all.count()) { await all.first().click(); await W(500); await down('all of somebody’s pictures') }
  await go('#/tree', 'the Tree'); await go('#/artifacts', 'the Artifacts wall')
  for (const s of ['Photos', 'Records']) { const e = p.locator('.v-artifacts button, .v-artifacts a, nav.pair a', { hasText: new RegExp(`^${s}$`) }).first(); if (await e.count()) { await e.click().catch(() => {}); await W(900); await down(`${s} in Artifacts`) } }
  for (const k of Object.keys(ODD)) await go(`#/artifacts/odd-${k}`, `the ${k} one opened`, 1800)
  await go('#/timeline', 'the Timeline'); await go('#/timeline/m1', 'a moment of the Timeline')
  await go('#/places', 'Places'); for (const a of ['crete', 'corfu', 'nafplio', 'greece', 'new-england']) await go(`#/places/${a}`, 'a place')
  await go('#/summary', 'the Summary')
  await p.evaluate(() => { location.hash = '#/' }); await W(800); if (await p.locator('.find-open:visible').count()) { await p.locator('.find-open').click(); await p.keyboard.type(who.name.short); await W(700); await look('Find Someone') }
  await c.close(); return { found: [...new Set(found)], had: [...new Set(had)], none: [...new Set(none)].filter((x) => !had.includes(x)) }
}
try {
  // Side by side, in one browser, since most of a visit is waiting.
  const SIZES = [[390, 844, true], [844, 390, true], [1280, 800, false]], [plain, tablet, ...marked] = await Promise.all([visit(390, 844, true, false), visit(768, 1024, true, false), ...SIZES.map((s) => visit(...s, true))])
  for (const [i, [w, h]] of SIZES.entries()) {
    const { found, had, none } = marked[i]; ok(!found.length, `${w}x${h}: ${found.length ? found.slice(0, 12).join(' | ') : `whole in all ${had.length} places: ${had.join(', ')}`}`)
    ok([...(h > w || w > 1000 ? ['a person’s page'] : []), 'the Artifacts wall', 'the Timeline', 'a place', 'the Summary'].every((x) => had.includes(x)), `${w}x${h}: the views had pictures to look at${none.length ? ` (none in ${none.join(', ')})` : ''}`)
  }
  const oval = [...plain.found, ...tablet.found].filter((x) => /squeezed/.test(x)); ok(!oval.length, `beside a long name every round face is round, on a phone and a tablet${oval.length ? `: ${oval.slice(0, 8).join(' | ')}` : ''}`)
  const pulled = [...plain.found, ...tablet.found].filter((x) => /stretched/.test(x)); ok(!pulled.length, `no picture is pulled out of its shape, the lines cut from a record too${pulled.length ? `: ${pulled.slice(0, 8).join(' | ')}` : ''}`)
  const free = plain.found, places = new Set(free.map((x) => x.split(':')[0])); ok(free.some((x) => /circle/.test(x)) && free.some((x) => /shows \d+%/.test(x)), `without the mark, the same visit finds ${free.length} trimmed or round, in ${[...places].join(', ')}`)
} catch (e) { ok(false, `stopped: ${e.message.split('\n')[0]}`) } finally { await b.close(); await server?.close?.() }
console.log(`${engine}: ${bad.length ? `${bad.length} not ok` : 'all ok'}`); process.exit(bad.length ? 1 : 0)
