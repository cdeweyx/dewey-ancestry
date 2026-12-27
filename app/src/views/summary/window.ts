import { clamp, ease, mix } from './film.ts'

// One night, one window. The only thing drawn is the dark, a hole in it, and a bar of metal: nobody's face and nobody's house.
// What's outside is a picture of the map's own hills, turned to night here.
interface Now { open: number; night: number; near: number; gun: number; aim: number; glow: number }
const AT: Record<string, Now> = {
  day: { open: 1, night: 0, near: 0, gun: 0, aim: 0, glow: 0 }, dusk: { open: 1, night: .86, near: .5, gun: 0, aim: 0, glow: 0 },
  inside: { open: 0, night: 1, near: 0, gun: 0, aim: 0, glow: .9 }, pass: { open: 0, night: 1, near: 0, gun: 0, aim: 0, glow: 1 },
  gleam: { open: 0, night: 1, near: .12, gun: 1, aim: 0, glow: .8 }, order: { open: 0, night: 1, near: .2, gun: .8, aim: 0, glow: .7 },
  nobody: { open: 0, night: 1, near: .26, gun: .42, aim: 0, glow: .34 }, ram: { open: 0, night: 1, near: .3, gun: 1, aim: 0, glow: .85 },
  push: { open: 0, night: 1, near: .42, gun: 1, aim: 1, glow: 1 }, run: { open: 1, night: .16, near: .5, gun: 0, aim: 1, glow: .4 },
  morning: { open: 1, night: 0, near: .7, gun: 0, aim: 1, glow: 0 },
}
export const CUES = Object.keys(AT)
type V3 = [number, number, number]
const lerp = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
/** The same hills with the sun gone: gray first, then blue, and darker the nearer they are. It's made a few rows at a time, since all of it at once would hold a phone up. */
function* nightOf(img: HTMLImageElement): Generator<void, HTMLCanvasElement> {
  const c = document.createElement('canvas'); c.width = Math.min(innerWidth < 600 ? 900 : 1400, img.naturalWidth); c.height = Math.round(c.width * img.naturalHeight / img.naturalWidth)
  const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(img, 0, 0, c.width, c.height); yield
  const all = g.getImageData(0, 0, c.width, c.height), d = all.data, sky = .66 * 255, land = .56 * 255, row = c.width * 4
  // Whatever is as bright as the evening sky is sky, and it's lightest low down. The rest is land, and only its shape is left.
  for (let i = 0; i < d.length; i += 4) {
    if (i % (row * 16) === 0) yield
    const l = d[i] * .34 + d[i + 1] * .5 + d[i + 2] * .16, v = l / 255, s = clamp((l - land) / (sky - land)), y = clamp(Math.floor(i / row) / (c.height * .44))
    const k = mix(.04 + .5 * v * v, .14 + .66 * y * y, s); d[i] = 9 + 96 * k; d[i + 1] = 15 + 134 * k; d[i + 2] = 32 + 168 * k
  }
  yield; g.putImageData(all, 0, 0); return c
}
/** Makes it in turns too short to miss a frame. `now` makes what's left of it at once. */
function nightly(img: HTMLImageElement) {
  const steps = nightOf(img); let made: HTMLCanvasElement | null = null
  const on = (until: number) => { while (!made && performance.now() < until) { const x = steps.next(); if (x.done) made = x.value } }
  const turn = () => { on(performance.now() + 4); if (!made) setTimeout(turn, 12) }
  return { turn, now: () => { on(Infinity); return made! } }
}

