// The picture on the opening: the whole family over the places they lived, seen from where the map opens.
// Everything here is arithmetic on the numbers tools/opening/layout.mjs makes, so a script can check every line in it.

/** id, who they lead to (a row number), generation, map x, map z, people carried, marks */
export type Row = [string, number, number, number, number, number, number]
export const STORY = 1, ALONE = 2, SEA = 4, BESIDE = 8, FACE = 16
export type ShapeName = 'wide' | 'tall'
export interface Pose { x: number; z: number; d: number; pitch: number; up: number }

const FOV = Math.tan((18 * Math.PI) / 180)
/** The camera for each shape of screen. The ground pictures are made from the same numbers, and the flight wakes up here. */
export const POSE: Record<ShapeName, Pose> = {
  wide: { x: 2.9, z: 23.6, d: 70, pitch: 41, up: 0.045 },
  tall: { x: 4.2, z: 22, d: 168, pitch: 48, up: 0.17 },
}
/** On a very short screen, like a phone held sideways, the picture sits higher, so three rows of people fit between 1900 and the bar.
 * It's only higher on the screen. The camera is the same one, so the map lines up with it. */
export const poseOf = (shape: ShapeName, H: number): Pose => ({ ...POSE[shape], up: POSE[shape].up + (shape === 'wide' ? 0.155 * Math.min(1, Math.max(0, (720 - H) / 330)) : 0) })
/** How far up that is, in pixels. */
export const liftOf = (shape: ShapeName, H: number) => (poseOf(shape, H).up - POSE[shape].up) * H
// How far down Conor, his parents and his grandparents stand. Even rows, all on this side of 1900, and on a computer Conor stays clear
// of the bar along the bottom: 80px for the bar, and a little air over it.
const rowsOf = (shape: ShapeName, H: number, unit: number) => {
  const first = shape === 'tall' ? 0.607 * H : Math.min(0.845 * H, H - 92 - 47 * unit), third = (shape === 'tall' ? 0.431 : 0.66) * H - liftOf(shape, H)
  return [first, (first + third) / 2, third]
}

/** A spot on the ground, in pixels, and how much bigger things look there than at the middle of the picture. */
export function project(p: Pose, W: number, H: number, x: number, z: number, y = 0.08) {
  const a = (p.pitch * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a)
  const dx = x - p.x, dy = y - 0.35 - s * p.d, dz = z - p.z + c * p.d
  const depth = -s * dy + c * dz, k = H / 2 / FOV
  return { x: W / 2 + (dx / depth) * k, y: H / 2 - ((c * dy + s * dz) / depth) * k - p.up * H, k: p.d / depth }
}
export const yearAt = (shape: ShapeName, W: number, H: number, year: number) => project(poseOf(shape, H), W, H, 0, (2010 - year) * 0.1165, 0.03).y

/** One line, from the person below to the parent above. `near` is somebody close enough to have a face. */
export interface Line { row: number; w: number; /** How wide the map draws the same line. The one that runs starts out thinner here, so it can thicken. */ full: number; story: boolean; near: boolean; /** It starts at one of the closest family, so that end travels with them */ held: boolean; at: Float32Array }
/** `run` is the one line that thickens: its points, how far along each one is, and how wide it ends up there. */
export interface Scene { lines: Line[]; spots: { x: number; y: number }[]; scale: number; run: { rows: number[]; at: number[]; far: number[]; w: number[] } }
const N = 24
export interface Spot { x: number; y: number }

/** From You back across the ocean, then on for as long as every link is proven. Whoever has the most family behind them leads. */
export function runOf(rows: Row[]) {
  const back = (i: number) => { const v = [i]; while (rows[v[0]][1] >= 0) v.unshift(rows[v[0]][1]); return v }
  const proven = (i: number) => back(i).every((j) => !(rows[j][6] & (STORY | BESIDE)))
  const most = (v: number[]) => v.reduce((a, b) => (a < 0 || rows[b][5] > rows[a][5] ? b : a), -1)
  const all = rows.map((_, i) => i).filter((i) => i > 0 && proven(i))
  let at = most(all.filter((i) => rows[i][6] & SEA))
  if (at < 0) at = most(all.filter((i) => rows[i][2] === 4))
  if (at < 0) return []
  for (let next = at; next >= 0; next = most(all.filter((i) => rows[i][1] === at))) at = next
  return back(at)
}

