// After npm run build: node tests/fan-page.mjs [chromium|webkit]
import assert from 'node:assert/strict'
import * as pw from 'playwright'
import { look } from '../app/src/views/tree/look.ts'
import { startServer } from '../server/server.mjs'

const engine = process.argv[2] ?? 'chromium'
const server = await startServer({ root: 'build/sample', port: 0, stay: true })
const browser = await pw[engine].launch()
const errors = []
const camera = p => p.evaluate(() => {
  const { x, y, z } = window.treeStage.cam
  return [x.x, y.x, z.x]
})
const settle = async p => {
  await p.waitForFunction(() => window.treeStage?.scene?.mode === 'fan' && window.treeStage.asleep)
}
const start = async (width, height, touch, still) => {
  const p = await browser.newPage({ viewport: { width, height }, hasTouch: touch, reducedMotion: still ? 'reduce' : 'no-preference' })
  p.setDefaultTimeout(10000)
  p.on('pageerror', e => errors.push(e.message))
  await p.goto(server.url + '?views#/tree/fan')
  await settle(p)
  return p
}
// Sample both arcs of every piece in screen coordinates. Follow the links
// independently so a missing or stale highlight can't pass as a short path.
const check = async (p, id) => {
  await p.waitForFunction(id => {
    const s = window.treeStage, page = document.querySelector('.view > .sheet')
    return page && !page.getAnimations().length && s.opts.picked === id && s.opts.inset.right &&
      Math.abs(s.opts.inset.right - (innerWidth - page.offsetLeft)) < 1
  }, id)
  await settle(p)
  const got = await p.evaluate(id => {
    const { scene: s, cam, onWay, host } = window.treeStage
    const sheet = document.querySelector('.view > .sheet').getBoundingClientRect()
    const box = host.getBoundingClientRect(), z = cam.z.x
    const cx = box.left + s.cx * z + cam.x.x, cy = box.top + s.cy * z + cam.y.x
    let left = cx, right = cx, top = cy, bottom = cy
    const path = []
    for (let n = s.nodes.find(n => n.id === id); n; n = s.nodes.find(q => q.key === n.out)) {
      path.push(n.key)
      if (!n.slot.back) break
      const { a0, a1, r0, r1 } = n.wedge
      for (const r of [r0, r1]) for (let i = 0; i <= 128; i++) {
        const a = a0 + (a1 - a0) * i / 128, x = cx - Math.cos(a) * r * z, y = cy - Math.sin(a) * r * z
        left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y)
      }
    }
    const names = [...host.querySelectorAll('.tree-p.is-lit .tree-line')].map(el => el.getBoundingClientRect())
    const title = document.querySelector('.name').getBoundingClientRect()
    const labels = [...host.querySelectorAll('.tree-words:not(.is-going) .tree-line')].map(el => el.getBoundingClientRect())
    const below = !s.wheel || labels.every(r => r.top >= title.bottom || r.left >= title.right || r.right <= title.left)
    return { width: innerWidth, below, gap: sheet.left - right, left, top, bottom, foot: document.querySelector('.row, nav.views').getBoundingClientRect().top,
      path: path.sort(), lit: [...onWay].sort(), clear: names.every(q => q.left >= 0 && q.right <= sheet.left), z, wheel: s.wheel }
  }, id)
  assert.deepEqual(got.lit, got.path)
  assert.ok(got.path.length > 1 && got.gap >= 8 && got.left >= 8 && got.top >= 0 && got.bottom <= got.foot && got.clear && got.below, JSON.stringify(got))
  if (got.wheel) assert.equal(got.z, 1)
  console.log(engine, got.width, 'gap', got.gap.toFixed(1), 'zoom', got.z.toFixed(2))
}
const pick = async (p, id) => {
  await p.evaluate(id => { location.hash = '#/tree/fan?person=' + id }, id)
  await check(p, id)
}
const close = async p => {
  await p.locator('.view > .sheet .sheet-x').click()
  await p.waitForSelector('.view > .sheet', { state: 'detached' })
  await settle(p)
}
const extremes = p => p.evaluate(() => {
  const slices = window.treeStage.scene.nodes.filter(n => n.slot.back).sort((a, b) => a.x - b.x)
  return [slices[0].id, slices.at(-1).id, slices.find(n => n.slot.back === 1).id]
})
// A different profile in the same sheet must keep the original fan opener.
// Use the same text-only enlargement as the accessibility suite.
async function switchAtDoubleText(width, height) {
  const p = await start(width, height, true, true)
  await p.evaluate(() => { document.documentElement.style.fontSize = '212.5%' })
  await p.waitForFunction(() => getComputedStyle(document.documentElement).fontSize === '34px')
  await p.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
  await settle(p)
  const home = await camera(p)
  const key = await p.evaluate(() => window.treeStage.scene.nodes.filter(n => n.slot.back === 2).sort((a, b) => b.x - a.x)[0].key)
  const opener = p.locator(`.tree-p[data-key="${key}"]`)
  await opener.press('Enter')
  const focusedPerson = async () => {
    await p.waitForSelector('.view > .sheet h2:focus')
    const id = new URLSearchParams(new URL(p.url()).hash.split('?')[1]).get('person')
    await check(p, id)
    return id
  }
  const first = await focusedPerson()
  await p.locator('.sheet .family button.row-of').first().press('Enter')
  await p.waitForURL(u => new URLSearchParams(u.hash.split('?')[1]).get('person') !== first)
  await p.waitForSelector('.sheet-was', { state: 'detached' })
  assert.notEqual(await focusedPerson(), first)
  await p.locator('.view > .sheet').evaluate(el => Promise.all(el.getAnimations({ subtree: true }).map(a => a.finished)))
  // At less than 1x the tablet still shows this name. A marker at the
  // center of its slice would sit directly under the lettering.
  if (width === 820) {
    const color = await p.evaluate(() => {
      const { scene, opts, cam, canvas } = window.treeStage
      const { a0, a1, r0, r1 } = scene.nodes.find(n => n.key === opts.picked).wedge
      const a = (a0 + a1) / 2, r = (r0 + r1) / 2
      const x = (scene.cx - Math.cos(a) * r) * cam.z.x + cam.x.x
      const y = (scene.cy - Math.sin(a) * r) * cam.z.x + cam.y.x
      return [...canvas.getContext('2d').getImageData(x, y, 1, 1).data].slice(0, 3)
    })
    assert.notDeepEqual(color, look.dot.slice(1).match(/../g).map(hex => parseInt(hex, 16)))
  }
  if (process.env.ANC_SHOTS) await p.screenshot({ path: `.context/tmp/${engine}-switch-${width}.png` })
  await p.keyboard.press('Escape')
  await p.waitForSelector('.view > .sheet', { state: 'detached' })
  await settle(p)
  assert.ok(await opener.evaluate(e => e === document.activeElement), 'focus returns to the original fan button')
  assert.deepEqual(await camera(p), home)
  await p.close()
}
try {
  await switchAtDoubleText(667, 375)
  await switchAtDoubleText(820, 1180)
  for (const still of [false, true]) {
    const p = await start(667, 375, true, still), home = await camera(p)
    const [left, right, parent] = await extremes(p)
    const [x, y] = await p.evaluate(() => {
      const { scene, cam } = window.treeStage, n = scene.nodes.findLast(n => n.slot.back > 2 && document.elementFromPoint(n.x + cam.x.x, n.y + cam.y.x)?.classList.contains('tree-host'))
      return [n.x + cam.x.x, n.y + cam.y.x]
    })
    await p.touchscreen.tap(x, y)
    await p.waitForSelector('.tree-card')
    const tapped = await p.evaluate(() => window.treeStage.opts.picked)
    if (!p.url().includes('person=')) await p.locator('.tree-card').tap()
    await check(p, tapped)
    await pick(p, right)
    await pick(p, parent)
    await pick(p, left)
    await close(p)
    assert.deepEqual(await camera(p), home)
    // A regular opening glides, a reduced-motion opening lands in one step.
    await p.evaluate(id => {
      window.positions = new Set()
      window.overlap = 0
      const sample = () => {
        const { cam, scene, onWay, opts } = window.treeStage
        window.positions.add(Math.round(cam.x.x))
        const sheet = document.querySelector('.view > .sheet')
        if (opts.inset.right && sheet && Number(getComputedStyle(sheet).opacity) >= 0.5) {
          const edge = sheet.getBoundingClientRect().left
          for (const n of scene.nodes) if (onWay.has(n.key) && n.slot.back) {
            const { a0, a1, r1 } = n.wedge
            for (let i = 0; i <= 32; i++) {
              const x = scene.cx - Math.cos(a0 + (a1 - a0) * i / 32) * r1
              window.overlap = Math.max(window.overlap, x * cam.z.x + cam.x.x - edge)
            }
          }
        }
        if (!window.treeStage.opts.inset.right || !window.treeStage.asleep) requestAnimationFrame(sample)
      }
      sample(); location.hash = '#/tree/fan?person=' + id
    }, right)
    await check(p, right)
    assert.equal(await p.evaluate(() => window.positions.size > 2), !still)
    assert.equal(await p.evaluate(() => window.overlap), 0)
    for (const [width, height] of [[568, 320], [390, 844], [844, 390], [820, 1180], [1024, 768], [667, 375]]) {
      await p.setViewportSize({ width, height })
      await p.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
      if (width === 390) { // The full-width sheet intentionally covers the fan.
        await p.waitForFunction(() => !window.treeStage.opts.inset.right)
      } else await check(p, right)
    }
    await close(p)
    assert.deepEqual(await camera(p), home)
    await p.close()
  }
  const p = await start(1440, 900, false, false)
  const [, right, parent] = await extremes(p)
  // Start in open sky so hovering a different slice cannot change the selection.
  await p.mouse.move(280, 170)
  await p.mouse.wheel(0, -260)
  await p.waitForFunction(() => window.treeStage.zoomed)
  await settle(p)
  const zoom = await camera(p)
  await p.mouse.down(); await p.mouse.move(140, 130, { steps: 8 }); await p.mouse.up()
  await p.mouse.move(5, 5)
  await settle(p)
  const before = await camera(p)
  assert.ok(before[2] > 1 && before[0] !== zoom[0])
  await pick(p, right)
  await pick(p, parent)
  await p.mouse.move(400, 420); await p.mouse.wheel(0, -100)
  await p.mouse.down(); await p.mouse.move(750, 420, { steps: 12 }); await p.mouse.up()
  await check(p, parent)
  await p.mouse.wheel(0, -1000)
  await p.waitForFunction(() => window.treeStage.cam.z.x > 2)
  await check(p, parent)
  await close(p)
  assert.deepEqual(await camera(p), before)
  await p.close()
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  server.close()
}
