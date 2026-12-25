// The picture on the opening: the whole family over the places they lived, seen from where the map opens.
// Everything here is arithmetic on the numbers tools/opening/layout.mjs makes, so a script can check every line in it.

/** id, who they lead to (a row number), generation, map x, map z, people carried, marks */
export type Row = [string, number, number, number, number, number, number]
export const STORY = 1, GAP = 2, SEA = 4
export type ShapeName = 'wide' | 'tall'
export interface Pose { x: number; z: number; d: number; pitch: number; up: number }

const FOV = Math.tan((18 * Math.PI) / 180)
/** The camera for each shape of screen. The ground pictures are made from the same numbers, and the flight wakes up here. */
export const POSE: Record<ShapeName, Pose> = {
  wide: { x: 2.9, z: 23.6, d: 70, pitch: 41, up: 0 },
  tall: { x: 3.2, z: 22, d: 146, pitch: 48, up: 0.17 },
}
// How high You, your parents and your grandparents stand, as a share of the screen. Even rows, all of them on this side of 1900.
const ROWS: Record<ShapeName, number[]> = { wide: [0.915, 0.83, 0.745], tall: [0.6, 0.519, 0.438] }

/** A spot on the ground, in pixels, and how much bigger things look there than at the middle of the picture. */
export function project(p: Pose, W: number, H: number, x: number, z: number, y = 0.08) {
  const a = (p.pitch * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a)
  const dx = x - p.x, dy = y - 0.35 - s * p.d, dz = z - p.z + c * p.d
  const depth = -s * dy + c * dz, k = H / 2 / FOV
  return { x: W / 2 + (dx / depth) * k, y: H / 2 - ((c * dy + s * dz) / depth) * k - p.up * H, k: p.d / depth }
}
export const yearAt = (shape: ShapeName, W: number, H: number, year: number) => project(POSE[shape], W, H, 0, (2010 - year) * 0.1165, 0.03).y

export interface Line { row: number; w: number; story: boolean; run: boolean; at: Float32Array }
/** `run` is the one line that draws itself: its points, how far along each one is, and how wide the line is there. */
export interface Scene { lines: Line[]; spots: { x: number; y: number }[]; scale: number; run: { rows: number[]; at: number[]; far: number[]; w: number[] } }
const N = 20

/** From You back across the ocean, then on for as long as every link is proven. Whoever has the most family behind them leads. */
export function runOf(rows: Row[]) {
  const back = (i: number) => { const v = [i]; while (rows[v[0]][1] >= 0) v.unshift(rows[v[0]][1]); return v }
  const proven = (i: number) => back(i).every((j) => !(rows[j][6] & (STORY | GAP)))
  const most = (v: number[]) => v.reduce((a, b) => (a < 0 || rows[b][5] > rows[a][5] ? b : a), -1)
  const all = rows.map((_, i) => i).filter((i) => i > 0 && proven(i))
  let at = most(all.filter((i) => rows[i][6] & SEA))
  if (at < 0) at = most(all.filter((i) => rows[i][2] === 4))
  if (at < 0) return []
  for (let next = at; next >= 0; next = most(all.filter((i) => rows[i][1] === at))) at = next
  return back(at)
}