/** Who somebody's line goes up to. A brother or sister has the same two parents as the person they stand beside. */
export const parentsOf = (rows: Row[], i: number) => { const of = rows[i][6] & BESIDE ? rows[i][1] : i; return rows.flatMap((r, j) => (r[1] === of && !(r[6] & BESIDE) ? [j] : [])) }

/** A line in the closest family: straight up from the person for `clear`, past every name, then a round turn to the side of their parent. */
export function nearLine(A: Spot, Z: Spot, clear: number, under = 0, out = new Float32Array((N + 1) * 2)) {
  // Somebody right overhead: the line stops under their name, and eases back to their middle as they move aside.
  const side = Math.abs(Z.x - A.x)
  if (side < 8) { const top = Z.y + under * (1 - side / 8); for (let j = 0; j <= N; j++) { out[j * 2] = A.x + (Z.x - A.x) * (j / N); out[j * 2 + 1] = A.y + (top - A.y) * (j / N) } return out }
  const high = Math.abs(A.y - Z.y), r = Math.min(Math.abs(Z.x - A.x), Math.max(high - clear, high * 0.25)), dir = Math.sign(Z.x - A.x), straight = high - r
  for (let j = 0; j <= N; j++) {
    const t = j / N
    if (t < 0.3) { out[j * 2] = A.x; out[j * 2 + 1] = A.y - straight * (t / 0.3); continue }
    if (t > 0.8) { out[j * 2] = A.x + dir * (r + (Math.abs(Z.x - A.x) - r) * ((t - 0.8) / 0.2)); out[j * 2 + 1] = Z.y; continue }
    const a = ((t - 0.3) / 0.5) * (Math.PI / 2)
    out[j * 2] = A.x + dir * r * (1 - Math.cos(a)); out[j * 2 + 1] = A.y - straight - r * Math.sin(a)
  }
  return out
}
/** A brother or sister's line: up, across under the names, and into the line the two of them share. */
export function besideLine(S: Spot, of: Spot, up: number, r: number) {
  const dir = Math.sign(of.x - S.x), y = S.y - up
  return `M${S.x} ${S.y}V${y + r}Q${S.x} ${y} ${S.x + dir * r} ${y}H${of.x - dir * r}Q${of.x} ${y} ${of.x} ${y - r}`
}

/** How much bigger or smaller faces are than on the screens this was drawn for, 1665 by 930 and 390 by 844. */
export const unitOf = (shape: ShapeName, W: number, H: number) => (shape === 'wide' ? H / 930 : Math.min(H / 844, W / 390))
/** How far above a brother or sister their line turns, clear of every name, and how round that turn is. */
const UNDER: Record<ShapeName, [number, number]> = { wide: [48, 9], tall: [27, 7] }
/** Names shrink with a small screen so neighbors never touch, and never under 15px. */
export const nameOf = (shape: ShapeName, unit: number) => (shape === 'wide' ? Math.min(21, Math.max(16, 21 * unit)) : Math.min(18, Math.max(15, 18 * unit)))
/** From the middle of a grandparent's face to just under their name. On a computer the name is beside the face, so the line runs up to them. */
const underName = (shape: ShapeName, unit: number) => (shape === 'wide' ? 0 : 20 * unit + 5 + nameOf(shape, unit))
/** One of the closest family's lines as a path, for wherever everybody is right now. */
export function tie(rows: Row[], i: number, at: Spot[], shape: ShapeName, unit: number, into?: Float32Array<ArrayBuffer>) {
  const [up, r] = UNDER[shape].map((v) => v * unit)
  if (rows[i][6] & BESIDE) return besideLine(at[i], at[rows[i][1]], up, r)
  const a = nearLine(at[rows[i][1]], at[i], up + r, underName(shape, unit), into); let d = `M${a[0].toFixed(1)} ${a[1].toFixed(1)}`
  for (let j = 2; j < a.length; j += 2) d += `L${a[j].toFixed(1)} ${a[j + 1].toFixed(1)}`
  return d
}

