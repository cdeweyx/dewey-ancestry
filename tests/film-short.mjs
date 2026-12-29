// The made-up film only. Check the painted map text as well as the DOM.
import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { startServer } from '../server/server.mjs'
import film from '../samples/film.mjs'
import { stopsOf } from '../app/src/views/summary/film.ts'

const server = await startServer({ root: 'build/sample-film', port: 0, stay: true })
const stops = stopsOf(film), problems = []
const phones = [[568, 320], [667, 331], [667, 375], [736, 414], [760, 375], [761, 375], [807, 375], [808, 375], [812, 295], [844, 331], [844, 390], [896, 414], [932, 430]]
const windows = [[667, 331], [844, 390], [900, 500], [1024, 599], [1024, 600], [1024, 601], [1024, 637], [1024, 638], [1024, 639]]

function inspect({ shot, expected, homes, compact }) {
  const q = s => document.querySelector(s), layer = q(`[data-shot="${shot}"]`), bad = []
  const boxes = [], add = (name, r) => {
    if (!r.width || !r.height || r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) bad.push(name + ' clipped')
    for (const [other, b] of boxes) {
      if (Math.min(r.right, b.right) > Math.max(r.left, b.left) + 1 && Math.min(r.bottom, b.bottom) > Math.max(r.top, b.top) + 1) bad.push(name + ' over ' + other)
    }
    boxes.push([name, r])
  }
  const visible = e => e.checkVisibility({ visibilityProperty: true, opacityProperty: true })
  for (const e of document.querySelectorAll('.su-next, .su-x-whole, nav.dw-bar, .su-present, .find-open, .name, nav.pair')) {
    if (visible(e) && e.offsetWidth) boxes.push([e.classList[0], e.getBoundingClientRect()])
  }
  for (const e of document.querySelectorAll('.su-x-line[data-on], .su-x-side')) {
    const range = document.createRange()
    range.selectNodeContents(e)
    add(e.classList[0], range.getBoundingClientRect())
  }
  for (const e of layer.querySelectorAll('.su-x-photo, .su-x-print, figcaption, .su-x-item, .su-x-note, .su-x-last')) {
    if (!visible(e)) continue
    // The taller layout intentionally fades the uncapped backdrop behind the text.
    if (!compact && e.matches('.su-x-photo') && !layer.matches('.has-tree,.is-small,.is-across')) continue
    add(e.classList[0] || 'caption', e.getBoundingClientRect())
    if (e.matches('.su-x-photo') && e.offsetHeight < 60) bad.push('photo too short')
  }
  if (homes && [...layer.querySelectorAll('.su-x-last small span')].filter(e => visible(e) && e.offsetHeight).length !== homes) bad.push('missing places')
  if (expected.length) {
    for (const name of expected) if (!window.labels.some(l => l.name === name)) bad.push('missing map label')
    for (const { x, y, width } of window.labels) add('map label', new DOMRect(x - 4, y - 10, width + 8, 20))
  }
  if (document.documentElement.scrollWidth > innerWidth || q('.v-summary').scrollWidth > innerWidth) bad.push('horizontal overflow')
  return bad
}

try {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch()
    try {
      for (const touch of [true, false]) {
        const context = await browser.newContext({ hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' })
        await context.addInitScript(() => {
          const proto = CanvasRenderingContext2D.prototype, clear = proto.clearRect, fill = proto.fillText
          proto.clearRect = function (...args) {
            if (this.canvas.matches('.su-x-lines')) window.labels = []
            return clear.apply(this, args)
          }
          proto.fillText = function (name, x, y, ...args) {
            if (this.canvas.matches('.su-x-lines') && this.globalAlpha > .9) window.labels.push({ name, x, y, width: this.measureText(name).width })
            return fill.call(this, name, x, y, ...args)
          }
        })
        await context.route('**/visit', r => r.fulfill({ status: 204 }))
        for (const [width, height] of touch ? phones : windows) {
          const page = await context.newPage()
          await page.setViewportSize({ width, height })
          await page.goto(server.url + '?views#/summary')
          await page.waitForSelector('.su-x-film [data-on]')
          await page.evaluate(() => document.fonts.ready)
          for (const [i, { shot, say, from, long }] of stops.entries()) {
            const s = film.shots[shot], x = s.says[say]
            if (s.kind === 'sea' || s.kind === 'window') continue
            await page.evaluate(y => { const v = document.querySelector('.v-summary'); v.scrollTop = y * v.clientHeight }, from + long * .62)
            await page.waitForFunction(i => document.querySelector('.su-x-line[data-on]')?.dataset.stop === String(i), i, { timeout: 3000 })
            const expected = film.lines.filter(l => x.draw?.includes(l.id) || x.bright?.includes(l.id)).flatMap(l => l.ends).filter(Boolean)
            const homes = s.homes && (x.cue === 'tree' || (s.opens && !say)) ? Object.values(s.homes).flat().length : 0
            const errors = await page.evaluate(inspect, { shot, expected, homes, compact: height <= 637 })
            if (errors.length) problems.push(`${engine.name()} ${width}x${height} ${touch ? 'touch' : 'mouse'} stop ${i}: ${errors.join(', ')}`)
          }
          if (touch && width === 667 && height === 331) {
            await page.keyboard.press('Home')
            await page.waitForSelector('[data-stop="0"][data-on]')
            await page.tap('.su-next')
            await page.waitForSelector('[data-stop="1"][data-on]')
          }
          await page.close()
        }
        await context.close()
      }
    } finally { await browser.close() }
    console.log(engine.name(), phones.length + windows.length, 'short layouts checked')
  }
} finally { server.close() }
assert.deepEqual(problems, [])
