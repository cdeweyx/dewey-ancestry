// Takes the first view as a still, for the moment before the maps are ready: node tools/site/poster.mjs [url]
// Run it again when the flight or a face in the first view changes, then build again. The stills stay in the data folder.
import { chromium } from 'playwright'
import path from 'node:path'
import sharp from 'sharp'
import { DATA } from './data-folder.mjs'

const url = process.argv[2] ?? 'http://localhost:4322/'
const b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
for (const [name, width, height, scale] of [['wide', 1600, 1000, 1], ['tall', 390, 844, 2]]) {
  const p = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: scale, reducedMotion: 'reduce' })).newPage()
  await p.goto(url); await p.click('.op-start', { timeout: 40000 }); await p.waitForSelector('.opening', { state: 'detached', timeout: 40000 })
  await p.addStyleTag({ content: '.opening, .first-view { visibility: hidden !important } .sky .flight { animation: none !important; filter: none !important; scale: 1 !important }' }); await p.waitForTimeout(2500)
  await sharp(await p.screenshot({ type: 'png' })).webp({ quality: 74 }).toFile(path.join(DATA, 'site-content', `opening-${name}.webp`))
}
await b.close()