export function build(rows: Row[], shape: ShapeName, W: number, H: number): Scene {
  const pose = POSE[shape], scale = shape === 'wide' ? H / 930 : 0.7 * Math.min(H / 844, W / 390)
  const flat = rows.map((r) => project(pose, W, H, r[3], r[4]))
  const spots = rows.map((r, i) => (r[2] < 3 ? { x: flat[i].x, y: ROWS[shape][r[2]] * H } : { x: flat[i].x, y: flat[i].y }))
  const trail = runOf(rows), lines: Line[] = []
  // Two crossings from one person are strands of one rope: the farther east it goes, the higher it arches, so they never cross.
  const lift = rows.map((p, i) => (p[6] & SEA ? 0.1 + Math.min(1, Math.max(0, p[2] - 4)) * 0.04 + rows.filter((q, j) => j !== i && q[6] & SEA && q[1] === p[1] && q[3] < p[3]).length * 0.06 : 0))
  rows.forEach((p, i) => {
    if (p[1] < 0) return
    const c = rows[p[1]], sea = !!(p[6] & SEA), at = new Float32Array((N + 1) * 2), long = Math.hypot(p[3] - c[3], p[4] - c[4]), A = spots[p[1]], Z = spots[i]
    let k = 0
    for (let j = 0; j <= N; j++) {
      const t = j / N, s = 1 - t, b0 = s ** 3, b1 = 3 * s * s * t, b2 = 3 * s * t * t, b3 = t ** 3
      if (p[2] <= 3) { // the closest family joins in even curves, out of one person and up into the next
        const up = (A.y - Z.y) * 0.6
        at[j * 2] = (b0 + b1) * A.x + (b2 + b3) * Z.x; at[j * 2 + 1] = b0 * A.y + b1 * (A.y - up) + b2 * (Z.y + up) + b3 * Z.y; k += 1.3 / (N + 1)
        continue
      }
      let x: number, z: number
      if (sea) { x = c[3] + (p[3] - c[3]) * t; z = c[4] + (p[4] - c[4]) * t + Math.sin(t * Math.PI) * Math.min(long * lift[i], 6.5) }
      else { const m = (c[4] + p[4]) / 2; x = (b0 + 0.9 * b1 + 0.1 * b2) * c[3] + (0.1 * b1 + 0.9 * b2 + b3) * p[3]; z = b0 * c[4] + b1 * (c[4] + (m - c[4]) * 1.1) + b2 * (p[4] + (m - p[4]) * 1.1) + b3 * p[4] }
      const v = project(pose, W, H, x, z); at[j * 2] = v.x; at[j * 2 + 1] = v.y; k += v.k / (N + 1)
    }
    const run = trail.includes(i), w = (0.75 + 0.27 * Math.sqrt(p[5])) * Math.min(1.35, Math.max(0.6, k))
    lines.push({ row: i, story: !!(p[6] & STORY), run, w: Math.max(0.9, w) * scale, at })
  })
  lines.sort((a, b) => Number(a.run) - Number(b.run) || a.w - b.w)
  const run: Scene['run'] = { rows: trail, at: [], far: [], w: [] }
  trail.slice(1).forEach((r, n, all) => {
    const l = lines.find((q) => q.row === r)!, wide = (g: number) => (6.4 - 3 * (g / all.length)) * scale
    for (let j = n ? 1 : 0; j <= N; j++) {
      const x = l.at[j * 2], y = l.at[j * 2 + 1], k = run.far.length
      run.far.push(k ? run.far[k - 1] + Math.hypot(x - run.at[k * 2 - 2], y - run.at[k * 2 - 1]) : 0); run.at.push(x, y); run.w.push(wide(n + j / N))
    }
  })
  return { lines, spots, scale, run }
}

export interface Look { line: string; edge: string }
const trace = (g: CanvasRenderingContext2D, a: ArrayLike<number>) => { g.beginPath(); g.moveTo(a[0], a[1]); for (let i = 2; i < a.length; i += 2) g.lineTo(a[i], a[i + 1]) }

/** The whole family, drawn once. The line that runs leaves its paper track here, for `run` to fill. */
export function draw(g: CanvasRenderingContext2D, s: Scene, look: Look) {
  g.lineCap = 'round'; g.lineJoin = 'round'; g.globalAlpha = 1
  // Family stories are thin and broken. What's proven is solid, with a paper edge that lifts it off the map.
  g.strokeStyle = look.line
  for (const l of s.lines) if (l.story) { const w = Math.max(0.75 * s.scale, l.w * 0.7); g.lineWidth = w; g.setLineDash([Math.max(3.4 * s.scale, w * 2.6), Math.max(2.4 * s.scale, w * 1.7)]); trace(g, l.at); g.stroke() }
  g.setLineDash([])
  const solid = s.lines.filter((l) => !l.story)
  g.strokeStyle = look.edge; for (const l of solid) if (!l.run) { g.lineWidth = l.w + 2.4 * s.scale; trace(g, l.at); g.stroke() }
  g.strokeStyle = look.line; for (const l of solid) if (!l.run) { g.lineWidth = l.w; trace(g, l.at); g.stroke() }
  g.strokeStyle = look.edge; stretch(g, s, 0, 1, 3.2 * s.scale)
}

/** The red line between two points of its way, 0 to 1. Each frame only adds the piece that's new, so nothing is ever redrawn. */
export function run(g: CanvasRenderingContext2D, s: Scene, from: number, to: number, look: Look) { g.strokeStyle = look.line; stretch(g, s, from, to, 0) }
function stretch(g: CanvasRenderingContext2D, s: Scene, from: number, to: number, more: number) {
  const { at, far, w } = s.run, all = far.at(-1)
  if (!all || to <= from) return
  g.lineCap = 'round'
  const a = from * all, b = to * all
  for (let i = 1; i < far.length; i++) {
    if (far[i] <= a || far[i - 1] >= b) continue
    const on = (d: number) => { const u = Math.min(1, Math.max(0, (d - far[i - 1]) / (far[i] - far[i - 1] || 1))); return [at[i * 2 - 2] + (at[i * 2] - at[i * 2 - 2]) * u, at[i * 2 - 1] + (at[i * 2 + 1] - at[i * 2 - 1]) * u] as const }
    const p = on(a), q = on(b)
    g.lineWidth = w[i] + more; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke()
  }
}
