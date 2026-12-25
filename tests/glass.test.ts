import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const app = path.resolve(import.meta.dirname, '../app')
const css = readFileSync(path.join(app, 'src/styles/system.css'), 'utf8')
/** The first value a name is given: the ordinary one, before the plainer looks further down. */
const token = (name: string) => css.match(new RegExp(`--${name}:\\s*([^;]+);`))![1]

type Color = [number, number, number, number]
const colors = (value: string): Color[] => [...value.matchAll(/#([0-9a-f]{3,6})\b|rgb\(([^)]+)\)/g)].map(([, hex, rgb]) => {
  if (rgb) { const n = rgb.match(/[\d.]+/g)!.map(Number); return [n[0], n[1], n[2], n[3] ?? 1] }
  const h = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(1) as Color
})
const over = (top: Color, under: Color): Color => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1) as Color
const light = (c: Color) => { const [r, g, b] = c.slice(0, 3).map((v) => { const x = v / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4 }); return .2126 * r + .7152 * g + .0722 * b }
const contrast = (a: Color, b: Color) => { const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x); return (hi + .05) / (lo + .05) }

const black: Color = [0, 0, 0, 1], white: Color = [255, 255, 255, 1]
const ink = colors(token('dw-ink'))[0], [shine, , shade, , ...glass] = colors(token('dw-glass')), lens = colors(token('dw-lens')), soft = colors(token('dw-lens-soft'))[0]

test('words on glass are at least 4.5 to 1 over anything, and what’s behind still shows', () => {
  assert.equal(glass.length, 2); assert.equal(lens.length, 2)
  assert.ok(light(shine) === 1 && shade[3] <= .1, 'the light only makes it paler, and the shade is slight')
  for (const g of glass) {
    assert.ok(g[3] <= .75, 'clear enough to see a picture through')
    const worst = over(shade, over(g, black))
    assert.ok(contrast(ink, worst) >= 4.5, `ink on glass over black: ${contrast(ink, worst)}`)
    assert.ok(contrast(ink, over(soft, worst)) >= 4.5, `ink on a picker’s chosen one: ${contrast(ink, over(soft, worst))}`)
    for (const l of lens) assert.ok(contrast(white, over(l, over(g, white))) >= 4.5, `white on the chosen word: ${contrast(white, over(l, over(g, white)))}`)
  }
})
test('one color for every edge of the page, so a phone’s own bars join it', () => {
  const mist = token('dw-mist'), page = readFileSync(path.join(app, 'index.html'), 'utf8')
  assert.equal(page.match(/name="theme-color" content="([^"]+)"/)![1], mist)
  assert.equal(token('dw-wall'), mist, 'a view is this color too: Safari reads it from there when it doesn’t read the mist')
  assert.match(readFileSync(path.join(app, 'src/styles/base.css'), 'utf8'), /html, body \{ background: var\(--dw-mist\); \}/)
  const [r, g, b] = colors(mist)[0]
  assert.ok((Math.max(r, g, b) + Math.min(r, g, b)) / 510 < .94, 'Chrome on Android leaves out a color any paler')
})
