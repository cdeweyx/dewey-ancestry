// Where the film is late on a phone: node tests/film-late.mjs <site folder> [passes]. It's run by hand on a quiet Mac, with a real copy, since the pictures there are the real size.
// The whole film goes by in 20 seconds in Safari's engine at phone size, 390x664 at 3x. Every frame over 34 ms is listed, with the line that was showing, how long the page itself was busy, and the
// pictures on the screen. Give it a copy from before and one from after, one at a time. It's Safari's engine on a Mac, so a real iPhone is still worth a look.
import { loadavg } from 'node:os'
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'
const [root = 'build/sample-film', passes = '1'] = process.argv.slice(2), SECS = 20, port = +(process.env.PORT ?? 4379); await startServer({ root, port, stay: true })
const go = async (secs) => {
  const box = document.querySelector('.v-summary'), end = box.scrollHeight - box.clientHeight, late = [], busy = [], frames = []
  const on = () => `line ${[...document.querySelectorAll('.su-x-line')].findIndex((x) => +x.style.opacity > .3) + 1}, ${[...document.querySelectorAll('.su-x-layer')].filter((x) => +x.style.opacity > .05).map((x) => `${x.className.replace(/su-x-|layer/g, '').trim() || 'map'} ${[...x.querySelectorAll('img')].map((i) => `${i.naturalWidth}x${i.naturalHeight}`).slice(0, 2)}`).join(' + ')}`
  box.scrollTop = 0; await new Promise((d) => setTimeout(d, 800)); let q = performance.now(); const beat = setInterval(() => { const t = performance.now(); if (t - q > 10) busy.push([q, t]); q = t }, 4), t0 = performance.now()
  await new Promise((done) => { let was = 0; const step = () => { const n = performance.now(), t = (n - t0) / 1000 / secs; if (was) frames.push(n - was); if (was && n - was > 34) late.push({ ms: Math.round(n - was), at: Math.round(t * 100), busy: Math.round(busy.reduce((s, [a, b]) => s + Math.max(0, Math.min(b, n) - Math.max(a, was)), 0)), on: on() }); was = n; if (t > 1) return done(); box.scrollTop = end * t; requestAnimationFrame(step) }; requestAnimationFrame(step) })
  clearInterval(beat); return { late, middle: frames.sort((a, b) => a - b)[frames.length >> 1], screens: Math.round(end / box.clientHeight) }
}
for (let n = 1; n <= +passes; n++) {
  const b = await pw.webkit.launch(), c = await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 3, hasTouch: true, bypassCSP: true }), p = await c.newPage()
  await p.goto(`http://localhost:${port}/`); await p.waitForTimeout(4000); await p.evaluate(() => { location.hash = '#/summary' }); await p.waitForSelector('.su-x-stage'); await p.waitForTimeout(2500)
  const r = await p.evaluate(go, SECS); await b.close()
  console.log(`pass ${n}: ${r.late.length} late, ${r.late.filter((x) => x.ms > 50).length} over 50 ms, the longest ${Math.max(0, ...r.late.map((x) => x.ms))} ms, the middle one ${r.middle.toFixed(1)} ms, ${r.screens} screens in ${SECS} s, load ${loadavg()[0].toFixed(1)}`)
  for (const x of r.late) console.log(`  ${x.ms} ms at ${x.at}%, the page busy for ${x.busy} | ${x.on}`)
}
process.exit(0)
