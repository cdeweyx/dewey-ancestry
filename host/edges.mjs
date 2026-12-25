// Draws the password page and reads the colors at its very edges, which phone browsers match their bars to: node host/edges.mjs <address> <folder for pictures>
import * as pw from 'playwright'
import sharp from 'sharp'
const [, , U, OUT] = process.argv, WANT = [0xe9, 0xee, 0xf2]; let bad = 0
for (const eng of ['webkit', 'chromium']) { const b = await pw[eng].launch(); try {
  for (const [name, width, height] of [['phone', 390, 844], ['short', 390, 420], ['sideways', 844, 390], ['computer', 1440, 900]]) {
    const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: 2 }); await p.goto(U); await p.waitForTimeout(300); const f = `${OUT}/edges-${eng}-${name}.png`; await p.screenshot({ path: f })
    const { data, info } = await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true }), { width: w, height: h } = info; let off = 0
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (y < 24 || y >= h - 24 || x < 24 || x >= w - 24) { const i = (y * w + x) * 3; if (WANT.some((v, k) => Math.abs(data[i + k] - v) > 1)) off++ }
    const long = await p.evaluate(() => [document.documentElement.scrollHeight > innerHeight, document.documentElement.scrollWidth > innerWidth]); if (off) bad++
    console.log(off ? 'FAIL' : 'pass', eng, name, `${off} pixels of another color along the edges, scrolls down ${long[0]}, sideways ${long[1]}`); await p.close() }
} finally { await b.close() } }
process.exit(bad ? 1 : 0)