/** On a wide screen the thick line passes two people very close together before it sets out over the ocean. It goes through them in one curve, with no corner at either. */
function soften(trail: number[], lines: Line[]) {
  const on = trail.map((r) => lines.find((l) => l.row === r)?.at), first = on.findIndex((_, k) => k > 0 && !lines.find((l) => l.row === trail[k])!.near)
  for (let k = first; k > 0 && k < Math.min(first + 2, on.length - 1); k++) {
    const a = on[k]!, z = on[k + 1]!, end = N * 2, X = [a[0], a[end]], Y = [a[1], a[end + 1]], far = Math.hypot(X[1] - X[0], Y[1] - Y[0])
    const way = (x: number, y: number) => { const d = Math.hypot(x, y) || 1; return [(x / d) * far * 0.7, (y / d) * far * 0.7] }
    // Into the next piece the way that piece goes, and out of the last one the way it came.
    const out = k + 1 < first + 2 && k + 1 < on.length - 1 ? way(z[end] - X[0], z[end + 1] - Y[0]) : way(z[12] - X[1], z[13] - Y[1])
    const into = k === first ? way(X[1] - X[0], (Y[1] - Y[0]) * 0.35) : way(X[1] - on[k - 1]![0], Y[1] - on[k - 1]![1])
    for (let j = 0; j <= N; j++) {
      const t = j / N, s = 1 - t, h0 = s * s * (1 + 2 * t), h1 = t * s * s, h2 = t * t * (3 - 2 * t), h3 = -t * t * s
      a[j * 2] = h0 * X[0] + h1 * into[0] + h2 * X[1] + h3 * out[0]; a[j * 2 + 1] = h0 * Y[0] + h1 * into[1] + h2 * Y[1] + h3 * out[1]
    }
  }
}
/** A line that starts at one of the closest family, for wherever they are right now. The far end stays, and the rest follows softly. */
export function stretch(l: Line, from: Spot, to: Spot) {
  const dx = to.x - from.x, dy = to.y - from.y; let d = ''
  for (let j = 0; j <= N; j++) { const s = 1 - j / N, k = s * s * (3 - 2 * s); d += `${j ? 'L' : 'M'}${(l.at[j * 2] + dx * k).toFixed(1)} ${(l.at[j * 2 + 1] + dy * k).toFixed(1)}` }
  return d
}

