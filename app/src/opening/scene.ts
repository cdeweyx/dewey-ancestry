// The picture on the opening: the whole family as one tree, and the same tree over the places they lived.
// Everything here is arithmetic on the numbers tools/opening/layout.mjs makes, so a script can check every line in it.

/** id, who they lead to (a row number), generation, map x, map z, tree angle, tree distance, people carried, marks, country */
export type Row = [string, number, number, number, number, number, number, number, number, number]
export const STORY = 1, GAP = 2, SEA = 4
export interface Shape { rows: Row[] }
export interface Pose { x: number; z: number; d: number; pitch: number; up: number }

const FOV = Math.tan((18 * Math.PI) / 180)
/** The camera for each shape of screen. The ground pictures are made from the same numbers. */
export const POSE: Record<'wide' | 'tall', Pose> = {
  wide: { x: 2.9, z: 23.6, d: 70, pitch: 41, up: 0 },
  tall: { x: 1.6, z: 22, d: 146, pitch: 48, up: 0.17 },
}
const FAN = { wide: { r: 0.85, from: -52, to: 68, sx: 1 }, tall: { r: 0.55, from: -44, to: 54, sx: 0.66 } }

/** A spot on the ground, in pixels, and how much bigger things look there than at the middle of the picture. */
export function project(p: Pose, W: number, H: number, x: number, z: number, y = 0.08) {
  const a = (p.pitch * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a)
  const dx = x - p.x, dy = y - 0.35 - s * p.d, dz = z - p.z + c * p.d
  const depth = -s * dy + c * dz, k = H / 2 / FOV
  return { x: W / 2 + (dx / depth) * k, y: H / 2 - ((c * dy + s * dz) / depth) * k - p.up * H, k: p.d / depth }
}

export interface Line { row: number; kid: number; w: number; story: boolean; sea: boolean; g: number; tree: Float32Array; map: Float32Array }
export interface Scene { lines: Line[]; tree: { x: number; y: number }[]; map: { x: number; y: number; k: number }[]; scale: number }
export const N = 20

export function build(rows: Row[], shape: 'wide' | 'tall', W: number, H: number): Scene {
  const pose = POSE[shape], fan = FAN[shape], scale = shape === 'wide' ? H / 930 : 0.66 * (H / 844)
  const map = rows.map((r) => project(pose, W, H, r[3], r[4]))
  const root = shape === 'tall' ? { x: W * 0.44, y: map[0].y } : map[0], R = fan.r * H, rad = Math.PI / 180
  const turn = (a: number) => (fan.from + (fan.to - fan.from) * a) * rad
  const at = (a: number, r: number) => ({ x: root.x + r * R * Math.sin(a) * fan.sx, y: root.y - r * R * Math.cos(a) })
  const tree = rows.map((r) => at(r[2] ? turn(r[5]) : 0, r[6]))
  const lines: Line[] = []
  // Two crossings from one person are strands of one rope: the farther east it goes, the higher it arches, so they never cross.
  const lift = rows.map((p, i) => (p[8] & SEA ? 0.1 + Math.min(1, Math.max(0, p[2] - 4)) * 0.04 + rows.filter((q, j) => j !== i && q[8] & SEA && q[1] === p[1] && q[3] < p[3]).length * 0.06 : 0))
  rows.forEach((p, i) => {
    if (p[1] < 0) return
    const c = rows[p[1]], sea = !!(p[8] & SEA), t1 = new Float32Array((N + 1) * 2), m1 = new Float32Array((N + 1) * 2)
    const aP = turn(p[5]), aC = c[2] ? turn(c[5]) : aP, long = Math.hypot(p[3] - c[3], p[4] - c[4])
    let k = 0
    for (let j = 0; j <= N; j++) {
      const t = j / N, s = 1 - t
      const e = 1 - s ** 1.9, q = at(aC + (aP - aC) * e, c[6] + (p[6] - c[6]) * t)
      t1[j * 2] = q.x; t1[j * 2 + 1] = q.y
      let x: number, z: number
      if (sea) { x = c[3] + (p[3] - c[3]) * t; z = c[4] + (p[4] - c[4]) * t + Math.sin(t * Math.PI) * Math.min(long * lift[i], 6.5) }
      else { const b0 = s ** 3, b1 = 3 * s * s * t, b2 = 3 * s * t * t, b3 = t ** 3, m = (c[4] + p[4]) / 2; x = (b0 + 0.9 * b1 + 0.1 * b2) * c[3] + (0.1 * b1 + 0.9 * b2 + b3) * p[3]; z = b0 * c[4] + b1 * (c[4] + (m - c[4]) * 1.1) + b2 * (p[4] + (m - p[4]) * 1.1) + b3 * p[4] }
      const v = project(pose, W, H, x, z); m1[j * 2] = v.x; m1[j * 2 + 1] = v.y; k += v.k / (N + 1)
    }
    lines.push({ row: i, kid: p[1], g: p[2], sea, story: !!(p[8] & STORY), w: Math.max(0.75, (0.45 + 0.6 * Math.sqrt(p[7])) * Math.min(2.4, Math.max(0.45, k))) * scale, tree: t1, map: m1 })
  })
  lines.sort((a, b) => a.w - b.w)
  return { lines, tree, map, scale }
}

