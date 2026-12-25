// Sign out, then Back, in a browser that keeps whole pages the way a real one does: node host/back.mjs chromium|webkit [headed-like channel]
import { mkdirSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import * as pw from 'playwright'
const LOOK = '.context/tmp/look/online/'; mkdirSync(LOOK, { recursive: true }) // pictures of the real family, so never anywhere git looks
const [, , eng, channel] = process.argv, U = process.env.AT ?? 'https://ancestry.conordewey.com/', word = readFileSync(process.env.WORD ?? homedir() + '/.config/dewey-ancestry/site-password', 'utf8').trim()
const b = await pw[eng].launch(eng === 'chromium' ? { ...(channel ? { channel } : {}), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-features=BackForwardCache'], ignoreDefaultArgs: ['--disable-back-forward-cache'] } : {})
try {
  const c = await b.newContext({ viewport: { width: 1000, height: 700 } }); await c.addInitScript(() => addEventListener('pageshow', (e) => { window.__kept = e.persisted }))
  const p = await c.newPage(), why = []; p.setDefaultTimeout(30000)
  if (eng === 'chromium') { const s = await c.newCDPSession(p); await s.send('Page.enable'); s.on('Page.backForwardCacheNotUsed', (e) => why.push(...e.notRestoredExplanations.map((x) => `${x.type}:${x.reason}`))) }
  const seen = () => p.evaluate(() => ({ kept: window.__kept, marked: window.__mark ?? null, app: !!document.querySelector('.opening, .hud, .view, canvas'), door: !!document.querySelector('#p') }))
  await p.goto(U); await p.fill('#p', word); await p.click('button'); await p.waitForSelector('.op-start:not([tabindex="-1"]), .hud:not([inert])'); await p.waitForTimeout(2500)
  await p.evaluate(() => { window.__mark = 'same page' }); await p.evaluate(() => { location.href = '/icon.svg' }); await p.waitForURL('**/icon.svg'); await p.waitForTimeout(800); await p.goBack({ waitUntil: 'commit' }); await p.waitForTimeout(1500)
  console.log(eng, channel ?? '', b.version(), 'control, Back while signed in:', JSON.stringify(await seen()), [...new Set(why)].join(' ')); why.length = 0
  await p.evaluate(() => { window.__mark = 'same page'; location.href = '/sign-out' }); await p.waitForSelector('#p'); await p.waitForTimeout(800); const film = []; let filming = true; const reel = (async () => { while (filming) { const t = Date.now(), b = await p.screenshot({ type: 'jpeg', quality: 70 }).catch(() => null); if (b) film.push(b); await new Promise((r) => setTimeout(r, Math.max(0, 40 - Date.now() + t))) } })()
  await p.goBack({ waitUntil: 'commit' }).catch((e) => console.log(e.message.split('\n')[0])); const first = await p.evaluate(() => ({ app: !!document.querySelector('.opening, .hud, .view, canvas'), door: !!document.querySelector('#p'), words: document.body?.innerText.slice(0, 200), pics: [...document.images].filter((i) => i.naturalWidth).length, named: document.querySelectorAll('.dw-name').length })).catch(() => 'moving'); await p.waitForTimeout(1500); filming = false; await reel
  const { writeFileSync } = await import('node:fs'); film.forEach((x, i) => writeFileSync(`${LOOK}back-${eng}-${String(i).padStart(2, '0')}.jpg`, x)); console.log('frames', film.length, 'different', new Set(film.map((x) => x.length)).size); const left = await p.evaluate(() => Object.keys(localStorage).concat(Object.keys(sessionStorage).map((k) => 'session ' + k))); console.log('left in storage:', left.join(' ') || 'nothing')
 await p.waitForTimeout(1500)
  console.log(eng, channel ?? '', 'Back after signing out: at once', JSON.stringify(first), 'then', JSON.stringify(await seen()), [...new Set(why)].join(' '))
} catch (e) { console.log(eng, 'stopped', e.message.split('\n')[0]) } finally { await b.close() }