export function windowScene(canvas: HTMLCanvasElement, img: HTMLImageElement, cues: string[]) {
  const g = canvas.getContext('2d')!; let night: ReturnType<typeof nightly> | null = null
  /** `s` counts lines: 3.5 is halfway through the fourth. */
  return function draw(s: number, W: number, H: number, small: boolean) {
    if (!img.naturalWidth) return false
    if (!night) { night = nightly(img); setTimeout(night.turn, 80) } // ready before the sun goes
    const k = Math.min(2, devicePixelRatio || 1) * (small ? .8 : 1), w = Math.round(W * k), h = Math.round(H * k)
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    g.setTransform(k, 0, 0, k, 0, 0)
    const i = clamp(Math.floor(s), 0, cues.length - 1), f = clamp(s - i), cue = cues[i], a = AT[cues[Math.max(0, i - 1)]], b = AT[cue], slow = cue === 'inside' || cue === 'run' ? .56 : .46, t = ease(f, 0, slow)
    const v = (n: keyof Now) => mix(a[n], b[n], t), open = v('open'), dark = v('night'), near = v('near') + .1 * f, aim = cue === 'push' ? ease(f, .04, .52) : a.aim && !b.gun ? 1 : v('aim')
    // The window, from a hole in the dark to the whole screen. It opens by the same part each moment, so it doesn't burst at the end.
    const cx0 = small ? W * .5 : W * .67, cy0 = small ? H * .3 : H * .4, w0 = small ? W * .5 : Math.min(W * .29, H * .5), h0 = w0 * .74, grow = Math.pow(open, 1.7)
    const ww = w0 * Math.pow(W * 1.06 / w0, grow), hh = h0 * Math.pow(H * 1.06 / h0, grow), cx = mix(cx0, W / 2, grow), cy = mix(cy0, H / 2, grow), x = cx - ww / 2, y = cy - hh / 2, inn = 1 - open
    // Somebody going by: the light dips, and that's all there is to see.
    let gone = 0; const by: number[] = []
    if (cue === 'pass') by.push(mix(1.5, -.5, ease(f, .1, .42)), mix(-.6, 1.6, ease(f, .46, .98)))
    if (cue === 'run') for (const n of [0, .09, .15, .26]) by.push(mix(-.7, 1.9, ease(f, n, n + .24)))
    for (const p of by) gone = Math.max(gone, 1 - clamp(Math.abs(p - .5) / .62))
    // Outside
    g.save(); g.beginPath(); g.rect(Math.max(0, x), Math.max(0, y), Math.min(W, ww), Math.min(H, hh)); g.clip()
    const iw = img.naturalWidth, ih = img.naturalHeight, full = Math.max(W / iw, H / ih) * (1.02 + .16 * near), scale = mix(Math.max(full * .56, hh / ih * 1.5, ww / iw * 1.25), full, grow), dw = iw * scale, dh = ih * scale, dx = cx - dw * .5, dy = mix(cy - dh * .47, clamp(H * .46 - dh * .43, H - dh, 0), grow)
    if (dark < 1) g.drawImage(img, dx, dy, dw, dh)
    if (dark > 0) { g.globalAlpha = dark; g.drawImage(night.now(), dx, dy, dw, dh); g.globalAlpha = 1 }
    for (const p of by) { const px = x + ww * p, r = Math.max(w0 * .34, ww * (open > .2 ? .1 : .34)), q = g.createLinearGradient(px - r, 0, px + r, 0); q.addColorStop(0, 'rgb(3 5 10 / 0)'); q.addColorStop(.36, `rgb(3 5 10 / ${.9 * (1 - open)})`); q.addColorStop(.64, `rgb(3 5 10 / ${.9 * (1 - open)})`); q.addColorStop(1, 'rgb(3 5 10 / 0)'); g.fillStyle = q; g.fillRect(px - r, y, r * 2, hh) }
    g.restore()
    if (inn > .001) {
      // The dark
      g.beginPath(); g.rect(0, 0, W, H); g.rect(x, y, ww, hh); g.fillStyle = '#06080d'; g.fill('evenodd')
      const light = v('glow') * (1 - .72 * gone) * inn
      // The thickness of the wall, lit from outside
      const e = w0 * .085 * inn, o = 1.35, side = (p: number[][], c: string) => { g.beginPath(); p.forEach(([a, b], n) => (n ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.fillStyle = c; g.fill() }
      const X = x + ww, Y = y + hh, blue = (n: number) => `rgb(${70 + 40 * n} ${94 + 48 * n} ${134 + 50 * n} / ${n * light})`
      side([[x, Y], [X, Y], [X + e, Y + e * o], [x - e, Y + e * o]], blue(.62)); side([[x, y], [x, Y], [x - e, Y + e * o], [x - e, y - e]], blue(.3)); side([[X, y], [X, Y], [X + e, Y + e * o], [X + e, y - e]], blue(.38)); side([[x, y], [X, y], [X + e, y - e], [x - e, y - e]], blue(.1))
      // What the light finds of the wall around it: logs, and only where it reaches
      g.save(); g.beginPath(); g.rect(0, 0, W, H); g.rect(x - e, y - e, ww + e * 2, hh + e * (1 + o)); g.clip('evenodd')
      const R = w0 * 2.1, spill = g.createRadialGradient(cx, cy + h0 * .2, w0 * .3, cx, cy + h0 * .2, R); spill.addColorStop(0, `rgb(104 134 178 / ${.17 * light})`); spill.addColorStop(.45, `rgb(80 106 150 / ${.06 * light})`); spill.addColorStop(1, 'rgb(60 80 120 / 0)'); g.fillStyle = spill; g.fillRect(0, 0, W, H)
      const row = h0 * .3; for (let n = -6; n < 9; n++) { const ry = cy + n * row + Math.sin(n * 7.3) * row * .06, q = g.createLinearGradient(0, ry, 0, ry + row); q.addColorStop(0, 'rgb(4 6 10 / .85)'); q.addColorStop(.14, 'rgb(4 6 10 / 0)'); q.addColorStop(.7, 'rgb(4 6 10 / .1)'); q.addColorStop(1, 'rgb(4 6 10 / .7)'); g.fillStyle = q; g.fillRect(cx - R, ry, R * 2, row) }
      g.restore()
      const gun = v('gun'); if (gun > .01) bar(gun, aim, light)
    } else if (a.gun && t < 1) bar((1 - t) * .9, 1, 1)
    return true

    /** The barrel: upright in the dark first, then out through the hole. A length in space, so it turns the way a real one would. */
    function bar(on: number, aim: number, light: number) {
      const F = H * 1.1, far = small ? w0 / 2 + 30 : w0 / 2 + Math.min(74, W * .055), top = small ? h0 * .62 : h0 * .72, up: V3 = [-far * 1.35 / F, -top * 1.35 / F, 1.35], turn = ease(aim, 0, .62), out = ease(aim, .5, 1)
      const m0: V3 = lerp(up, [-.05, -.02, 1.62], turn), m = lerp(m0, [0, .015, 2.5], out), e0: V3 = lerp([up[0] + .05, up[1] + 1.5, 1.33], [-.3, .52, .55], turn), e = lerp(e0, [-.2, .46, 1.02], out)
      const px = (p: V3): [number, number] => [cx + F * p[0] / p[2], cy + F * p[1] / p[2]], at = (q: number) => lerp(m, e, q), A = px(m), dir = (p: [number, number], q: [number, number]) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l] }
      // The light falls from the window, so whichever side of the bar faces it is the bright one.
      const strip = (from: number, to: number, r0: number, r1: number, off: number, paint: string | CanvasGradient) => { const N = 14, L: number[][] = [], Rr: number[][] = []; for (let n = 0; n <= N; n++) { const q = mix(from, to, n / N), P = px(at(q)), [nx, ny] = dir(A, px(e)), z = at(q)[2], r = mix(r0, r1, n / N) * F / z, c = off * F / z; L.push([P[0] + nx * (c - r), P[1] + ny * (c - r)]); Rr.push([P[0] + nx * (c + r), P[1] + ny * (c + r)]) } side_([...L, ...Rr.reverse()], paint) }
      const side_ = (p: number[][], c: string | CanvasGradient) => { g.beginPath(); p.forEach(([a, b], n) => (n ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.fillStyle = c; g.fill() }
      const E = px(e), along = (stops: [number, string][]) => { const q = g.createLinearGradient(A[0], A[1], E[0], E[1]); for (const [n, c] of stops) q.addColorStop(clamp(n), c); return q }
      const thick = small ? 1.3 : 1.5, fade = small ? .56 : .74, sweep = cue === 'gleam' ? mix(1.1, .12, ease(f, .06, .6)) : cue === 'ram' ? .2 + .1 * Math.sin(f * 9) : cue === 'push' ? mix(.2, .5, f) : .16
      g.save(); g.globalAlpha = on
      // Wood behind the metal, nearly lost, and the metal itself in thin strips, so it turns from the light to the dark the way something round does.
      const tail = (r: number, g_: number, b: number, n = 1): [number, string][] => [[0, `rgb(${r} ${g_} ${b} / ${n})`], [fade * .62, `rgb(${r * .8} ${g_ * .8} ${b * .8} / ${n})`], [fade, `rgb(${r * .3} ${g_ * .3} ${b * .3} / 0)`]]
      strip(.07, 1, .0165 * thick, .031 * thick, -.003, along(tail(34, 23, 16))); strip(.07, 1, .0012, .002, .0142 * thick, along(tail(128, 100, 80, .16 + .4 * light))); strip(.07, 1, .004, .007, .0085 * thick, along(tail(74, 52, 38, .5 * light)))
      const R0 = .0098 * thick, R1 = .0148 * thick, N = 11
      for (let n = 0; n < N; n++) { const c = (n + .5) / N * 2 - 1, v = Math.max(0, Math.cos((c - .74) * 1.5)) ** 2.6, spec = Math.exp(-((c - .62) ** 2) / .014), L = (.06 + .32 * light) * v - .07; strip(0, .84, R0 / N * 1.25, R1 / N * 1.25, c * R0 * (1 - 1 / N), along([...tail(26 + 120 * L, 32 + 146 * L, 42 + 176 * L).slice(0, 1), [clamp(sweep - .15), `rgb(${22 + 112 * L} ${28 + 136 * L} ${38 + 164 * L})`], [clamp(sweep), `rgb(${30 + 120 * L + 170 * spec} ${38 + 146 * L + 160 * spec} ${52 + 170 * L + 140 * spec})`], [clamp(sweep + .15), `rgb(${20 + 100 * L} ${26 + 122 * L} ${36 + 150 * L})`], [Math.max(fade * .62, clamp(sweep + .16)), `rgb(${14 + 60 * L} ${19 + 74 * L} ${28 + 96 * L} / .9)`], [Math.max(fade, clamp(sweep + .17)), 'rgb(8 11 17 / 0)']])) }
      // Two bands hold the metal to the wood
      for (const q of [.13, .4]) { const lit = light * (1 - q); strip(q, q + .016, .0185 * thick, .019 * thick, -.002, `rgb(${17 + 14 * lit} ${20 + 18 * lit} ${27 + 24 * lit})`); strip(q, q + .016, .0026, .0026, .0105 * thick, `rgb(${60 + 90 * lit} ${74 + 104 * lit} ${96 + 124 * lit} / ${.2 + .6 * lit})`) }
      // The mouth of it
      const r = R0 * F / m[2], flat = r * mix(.34, .94, Math.max(turn * .8, out)), tilt = Math.atan2(A[1] - E[1], A[0] - E[0]) + Math.PI / 2
      g.beginPath(); g.ellipse(A[0], A[1], r * 1.06, flat * 1.06, tilt, 0, 7); g.fillStyle = `rgb(${36 + 44 * light} ${46 + 54 * light} ${62 + 66 * light})`; g.fill(); g.beginPath(); g.ellipse(A[0], A[1], r * .78, flat * .78, tilt, 0, 7); g.fillStyle = '#04060a'; g.fill()
      // The rod: down, up, and down again
      if (cue === 'ram') {
        const inn = f < .34 ? ease(f, .04, .34) : f < .56 ? 1 - .72 * ease(f, .34, .56) : .28 + .72 * ease(f, .56, .8), len = 1.0, d: V3 = [(m[0] - e[0]) / 1.5, (m[1] - e[1]) / 1.5, (m[2] - e[2]) / 1.5], tip = (1 - inn) * len + .07, T: V3 = [m[0] + d[0] * tip, m[1] + d[1] * tip, m[2] + d[2] * tip], P = px(T), Q = px(m), r = .0052 * F / 1.35
        const q = g.createLinearGradient(P[0] - r, 0, P[0] + r, 0); q.addColorStop(0, 'rgb(20 24 32)'); q.addColorStop(.62, `rgb(${150 + 60 * light} ${174 + 50 * light} 214)`); q.addColorStop(1, 'rgb(30 36 48)'); g.fillStyle = q; g.beginPath(); g.moveTo(P[0] - r, P[1]); g.lineTo(P[0] + r, P[1]); g.lineTo(Q[0] + r, Q[1]); g.lineTo(Q[0] - r, Q[1]); g.fill()
        g.beginPath(); g.ellipse(P[0], P[1], r * 1.7, r * .9, 0, 0, 7); g.fillStyle = 'rgb(196 214 240)'; g.fill()
      }
      g.restore()
    }
  }
}
