// The lines on the opening that touch the closest family: they stay with the faces, and the thick one has no corner.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { build, SEA, FACE, stretch } from '../app/src/opening/scene.ts'
import type { Row } from '../app/src/opening/scene.ts'
import { poseOf } from '../app/src/opening/scene.ts'
import { seenFrom } from '../app/src/opening/hand.ts'

// Made up: one person, a parent, a grandparent, two close together, then over the ocean.
const rows: Row[] = [['a', -1, 0, -10, 2, 6, 0], ['b', 0, 1, -13, 5, 5, 0], ['c', 1, 2, -10, 9, 4, 0], ['d', 2, 3, -8, 12.5, 3, 0], ['e', 3, 4, -7.2, 14.6, 2, 0], ['f', 4, 5, 13, 16, 1, SEA | FACE]]

test('a line that starts at one of the closest family goes with them, and its far end stays', () => {
  const s = build(rows, 'tall', 390, 844), l = s.lines.find((x) => x.held)!, from = s.spots[2]
  assert.equal(l.row, 3)
  const ends = (d: string) => { const v = d.slice(1).split('L').map((p) => p.split(' ').map(Number)); return [v[0], v.at(-1)!] }
  const [a0, z0] = ends(stretch(l, from, from)), [a1, z1] = ends(stretch(l, from, { x: from.x + 30, y: from.y - 12 }))
  assert.ok(Math.abs(a1[0] - a0[0] - 30) < 0.11 && Math.abs(a1[1] - a0[1] + 12) < 0.11)
  assert.deepEqual(z1, z0)
})

test('on a wide screen the thick line turns no corner where two pieces of it meet', () => {
  const s = build(rows, 'wide', 1440, 900), at = (r: number) => s.lines.find((l) => l.row === r)!.at
  for (const [one, two] of [[3, 4], [4, 5]]) {
    const a = at(one), z = at(two), n = a.length
    assert.ok(Math.hypot(a[n - 2] - z[0], a[n - 1] - z[1]) < 0.5, 'they still meet')
    const into = Math.atan2(a[n - 1] - a[n - 3], a[n - 2] - a[n - 4]), out = Math.atan2(z[3] - z[1], z[2] - z[0])
    const turn = Math.abs(Math.atan2(Math.sin(out - into), Math.cos(out - into))) * 180 / Math.PI
    assert.ok(turn < 40, `it turns ${turn.toFixed(0)} degrees at ${one}`)
  }
})

test('the picture goes down the screen as far as the map says it has slid', () => {
  const p = poseOf('tall', 844), a = seenFrom(p, p, 390, 844), b = seenFrom(p, p, 390, 844, 25), at = { x: 100, y: 300 }
  assert.ok(Math.abs(b.spot(at).y - a.spot(at).y - 25) < 0.01 && Math.abs(b.spot(at).x - a.spot(at).x) < 0.01)
})
