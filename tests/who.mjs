// Every name in every Timeline story says who they are to the person in the middle, in the words Artifacts has, with nothing cut off: node tests/who.mjs [site folder or address] [chromium|webkit]
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'
import { buildFamily } from '../app/src/data/family.ts'
import { kinWord, lifespan, lower, middleName, nameFor } from '../app/src/data/words.ts'

const [root = 'build/sample', engine = 'chromium'] = process.argv.slice(2), live = root.startsWith('http'), port = +(process.env.PORT ?? 4354), server = live ? null : await startServer({ root, port, stay: true }), url = live ? root : `http://localhost:${port}`
const b = await pw[engine].launch(), bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }, flat = (s) => s.replace(/[’']/g, '\'').replace(/[\u00a0\u2011\s]+/g, ' ').replaceAll('‑', '-').trim()
const f = buildFamily(await (await fetch(`${url}/data/site.json`)).json()), known = f.people.filter((p) => p.name.known && p.id !== 'you' && !p.living), long = [...known].sort((x, y) => nameFor(f, y).length + kinWord(f, y).length - nameFor(f, x).length - kinWord(f, x).length)
// The made-up stories have few people in them, so three get more: the longest names there are, and two people with one name, one story apart.
const twin = known.find((p) => known.some((q) => q !== p && nameFor(f, q) === nameFor(f, p) && p.back && q.back)), other = known.find((q) => q !== twin && nameFor(f, q) === nameFor(f, twin))
const lend = (all) => { if (!live) for (const m of all) m.people = m.id === 'm3' ? long.slice(0, 4).map((p) => p.id) : m.id === 'm4' ? [twin.id, ...m.people] : m.id === 'm5' ? [...m.people, other.id] : m.people; return all }
let stories = []

for (const [w, h, size] of [[375, 812, 100], [375, 812, 200], [667, 375, 100], [844, 390, 200], [1280, 800, 100], [1440, 900, 100], [1280, 800, 200]]) {
  const small = w < 1000, c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: small, reducedMotion: 'reduce' }), p = await c.newPage(), at = `${w}x${h}, text at ${size}%`; p.setDefaultTimeout(9000)
  try {
    if (size !== 100) await p.addInitScript((n) => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = `html{font-size:${n}% !important}`; document.head.append(s) }), size)
    await p.route(/moments\.json/, async (r) => { const res = await r.fetch(), j = await res.json(); stories = lend(j.moments); await r.fulfill({ response: res, json: j }) })
    await p.goto(`${url}/?views#/timeline`); await p.waitForSelector(small ? '.tl-rows li' : '.tl-stories li'); await p.waitForTimeout(700)
    const look = (sel) => p.evaluate((sel) => [...document.querySelectorAll(sel)].map((l) => [...l.querySelectorAll('.tl-who li')].map((li) => {
      const box = li.closest('.tl-who').getBoundingClientRect(), round = li.querySelector('.dw-round')?.getBoundingClientRect(), words = [...li.querySelectorAll('.dw-name, .dw-small')], cut = []
      for (const x of words) { const g = document.createRange(); g.selectNodeContents(x); for (const r of g.getClientRects()) { if (r.left < box.left - 1 || r.right > box.right + 1 || r.right > innerWidth) cut.push('it goes past the edge'); if (round && Math.min(r.right, round.right) - Math.max(r.left, round.left) > 1 && Math.min(r.bottom, round.bottom) - Math.max(r.top, round.top) > 1) cut.push('it’s under the face') } }
      const own = li.getBoundingClientRect(), t = words.map((x) => x.getBoundingClientRect()); if (t.some((r) => r.top < own.top - 1 || r.bottom > own.bottom + 1)) cut.push('it’s taller than its row')
      return { name: li.querySelector('.dw-name').textContent, says: li.querySelector('.dw-small')?.textContent ?? '', cut }
    })), sel)
    const got = new Map()
    if (small) for (const m of stories) { if (!m.people?.length) continue; await p.evaluate((id) => { location.hash = `#/timeline/${id}` }, m.id); await p.waitForFunction((t) => document.querySelector('.tl-sheet:not(.is-leaving)')?.getAttribute('aria-label')?.length && location.hash.endsWith(t), m.id); await p.waitForTimeout(120); got.set(m.id, (await look('.tl-sheet:not(.is-leaving)'))[0]) }
    else { const all = await look('.tl-stories > li'); [...stories].map((m, i) => [m, i]).sort(([x, i], [y, j]) => x.year - y.year || i - j).forEach(([m], i) => got.set(m.id, all[i])) }
    const wrong = [], everybody = [...new Set(stories.flatMap((m) => m.people ?? []))].map((id) => f.get(id)).filter(Boolean); let n = 0
    for (const m of stories) for (const [i, q] of (m.people ?? []).map((id) => f.get(id)).filter(Boolean).entries()) {
      n++; const g = got.get(m.id)?.[i], name = nameFor(f, q), kin = kinWord(f, q), two = everybody.some((x) => x !== q && nameFor(f, x) === name)
      if (!g || flat(g.name) !== flat(name)) wrong.push(`${m.id}: number ${i + 1} isn’t there`)
      else if (kin !== name && !flat(lower(g.says)).includes(flat(lower(kin)))) wrong.push(`${m.id}: number ${i + 1} has no relation`)
      else if (two && lifespan(q) !== 'Dates not known' && !flat(lower(g.says)).includes(flat(lower(lifespan(q))))) wrong.push(`${m.id}: number ${i + 1} has a name somebody else has, and no years`)
      else if (/\byour?\b/i.test(g.says)) wrong.push(`${m.id}: number ${i + 1} says “you”`)
      else if (g.cut.length) wrong.push(`${m.id}: number ${i + 1}, ${g.cut[0]}`)
    }
    ok(n > 0 && !wrong.length, `${at}: all ${n} names in ${stories.length} stories say who they are to ${middleName(f)}${wrong.length ? `. ${wrong.length} wrong: ${wrong.slice(0, 3).join('; ')}` : ''}`)
    if (process.env.SHOTS) { if (small) await p.evaluate((id) => { location.hash = `#/timeline/${id}` }, live ? 'atlas-1870' : 'm3'); else await p.locator('.tl-stories > li').nth(live ? 19 : 2).evaluate((x) => x.scrollIntoView({ block: 'start', behavior: 'instant' })); await p.waitForTimeout(500); if (small) await p.locator('.tl-inner').evaluate((x) => { x.scrollTop = x.scrollHeight }); await p.waitForTimeout(300); await p.screenshot({ path: `${process.env.SHOTS}/${engine}-${w}-${size}.png` }) }
  } catch (e) { ok(false, `${at}: stopped, ${e.message.split('\n')[0]}`) } finally { await c.close() }
}
await b.close(); await server?.close?.(); console.log(`${engine}: ${bad.length ? `${bad.length} not ok` : 'all ok'}`); process.exit(bad.length ? 1 : 0)
