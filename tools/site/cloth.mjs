// The weave on the name's cloth, made into a picture once, so no browser has to work it out on every paint. Run it after changing the-deweys-cloth.svg: node tools/site/cloth.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import sharp from 'sharp'

const art = (n) => new URL(`../../app/src/art/${n}.svg`, import.meta.url), K = 3
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 240, height: 80 }, deviceScaleFactor: K })
await p.setContent(`<style>body{margin:0}svg{display:block}</style>${readFileSync(art('the-deweys-cloth'), 'utf8')}`)
const shot = await p.screenshot({ clip: { x: 0, y: 0, width: 196, height: 47 } }); await b.close()
// One unit more on every side: a picture's own edge is soft when it's drawn smaller, and this puts that outside the round corners' cut.
const wide = await sharp(shot).removeAlpha().extend({ top: K, bottom: K, left: K, right: K, extendWith: 'copy' }).png().toBuffer()
const pic = await sharp(wide).webp({ quality: 90, effort: 6, smartSubsample: true }).toBuffer(), svg = readFileSync(art('the-deweys-case'), 'utf8'), at = /(<image [^>]*href="data:image\/webp;base64,)[^"]*/
if (!at.test(svg)) throw new Error('the-deweys-case.svg has no picture of the cloth to replace')
writeFileSync(art('the-deweys-case'), svg.replace(at, (_, head) => head + pic.toString('base64'))); console.log(`The cloth: ${pic.length} bytes`)