export interface Look { line: string; edge: string; shade: string }
/** One picture. `m` is 0 for the tree and 1 for the map; `out` is how far the tree has grown from You, 0 to 1. */
export function draw(g: CanvasRenderingContext2D, s: Scene, m: number, out: number, look: Look) {
  const far = 19, grown = out * (far + 1)
  g.lineCap = 'round'; g.lineJoin = 'round'
  const solid: { p: Path2D; w: number }[] = [], story = new Map<number, Path2D>()
  for (const l of s.lines) {
    const part = Math.min(1, grown - l.g + 1)
    if (part <= 0) continue
    const w = l.story ? Math.max(0.75 * s.scale, Math.round(l.w * 0.55 * 4) / 4) : l.w
    let p: Path2D
    if (l.story) { p = story.get(w) ?? new Path2D(); story.set(w, p) } else solid.push({ p: (p = new Path2D()), w })
    const n = part * N
    for (let j = 0; j <= Math.ceil(n); j++) {
      const f = Math.min(j, n), a = Math.floor(f), b = Math.min(N, a + 1), u = f - a
      const tx = l.tree[a * 2] + (l.tree[b * 2] - l.tree[a * 2]) * u, ty = l.tree[a * 2 + 1] + (l.tree[b * 2 + 1] - l.tree[a * 2 + 1]) * u
      const mx = l.map[a * 2] + (l.map[b * 2] - l.map[a * 2]) * u, my = l.map[a * 2 + 1] + (l.map[b * 2 + 1] - l.map[a * 2 + 1]) * u
      const x = tx + (mx - tx) * m, y = ty + (my - ty) * m
      if (j) p.lineTo(x, y); else p.moveTo(x, y)
    }
  }
  // Family stories are thin and broken. What's proven is solid, with a paper edge that lifts it off the map.
  g.strokeStyle = look.line; g.globalAlpha = 0.8
  for (const [w, p] of story) { g.lineWidth = w; g.setLineDash([Math.max(3.4 * s.scale, w * 2.6), Math.max(2.4 * s.scale, w * 1.7)]); g.stroke(p) }
  g.setLineDash([])
  g.save(); g.strokeStyle = look.shade; g.globalAlpha = 1; g.translate(1.2 * s.scale, 2.4 * s.scale)
  for (const l of solid) if (l.w > 2.4 * s.scale) { g.lineWidth = l.w + 1.5 * s.scale; g.stroke(l.p) }
  g.restore(); g.globalAlpha = 1
  g.strokeStyle = look.edge; for (const l of solid) { g.lineWidth = l.w + 2.4 * s.scale; g.stroke(l.p) }
  g.strokeStyle = look.line; for (const l of solid) { g.lineWidth = l.w; g.stroke(l.p) }
  g.globalAlpha = 1
}

export const spot = (s: Scene, i: number, m: number) => ({ x: s.tree[i].x + (s.map[i].x - s.tree[i].x) * m, y: s.tree[i].y + (s.map[i].y - s.tree[i].y) * m })
