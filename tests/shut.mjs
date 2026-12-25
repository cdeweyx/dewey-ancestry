// Opening and closing people's pages on the map: afterwards every face and name is back where it was. node tests/shut.mjs <site folder or url> [chromium|webkit] [folder for pictures]
// It needs a build with the flying map. It prints only counts, never a name or an id. Pictures of the real family stay out of git.
import * as pw from 'playwright'
import sharp from 'sharp'
import { startServer } from '../server/server.mjs'

const [from = 'build/sample', engine = 'chromium', shots] = process.argv.slice(2), port = +(process.env.PORT ?? 4337)
let server = null, url = from; if (!/^https?:/.test(from)) { server = await startServer({ root: from, port, stay: true }); url = `http://localhost:${port}/` }
const b = await pw[engine].launch(engine === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {}), bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }

// Everybody on the screen: where their face is, how large, and how much of it and of the name shows.
const all = () => { const x = window.__flight, W = innerWidth, H = innerHeight; return { cam: ['x', 'z', 'd'].map((k) => +x.cam[k].toFixed(3)), people: Object.fromEntries(x.people.filter((p) => p.al > .05 && p.sx > 0 && p.sx < W && p.sy > 0 && p.sy < H).map((p) => [p.id, [p.sx, p.sy, p.sr || p.r0 || 0, p.al, p.la || 0]])) } }
const still = async (p) => { let was = '', same = 0; for (let i = 0; i < 50 && same < 3; i++) { await p.waitForTimeout(200); const now = await p.evaluate(() => { const x = window.__flight; return JSON.stringify([x.cam.x, x.cam.z, x.cam.d, ...x.people.flatMap((q) => (q.al > .05 ? [q.sx, q.sy, q.la || 0] : []))].map((n) => Math.round(n * 10))) }); same = now === was ? same + 1 : 0; was = now } return same >= 3 }
// The picture itself, in soft squares, so a wave on the water doesn't count and a missing name does.
const look = async (p) => sharp(await p.screenshot()).removeAlpha().greyscale().resize({ width: 180 }).raw().toBuffer(), apart = (a, c) => { let n = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - c[i]) > 14) n++; return n }

const run = async ([w, h, touch]) => {
  const at = `${w}x${h}`, p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, isMobile: !!touch && engine === 'chromium', deviceScaleFactor: touch ? 2 : 1 })).newPage(); p.on('pageerror', (e) => ok(false, `${at}: ${e.message.slice(0, 120)}`))
  await p.goto(url); await p.waitForFunction(() => document.querySelector('.sky.drawn') && document.querySelector('.sky').dataset.state === 'ok' && window.__flight?.people, null, { timeout: 60000 }); await p.waitForTimeout(2500)
  ok(await still(p), `${at}: the map comes to rest`); const first = await p.evaluate(all), seen = await look(p); await p.waitForTimeout(700); const rest = apart(seen, await look(p)), ids = Object.keys(first.people)
  ok(ids.length > 3, `${at}: ${ids.length} people are on the screen, and at rest ${rest} squares change by themselves`); if (shots) await p.screenshot({ path: `${shots}/${engine}-${w}-0.jpg`, type: 'jpeg', quality: 80 })
  // The largest faces, then somebody small and far off. Each is closed another way.
  const order = [...ids].sort((a, c) => first.people[c][2] - first.people[a][2]), who = [...order.slice(0, 5), order.at(-1)]
  const shut = { x: () => p.locator('.sheet:not(.leaving) .sheet-x').click(), Escape: () => p.keyboard.press('Escape'), Back: () => p.goBack() }, ways = Object.keys(shut)
  for (const [i, id] of who.entries()) {
    const [x, y] = first.people[id], pressed = i < 5; if (pressed) await (touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y)); else await p.evaluate((n) => { location.hash = `#/person/${n}` }, id)
    const open = await p.waitForSelector('.sheet:not(.leaving) h2', { timeout: 6000 }).then(() => true, () => false), right = open && await p.evaluate((n) => location.hash === `#/person/${n}`, id)
    ok(right, `${at}: person ${i + 1} opens${pressed ? ' from their face' : ' from the address'}`); if (!open) continue
    if (i === 3) { await p.waitForTimeout(350) } else { await p.waitForTimeout(1200); await still(p) } // one is closed while the map's still on its way
    if (shots) await p.screenshot({ path: `${shots}/${engine}-${w}-${i + 1}-open.jpg`, type: 'jpeg', quality: 80 })
    await shut[ways[i % 3]](); await p.waitForFunction(() => !document.querySelector('.sheet'), null, { timeout: 5000 }).catch(() => {}); if (!touch) await p.mouse.move(4, h - 4); await p.waitForTimeout(1500); await still(p)
    const now = await p.evaluate(all), gone = ids.filter((n) => !now.people[n]).length, extra = Object.keys(now.people).filter((n) => !first.people[n]).length, moved = ids.filter((n) => now.people[n] && [0, 1, 2].some((k) => Math.abs(now.people[n][k] - first.people[n][k]) > 1.5)).length, named = ids.filter((n) => now.people[n] && [3, 4].some((k) => Math.abs(now.people[n][k] - first.people[n][k]) > .1)).length, off = apart(seen, await look(p))
    if (shots) await p.screenshot({ path: `${shots}/${engine}-${w}-${i + 1}-shut.jpg`, type: 'jpeg', quality: 80 })
    ok(!gone && !extra && !moved && !named && off <= rest + 40, `${at}: closed with ${ways[i % 3]}${i === 3 ? ', while the map was still moving' : ''}, everybody is back (${gone} gone, ${extra} new, ${moved} moved, ${named} fainter or stronger, ${off} squares differ)`)
  }
  await p.context().close()
}
try { for (const size of [[1440, 900], [390, 844, true]]) await run(size) } catch (e) { ok(false, `stopped: ${e.message.split('\n')[0]}`) } finally { await b.close(); await server?.close?.() }
console.log(`${engine}: ${bad.length ? `${bad.length} not ok` : 'all ok'}`); process.exit(bad.length ? 1 : 0)
