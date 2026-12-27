// Takes the stills of the Overview, which the site shows until the map is here: node tools/still/take.mjs <site url> <out folder>
// For the real family use npm run stills, which builds what it needs, checks that nothing changed and puts them where the build looks.
// One for each kind of screen, with the land, the lines, the faces and the names as the map draws them there, and without the page's
// own controls, which are there from the start. Beside them goes stills.json: which screens each is for, how it lies at the sizes in
// between, and who is where in it, so a press finds them. Take them again when the map, a face or a name of the closest family changes.
// The pictures hold the family's faces, so the folder never goes in git. It prints sizes and counts only.
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'
import sharp from 'sharp'
import { KINDS } from './kinds.mjs'

const HIDE = '.hud, .name, .views, .row, .pair, .find, .skip, .mist, .made-up, .sky::before { visibility: hidden !important }'

/** The page goes on `below` px under the window, as it does behind Safari's bar on an iPhone (styles/under.css), and the map's canvas is that much longer than the window it's laid out for. */
const longer = (below) => `:root { --sink: ${below}px !important } html { height: auto !important; overflow: visible !important } body { position: relative !important; height: calc(100vh + ${below}px) !important; overflow: visible !important } #root { height: auto !important } :root :is(.sky, .first) { position: absolute !important; inset: 0 !important } :root .sky { bottom: auto !important; height: 100vh !important } :root .sky .flight { height: calc(100% + ${below}px) !important }`
/** What's on screen, and under it the ground below the window, in one picture. */
async function wholeOf(p, { sizes: [[w, h]], dpr, below = 0 }) {
  const top = await p.screenshot(); if (!below) return top
  await p.evaluate((y) => scrollTo(0, y), below); await p.waitForTimeout(200); const at = await p.evaluate(() => scrollY), low = await p.screenshot(); await p.evaluate(() => scrollTo(0, 0))
  if (at !== below) throw new Error(`The page is ${at}px longer than the window, and the still needs ${below}`)
  const px = (n) => Math.round(n * dpr), strip = await sharp(low).extract({ left: 0, top: px(h - below), width: px(w), height: px(below) }).toBuffer()
  return sharp({ create: { width: px(w), height: px(h + below), channels: 3, background: '#000' } }).composite([{ input: top, left: 0, top: 0 }, { input: strip, left: 0, top: px(h) }]).png().toBuffer()
}

/** `only`: some kinds by name, for a quick look. */
export async function take(url, out, only = [], launch = () => chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })) {
  mkdirSync(out, { recursive: true })
  const site = await (await fetch(new URL('data/site.json', url))).json(), known = new Map([...site.people, ...site.relatives].map((p) => [p.id, p]))
  const b = await launch(), all = []
  try {
    for (const k of KINDS.filter((x) => !only.length || only.includes(x.name))) {
      const c = await b.newContext({ viewport: { width: k.sizes[0][0], height: k.sizes[0][1] }, deviceScaleFactor: k.dpr, hasTouch: k.who !== 'computer' || k.name === 'tablet' }), p = await c.newPage()
      // The map sways slowly once it has landed, and a still taken while it does has faces a pixel or two from where the map puts them later. This holds it, and the map reads it as it starts.
      await p.addInitScript(() => { globalThis.__calm = 1 })
      if (k.below) await p.addInitScript((css) => { const s = new CSSStyleSheet(); s.replaceSync(css); document.adoptedStyleSheets = [s] }, longer(k.below))
      await p.goto(url); await p.waitForSelector('.sky.drawn[data-state=ok]', { state: 'attached', timeout: 60000 })
      // Motion stays on, and the picture is of the first landing itself: the map fits the names a little differently with motion off, or
      // after somebody has been around, and this is what a visitor's own map does.
      /** Nothing moving any more, and for the picture every sharper piece of the map in too. */
      const settle = async (sharp) => {
        if (!sharp) await p.evaluate(() => document.querySelector('.name').click())
        await p.waitForFunction((sharp) => { const x = window.__flight, now = [x.cam.x, x.cam.z, x.cam.d, ...x.people.filter((q) => q.core).flatMap((q) => [q.sx, q.sy, q.sr, q.la ?? 0])], l = x.lag(), same = window.__was?.length === now.length && now.every((n, i) => Math.abs(n - window.__was[i]) < .1) && (!sharp || (!l.jobs && !l.toCome && !l.busy && l.hd === 3)); window.__was = now; window.__same = same ? (window.__same ?? 0) + 1 : 0; return window.__same > (sharp ? 8 : 5) }, sharp, { polling: 120, timeout: 40000 })
        return p.evaluate(() => window.still.sums.seen(window.__flight.proj))
      }
      const ground = await settle(true)
      const people = await p.evaluate(() => window.__flight.people.filter((q) => q.on && q.rc && !q.gap).flatMap((q) => { const W = innerWidth, H = innerHeight, box = (l, t, r, b) => [q.id, l / W, t / H, r / W, b / H].map((x) => (typeof x === 'number' ? +x.toFixed(4) : x)); return [...(q.fc ? [box(q.sx - q.r0, q.sy - 2 * q.r0, q.sx + q.r0, q.sy)] : []), box(...q.rc)] }))
      // The map paints the glass under the page's controls itself, so they're out of the page for the picture, and only for that.
      await p.addStyleTag({ content: HIDE }); await p.evaluate(() => { for (const e of document.querySelectorAll('[data-g]')) { e.dataset.was = e.dataset.g; e.removeAttribute('data-g') } }); await p.waitForTimeout(400)
      const shot = await wholeOf(p, k), file = `${k.name}.webp`, made = await sharp(shot).removeAlpha().webp({ quality: k.q, effort: 6, smartSubsample: true }).toFile(path.join(out, file))
      await p.evaluate(() => { for (const e of document.querySelectorAll('[data-was]')) { e.dataset.g = e.dataset.was; e.removeAttribute('data-was') } })
      const at = []
      for (const [w, h] of k.sizes) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(300); const g = await settle(false); at.push([w, h, ...(await p.evaluate(([g, s]) => { const { by, back, even } = window.still.sums; return even(by(g, back(s))) }, [g, ground])).map((x) => +x.toFixed(6))]) }
      const ids = [...new Set(people.map((x) => x[0]))], faces = Object.fromEntries(ids.flatMap((id) => { const f = known.get(id)?.pictures.find((x) => x.face)?.face[0]; return f ? [[id, path.basename(f.src)]] : [] })), names = Object.fromEntries(ids.flatMap((id) => (known.has(id) ? [[id, known.get(id).name.short]] : [])))
      all.push({ file, who: k.who, media: k.media, ...(k.below ? { tall: +((k.sizes[0][1] + k.below) / k.sizes[0][1]).toFixed(6) } : {}), ground: ground.map((x) => +x.toPrecision(9)), at, people: people.filter((x) => known.has(x[0])), faces, names })
      console.log(`${k.name}: ${made.width}x${made.height}, ${Math.round(made.size / 1024)} KB, ${ids.length} people, ${at.length} sizes`); await c.close()
    }
    writeFileSync(path.join(out, 'stills.json'), JSON.stringify(all))
  } finally { await b.close() }
}

if (import.meta.main) {
  const [url, out, ...only] = process.argv.slice(2)
  if (!url || !out) throw new Error('node tools/still/take.mjs <site url> <out folder> [kinds]')
  await take(url, out, only)
}
