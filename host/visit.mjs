// One visit on the real address, as a person would: node visit.mjs chromium|webkit computer|phone [slow]. The password comes from its file and is never printed.
import { mkdirSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import * as pw from 'playwright'
const [, , eng, kind, slow] = process.argv, phone = kind === 'phone', U = 'https://ancestry.conordewey.com/', tag = `${eng}-${kind}${slow ? '-slow' : ''}`
const LOOK = '.context/tmp/look/online/'; mkdirSync(LOOK, { recursive: true }) // pictures of the real family, so never anywhere git looks
const word = readFileSync(homedir() + '/.config/dewey-ancestry/site-password', 'utf8').trim()
const b = await pw[eng].launch(eng === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {})
const ok = (yes, what) => console.log(yes ? 'pass' : 'FAIL', tag, what), said = [], net = []
try {
  const c = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, ...(eng === 'webkit' && phone ? { isMobile: true } : {}) })
  let bytes = 0, reqs = 0
  const open = async () => {
    const p = await c.newPage(); p.setDefaultTimeout(slow ? 100000 : 30000)
    p.on('pageerror', (e) => said.push(e.message.slice(0, 160))); p.on('console', (m) => m.type() === 'error' && !/401/.test(m.text()) && said.push(m.text().slice(0, 160)))
    p.on('request', (r) => { if (!r.url().startsWith(U) && !/^(data|blob|about):/.test(r.url())) net.push('outside ' + r.url().slice(0, 80)) }); p.on('response', (r) => r.status() >= 400 && r.url() !== U && !r.url().endsWith('/sign-in') && net.push(`${r.status()} ${new URL(r.url()).pathname}`))
    p.on('requestfinished', async (r) => { reqs++; const s = await r.sizes().catch(() => null); if (s) bytes += s.responseBodySize + s.responseHeadersSize })
    if (slow) { const s = await c.newCDPSession(p); await s.send('Network.enable'); await s.send('Network.emulateNetworkConditions', { offline: false, latency: phone ? 150 : 40, downloadThroughput: (phone ? 1.6e6 : 1e7) / 8, uploadThroughput: 7.5e5 / 8 }) }
    return p
  }
  const shot = (p, n) => p.screenshot({ path: `${LOOK}${tag}-${n}.jpg`, type: 'jpeg', quality: 72 })
  const p = await open(); await p.goto(U); await p.waitForTimeout(300); await shot(p, '0-door')
  if (!slow) { await p.fill('#p', 'not the word'); await p.click('button'); await p.waitForFunction(() => document.querySelector('#note')?.textContent.length > 5); await shot(p, '0-wrong'); ok(true, 'a wrong password says so') }
  const load = async (go) => {
    bytes = reqs = 0; const t = Date.now(); await go()
    await p.waitForSelector('.op-start'); const words = Date.now() - t
    await p.waitForFunction(() => [...document.images].some((i) => i.complete && i.naturalWidth > 200) || document.querySelector('.first-view')).catch(() => {}); const picture = Date.now() - t
    if (slow) await shot(p, '1-early')
    await p.waitForSelector('.sky[data-state=ok]', { state: 'attached' }); const ready = Date.now() - t; await p.waitForTimeout(400); return { words, picture, ready, MB: +(bytes / 1e6).toFixed(2), reqs }
  }
  const first = await load(async () => { await p.fill('#p', word); await p.click('button') }); console.log('TIME', tag, 'first', JSON.stringify(first)); await shot(p, '1-opening')
  if (slow) { const again = await load(() => p.reload()); console.log('TIME', tag, 'second', JSON.stringify(again)) } else {
    await p.click('.op-start'); await p.waitForSelector('.hud'); await p.waitForTimeout(4500); await shot(p, '2-map')
    const site = await p.evaluate(async () => { const s = await (await fetch('data/site.json')).json(); const w = s.people.filter((x) => x.id !== 'you' && !x.living); return { photo: w.find((x) => x.pictures.some((y) => y.kind === 'Photo') && x.pictures.length > 1)?.id, record: w.find((x) => x.pictures.length && x.pictures.every((y) => y.kind === 'Record'))?.id, name: w.find((x) => x.pictures.length > 1)?.name.first } })
    const person = async (id, n) => {
      await p.evaluate((x) => { location.hash = `#/person/${x}` }, id); await p.waitForTimeout(3500); if (phone && await p.locator('.sheet .grip').count()) { await p.locator('.sheet .grip').click(); await p.waitForTimeout(700) } await shot(p, n)
      const pic = p.locator('.sheet .pics button').first(); if (!(await pic.count())) return ok(false, `${n}: no picture button`)
      await pic.click(); await p.waitForSelector('.viewer img.ok'); await p.waitForTimeout(500); await shot(p, n + '-open'); ok(true, `${n} opens`)
      await p.goBack(); await p.waitForTimeout(700); ok(!(await p.locator('.viewer').count()) && (await p.evaluate(() => location.hash)).includes(id), `Back from ${n} returns to the person`)
    }
    await person(site.photo, '3-person'); await person(site.record, '4-record')
    await p.goBack(); await p.waitForTimeout(1500); ok((await p.evaluate(() => location.hash)).includes(site.photo), 'Back again returns to the person before')
    await p.locator('button:visible', { hasText: /Find/ }).or(p.locator('[aria-label="Find someone"]:visible')).first().click().catch(() => p.keyboard.press('/')); await p.waitForSelector('.find'); await p.keyboard.type(site.name); await p.waitForTimeout(600); const n = await p.locator('.find [role=option]').count(); ok(n > 0, `search finds ${n}`); await shot(p, '5-search')
    await p.locator('.find [role=option]').first().click(); await p.waitForTimeout(1500); ok(/person/.test(await p.evaluate(() => location.hash)), 'a search result opens')
    await p.evaluate(() => { location.hash = '#/' }); await p.waitForTimeout(500)
    const again = await load(async () => { await p.goto('about:blank'); await p.goto(U) }).catch((e) => ({ note: e.message.slice(0, 80) })); console.log('TIME', tag, 'second', JSON.stringify(again)); await shot(p, '6-second')
  }
  ok(!said.length, `no errors ${[...new Set(said)].slice(0, 4).join(' | ')}`); ok(!net.length, `nothing refused or loaded from outside ${[...new Set(net)].slice(0, 5).join(' | ')}`)
} catch (e) { console.log('FAIL', tag, 'stopped:', e.message.split('\n')[0].slice(0, 200)) } finally { await b.close() }