export function build(rows: Row[], shape: ShapeName, W: number, H: number): Scene {
  const pose = poseOf(shape, H), unit = unitOf(shape, W, H), scale = shape === 'wide' ? unit : 0.7 * unit, clear = (UNDER[shape][0] + UNDER[shape][1]) * unit
  const high = rowsOf(shape, H, unit)
  const flat = rows.map((r) => project(pose, W, H, r[3], r[4]))
  const spots = rows.map((r, i) => (r[2] < 3 ? { x: flat[i].x, y: high[r[2]] } : { x: flat[i].x, y: flat[i].y }))
  // A grandparent whose other half isn't known stands right over their child on the screen, whatever the camera's angle.
  rows.forEach((r, i) => { if (r[6] & ALONE) spots[i].x = spots[r[1]].x })
  const trail = runOf(rows), lines: Line[] = []
  rows.forEach((p, i) => {
    if (p[1] < 0 || p[6] & BESIDE) return
    const c = rows[p[1]], sea = !!(p[6] & SEA), near = p[2] < 3
    let at = new Float32Array((N + 1) * 2), k = 1.3
    if (near) at = nearLine(spots[p[1]], spots[i], clear, underName(shape, unit))
    else {
      k = 0
      const A = spots[p[1]], Z = spots[i], m = (c[4] + p[4]) / 2, dx = p[3] - c[3]
      // Over the ocean a line leaves going back in time, like every other line. It comes down to a face from above, and up to
      // anybody else from below, so there's never a corner. The farther east it goes, the higher it arches.
      const land = !!(p[6] & FACE), rise = land ? 5.2 + rows.filter((q, j) => j !== i && q[6] & SEA && q[1] === p[1] && q[3] < p[3]).length * 2.6 : 2
      for (let j = 0; j <= N; j++) {
        const t = j / N, s = 1 - t, b0 = s ** 3, b1 = 3 * s * s * t, b2 = 3 * s * t * t, b3 = t ** 3
        if (p[2] === 3) { const up = (A.y - Z.y) * 0.5; at[j * 2] = (b0 + b1) * A.x + (b2 + b3) * Z.x; at[j * 2 + 1] = b0 * A.y + b1 * (A.y - up) + b2 * (Z.y + up) + b3 * Z.y; k += 1.3 / (N + 1); continue }
        const x = sea ? b0 * c[3] + b1 * (c[3] + dx * (land ? 0.09 : 0.1)) + b2 * (p[3] - dx * (land ? 0.3 : -0.02)) + b3 * p[3] : (b0 + 0.9 * b1 + 0.1 * b2) * c[3] + (0.1 * b1 + 0.9 * b2 + b3) * p[3]
        const z = sea ? b0 * c[4] + b1 * (c[4] + rise) + b2 * (p[4] + (land ? rise * 0.7 : -2.2)) + b3 * p[4] : b0 * c[4] + b1 * (c[4] + (m - c[4]) * 1.1) + b2 * (p[4] + (m - p[4]) * 1.1) + b3 * p[4]
        const v = project(pose, W, H, x, z); at[j * 2] = v.x; at[j * 2 + 1] = v.y; k += v.k / (N + 1)
      }
    }
    const wide = (0.75 + 0.27 * Math.sqrt(p[5])) * Math.min(1.35, Math.max(0.6, k)), w = (part: number) => Math.max(0.9, wide * part) * scale
    lines.push({ row: i, near, held: p[2] === 3, story: !!(p[6] & STORY), w: w(trail.includes(i) ? 0.55 : 1), full: w(1), at })
  })
  if (shape === 'wide') soften(trail, lines)
  lines.sort((a, b) => a.w - b.w)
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

const solids = (g: CanvasRenderingContext2D, s: Scene, lines: Line[], look: Look, w: 'w' | 'full') => {
  g.lineCap = 'round'; g.lineJoin = 'round'
  g.strokeStyle = look.edge; for (const l of lines) { g.lineWidth = l[w] + 2.4 * s.scale; trace(g, l.at); g.stroke() }
  g.strokeStyle = look.line; for (const l of lines) { g.lineWidth = l[w]; trace(g, l.at); g.stroke() }
}
/** Everybody farther back, drawn once. Lines that touch the closest family are separate, since they travel with the faces. */
export function draw(g: CanvasRenderingContext2D, s: Scene, look: Look) {
  const lines = s.lines.filter((l) => !l.near && !l.held)
  g.lineCap = 'round'; g.lineJoin = 'round'
  // Family stories are thin and broken. What's proven is solid, with a paper edge that lifts it off the map.
  g.strokeStyle = look.line
  for (const l of lines) if (l.story) { const w = Math.max(0.75 * s.scale, l.w * 0.7); g.lineWidth = w; g.setLineDash([Math.max(3.4 * s.scale, w * 2.6), Math.max(2.4 * s.scale, w * 1.7)]); trace(g, l.at); g.stroke() }
  g.setLineDash([])
  solids(g, s, lines.filter((l) => !l.story), look, 'w')
}
/** Under the thick line, the same line as wide as the map has it. The map has no thick line, so this is what's left when it goes. */
export const match = (g: CanvasRenderingContext2D, s: Scene, look: Look) => solids(g, s, s.lines.filter((l) => !l.near && !l.held && s.run.rows.includes(l.row)), look, 'full')

/** The line that thickens, between two points of its way, 0 to 1. Each frame only adds the piece that's new, so nothing is ever redrawn. */
export function run(g: CanvasRenderingContext2D, s: Scene, from: number, to: number, look: Look) {
  const { at, far, w } = s.run, all = far.at(-1)
  if (!all || to <= from) return
  for (const [color, more, cap] of [[look.edge, 3 * s.scale, 'butt'], [look.line, 0, 'round']] as const) {
    g.strokeStyle = color; g.lineCap = cap
    const a = from * all, b = to * all
    for (let i = 1; i < far.length; i++) {
      if (far[i] <= a || far[i - 1] >= b) continue
      const on = (d: number) => { const u = Math.min(1, Math.max(0, (d - far[i - 1]) / (far[i] - far[i - 1] || 1))); return [at[i * 2 - 2] + (at[i * 2] - at[i * 2 - 2]) * u, at[i * 2 - 1] + (at[i * 2 + 1] - at[i * 2 - 1]) * u] as const }
      const p = on(a), q = on(b)
      g.lineWidth = w[i] + more; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke()
    }
  }
}
