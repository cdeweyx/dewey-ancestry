import { clamp, type Line } from './film.ts'

export type To = (x: number, z: number) => [number, number] | null
/** Points along a way, rounded at its corners, so a crossing bends like one and doesn't turn. */
export function along(way: [number, number][], n = 56): [number, number][] {
  const p = [way[0], ...way, way[way.length - 1]], out: [number, number][] = []
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * (way.length - 1), k = Math.min(way.length - 2, Math.floor(u)), t = u - k, [a, b, c, d] = [p[k], p[k + 1], p[k + 2], p[k + 3]]
    out.push([0, 1].map((j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)) as [number, number])
  }
  return out
}
const ways = new WeakMap<Line, [number, number][]>()
export const wayOf = (l: Line) => { let w = ways.get(l); if (!w) ways.set(l, w = along(l.way)); return w }

/** Draws every crossing as far as it's come. `of` says how far, 0 to 1, and how bright. */
export function drawLines(c: HTMLCanvasElement, W: number, H: number, small: boolean, all: { points: ([number, number] | null)[]; far: number; bright: number; ends?: [string, string]; off?: string }[], color: string, face: string) {
  const k = Math.min(2, devicePixelRatio || 1), w = Math.round(W * k), h = Math.round(H * k), g = c.getContext('2d')!
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
  g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = 'round'; g.lineJoin = 'round'
  const said: { t: string; p: [number, number]; on: number }[] = []
  for (const { points, far, bright, ends, off } of all) {
    if (far <= 0 || bright <= 0) continue
    const end = far * (points.length - 1), n = Math.floor(end), path = points.slice(0, n + 1), a = points[n], b = points[Math.min(points.length - 1, n + 1)]
    const tip = (a && b ? [a[0] + (b[0] - a[0]) * (end - n), a[1] + (b[1] - a[1]) * (end - n)]  : a) as [number, number] | null; path.push(tip)
    const run = () => { g.beginPath(); let on = false; for (const p of path) { if (!p) { on = false; continue } if (on) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); on = true } g.stroke() }
    const size = small ? .8 : 1
    g.globalAlpha = .3 + .7 * bright; g.strokeStyle = `rgb(255 250 240 / ${.16 + .5 * bright})`; g.lineWidth = (2.4 + 4 * bright) * size; run(); g.strokeStyle = color; g.lineWidth = (1.3 + 2.2 * bright) * size; run()
    const from = path[0], dot = (p: [number, number] | null, r: number) => { if (!p) return; g.beginPath(); g.arc(p[0], p[1], r + 2, 0, 7); g.fillStyle = 'rgb(255 250 240)'; g.fill(); g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.fillStyle = color; g.fill() }
    g.globalAlpha = bright; dot(from, 3.4 * size); dot(tip, 5 * size)
    const on = clamp((bright - .4) / .6); if (ends && on > 0) { if (from) said.push({ t: ends[0], p: from, on }); if (tip && ends[1]) said.push({ t: ends[1], p: tip, on: on * clamp((far - .86) / .14) }) }
    // One that starts beyond the edge says where from, at the place it comes in
    const enters = off && on > 0 && path.find((p, i) => p && i < path.length * .6 && p[0] < W - 18 && p[1] > 84 && p[1] < H * (small ? .6 : .84)); if (enters && !(from && from[0] < W && from[1] < H)) said.push({ t: off!, p: [enters[0], enters[1] - 20], on })
  }
  // The place at each end, said once, on whichever side of its dot there's room
  g.font = `600 ${small ? 13 : 15}px ${face}`; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = 'rgb(8 20 32 / .62)'; g.fillStyle = 'rgb(255 255 255)'; const put: [number, number, number, string][] = []
  for (const { t, p, on } of said) {
    const long = g.measureText(t).width, left = p[0] + 14 + long > W - 12, x = left ? p[0] - 14 - long : p[0] + 14, y = p[1] - (small ? 13 : 0); if (!t || on <= 0 || p[0] < 0 || p[0] > W || y < 70 || y > H || put.some(([a, b, l, was]) => Math.abs(b - y) < (was === t ? 90 : 18) && x < a + l + (was === t ? 60 : 0) && a < x + long)) continue
    put.push([x, y, long, t]); g.globalAlpha = on; g.strokeText(t, x, y); g.fillText(t, x, y)
  }
  g.globalAlpha = 1
}
