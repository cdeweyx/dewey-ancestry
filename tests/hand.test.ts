import test from 'node:test'
import assert from 'node:assert/strict'
import { closer, hold, seenFrom, under, within } from '../app/src/opening/hand.ts'
import { build, liftOf, poseOf, project, yearAt } from '../app/src/opening/scene.ts'

const near = (a: number, b: number, by: number, what: string) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} and ${b}`)
for (const [shape, W, H] of [['wide', 1665, 930], ['wide', 1280, 720], ['wide', 844, 390], ['tall', 390, 844], ['tall', 390, 664]] as const) {
  const p = poseOf(shape, H), at = { x: W * 0.45, y: H * 0.3 }, start = { x: p.x, z: p.z, d: p.d }
  const spot = under(p, start, W, H, at)
  test(`${shape} ${W}x${H}: the ground under a finger is where the drawing puts it`, () => { const q = project(p, W, H, spot.x, spot.z); near(q.x, at.x, 0.01, 'across'); near(q.y, at.y, 0.01, 'down') })
  test(`${shape} ${W}x${H}: untouched, the picture is exactly itself`, () => { const q = seenFrom(p, start, W, H).spot({ x: 77, y: 123 }); near(q.x, 77, 0.001, 'across'); near(q.y, 123, 0.001, 'down') })
  test(`${shape} ${W}x${H}: what's under the finger stays under it, and the picture agrees with the map's own view`, () => {
    let e = start; const to = { x: at.x + W * 0.12, y: at.y + H * 0.1 }
    for (let i = 1; i <= 10; i++) e = hold(p, e, W, H, spot, { x: at.x + ((to.x - at.x) * i) / 10, y: at.y + ((to.y - at.y) * i) / 10 })
    const moved = seenFrom(p, e, W, H).spot(at); near(moved.x, to.x, 0.01, 'across'); near(moved.y, to.y, 0.01, 'down')
    const map = project({ ...p, ...e }, W, H, spot.x, spot.z); near(map.x, to.x, 0.01, 'the map across'); near(map.y, to.y, 0.01, 'the map down')
  })
  test(`${shape} ${W}x${H}: closer keeps the spot under the hand, and never goes past what the map allows`, () => {
    const e = closer(p, start, W, H, 0.8, at), q = seenFrom(p, e, W, H).spot(at); near(q.x, at.x, 0.01, 'across'); near(q.y, at.y, 0.01, 'down')
    assert.equal(closer(p, start, W, H, 3, at).d, p.d); assert.ok(within(p, { x: 99, z: -99, d: 1 }).x <= 24)
  })
}

test('once the thick line fades, the lines behind the closest family are as wide as the map draws them', () => {
  // The map's own sum: 0.75 + 0.27 for the root of how many people a line carries, times how near it is.
  const rows = [['you', -1, 0, -9, 2, 30, 0], ['a', 0, 1, -12, 5, 29, 0], ['b', 1, 2, -14, 8, 28, 0], ['c', 2, 3, -15, 12, 27, 0], ['d', 3, 4, -14, 16, 26, 0], ['e', 4, 5, 3, 30, 25, 4]] as any
  for (const shape of ['wide', 'tall'] as const) {
    const s = build(rows, shape, shape === 'wide' ? 1665 : 390, shape === 'wide' ? 930 : 844), trail = s.lines.filter((l) => s.run.rows.includes(l.row))
    assert.equal(trail.length, 5)
    for (const l of trail) { assert.ok(l.full > l.w); assert.ok(l.full >= (0.75 + 0.27 * Math.sqrt(rows[l.row][5])) * 0.6 * s.scale - 1e-9 && l.full <= (0.75 + 0.27 * Math.sqrt(rows[l.row][5])) * 1.35 * s.scale + 1e-9) }
  }
})

test('held sideways, three rows of faces fit between 1900 and the row at the bottom, and a computer is left alone', () => {
  const rows = [['you', -1, 0, -9, 2, 30, 0], ['a', 0, 1, -12, 5, 29, 0], ['b', 1, 2, -14, 8, 28, 0]] as any
  const y = build(rows, 'wide', 844, 390).spots.map((s) => s.y)
  assert.ok(y[0] - y[1] > 40 && y[1] - y[2] > 40, `${y}`); assert.ok(y[0] + 19 < 312); assert.ok(y[2] > yearAt('wide', 844, 390, 1900))
  for (const H of [720, 800, 930]) assert.equal(liftOf('wide', H), 0); assert.equal(liftOf('tall', 664), 0)
})
