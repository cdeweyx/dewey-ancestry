// Takes the first view as a still, wide and tall, from a built site that's being served, with nothing over the map.
//   node tools/site/still.mjs <url> <folder> <opening|opening-hosted>
// It also writes down whose faces were in it, so a hosted build can tell when the still is out of date.
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { webkit } from 'playwright'
import sharp from 'sharp'

const [url, out, name] = process.argv.slice(2)
if (!url || !out || !/^opening(-hosted)?$/.test(name ?? '')) { console.error('node tools/site/still.mjs <url> <folder> <opening|opening-hosted>'); process.exit(2) }
const site = await (await fetch(new URL('data/site.json', url))).json()
if (site.hosted !== (name === 'opening-hosted')) { console.error('That name is for the other kind of build'); process.exit(2) }
const b = await webkit.launch()
try {
  for (const [kind, width, height, deviceScaleFactor] of [['wide', 1600, 1000, 1], ['tall', 390, 844, 2]]) {
    const p = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor, reducedMotion: 'reduce' })).newPage()
    await p.route(/data\/site\.json/, (r) => r.fulfill({ json: { ...site, opening: null } }))
    await p.goto(url); await p.waitForSelector('.opening .btn.main:not([disabled])', { timeout: 60000 })
    await p.addStyleTag({ content: '.opening, .hud, .skip { visibility: hidden !important } .sky, .sky * { animation: none !important; transition: none !important } .sky::before, .sky::after { display: none !important }' })
    await p.waitForTimeout(5000)
    await sharp(await p.screenshot()).webp({ quality: 80 }).toFile(path.join(out, `${name}-${kind}.webp`))
    await p.context().close()
  }
  if (site.hosted) writeFileSync(path.join(out, `${name}.json`), JSON.stringify(Object.fromEntries(site.people.filter((p) => (p.back ?? 9) <= 2).map((p) => [p.id, p.pictures.find((x) => x.face)?.id ?? null]))))
} finally { await b.close() }
