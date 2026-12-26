import { clamp, ease, mix } from './film.ts'

// The open sea, drawn: a sky, a light low in it, and swells that run as the page is scrolled. By night a ship goes over it, too far off to be any one ship.
type RGB = [number, number, number]
interface Sky { top: RGB; low: RGB; light: RGB; far: RGB; near: RGB; ship: number; stars: number; high: number }
const SKIES: Record<string, Sky> = {
  night: { top: [5, 9, 20], low: [38, 58, 88], light: [206, 222, 246], far: [34, 53, 80], near: [4, 8, 17], ship: 1, stars: 1, high: .3 },
  evening: { top: [26, 38, 62], low: [226, 158, 104], light: [255, 214, 158], far: [116, 100, 100], near: [9, 17, 31], ship: 0, stars: .15, high: .05 },
}
export const SEAS = Object.keys(SKIES)
const css = (c: RGB, a = 1) => `rgb(${c.map(Math.round).join(' ')} / ${a})`, between = (a: RGB, b: RGB, t: number): RGB => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
/** The same scatter every time: `n` gives a number from 0 to 1. */
const chance = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x) }

export function seaScene(canvas: HTMLCanvasElement, cues: string[]) {
  const g = canvas.getContext('2d')!
  /** `s` counts lines: 1.5 is halfway through the second. */
  return function draw(s: number, W: number, H: number, small: boolean) {
    const k = Math.min(2, devicePixelRatio || 1) * (small ? .7 : .85), w = Math.round(W * k), h = Math.round(H * k)
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    g.setTransform(k, 0, 0, k, 0, 0)
    const c = SKIES[cues[clamp(Math.floor(s), 0, cues.length - 1)]] ?? SKIES.night, sea = H * (small ? .4 : .47), lx = W * (small ? .7 : .72), ly = sea - H * c.high, rise = ease(s / cues.length)
    // The sky, and the light in it
    const sky = g.createLinearGradient(0, 0, 0, sea); sky.addColorStop(0, css(c.top)); sky.addColorStop(.55, css(between(c.top, c.low, .34))); sky.addColorStop(1, css(c.low)); g.fillStyle = sky; g.fillRect(0, 0, W, sea + 2)
    if (c.stars) for (let n = 0; n < 90; n++) { const y = chance(n + 200) * sea * .8, r = .4 + chance(n + 400) * .9; g.fillStyle = `rgb(226 236 255 / ${c.stars * (.2 + .7 * chance(n + 600)) * (1 - y / sea)})`; g.fillRect(chance(n) * W, y, r, r) }
    const glow = g.createRadialGradient(lx, ly, 0, lx, ly, H * .62); glow.addColorStop(0, css(c.light, .5)); glow.addColorStop(.08, css(c.light, .26)); glow.addColorStop(.4, css(c.light, .08)); glow.addColorStop(1, css(c.light, 0)); g.fillStyle = glow; g.fillRect(0, 0, W, sea + 2)
    if (c.high > .1) { g.beginPath(); g.arc(lx, ly, small ? 9 : 14, 0, 7); g.fillStyle = css(c.light, .92); g.fill() }
    // The ship, small against the light, going west
    if (c.ship) { const at = mix(.86, .5, rise), size = small ? 30 : 52, x = W * at, tilt = .035 * Math.sin(s * 9), up = sea + 1.5 + Math.sin(s * 9 + 1) * 1.2; g.save(); g.translate(x, up); g.rotate(tilt); ship(size, css(between(c.near, c.low, .16))); g.restore() }
    // The swells: far ones low, pale and slow, near ones high, dark and quick. Each covers the foot of the one behind it.
    const N = small ? 12 : 15
    for (let n = 0; n < N; n++) {
      const q = n / (N - 1), near = q * q, y0 = sea + (H - sea) * mix(0, .93, Math.pow(q, 1.7)), high = mix(.8, H * .034, near), long = mix(W * .05, W * .5, near) + 24, go = s * mix(.7, 3.4, near) * (n % 2 ? 1 : 1.25) + n * 2.4
      const y = (x: number) => y0 + high * (Math.sin(x / long * 2.6 + go) * .6 + Math.sin(x / long * 5.9 - go * .7 + n) * .28 + Math.sin(x / long * 13 + go * 1.6) * .12), step = Math.max(5, W / 110)
      const body = between(c.far, c.near, Math.pow(q, .62)), fill = g.createLinearGradient(0, y0 - high, 0, y0 + (H - sea) * .2); fill.addColorStop(0, css(between(body, c.low, .2 * (1 - q)))); fill.addColorStop(.4, css(body)); fill.addColorStop(1, css(between(body, c.near, .6)))
      g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + step; x += step) g.lineTo(x, y(x)); g.lineTo(W + step, H); g.closePath(); g.fillStyle = fill; g.fill()
      // The light on it: short strokes under the light, on the side of each swell that faces it
      const wide = mix(W * .045, W * .2, q)
      // and a thin lighter edge along the top of it, so it reads as a swell and not a stripe
      const edge = g.createLinearGradient(0, 0, W, 0), glint = .05 + .16 * Math.sin(Math.PI * Math.min(1, q * 1.15)); edge.addColorStop(0, css(c.light, 0)); edge.addColorStop(clamp(lx / W - .3), css(c.light, glint * .25)); edge.addColorStop(lx / W, css(c.light, glint)); edge.addColorStop(1, css(c.light, glint * .2))
      g.beginPath(); for (let x = 0; x <= W + step; x += step) g.lineTo(x, y(x)); g.strokeStyle = edge; g.lineWidth = mix(.8, 1.6, near); g.stroke()
      for (let m = 0; m < 34; m++) {
        const o = chance(n * 31 + m) + chance(n * 57 + m) - 1, x = lx + o * wide * 1.7, l = mix(3, 30, near) * (.35 + chance(m * 7 + n)), d = mix(1, H * .05, near) * chance(m * 13 + n * 3), on = Math.pow(1 - Math.abs(o), 1.4) * clamp(.42 + .75 * Math.sin(x / long * 4.6 + go * 1.4 + m * 1.7)) * mix(.8, .34, q); if (on < .03) continue
        g.fillStyle = css(c.light, on); g.beginPath(); g.ellipse(x, y(x) + d + 1.5, l, mix(.6, 1.9, near), Math.atan2(y(x + l) - y(x - l), 2 * l), 0, 7); g.fill()
      }
    }
    // The glow of it lying on the water
    g.save(); g.globalCompositeOperation = 'screen'; g.translate(lx, sea); g.scale(.3, 1); const lie = g.createRadialGradient(0, 0, 0, 0, 0, (H - sea) * 1.05); lie.addColorStop(0, css(c.light, .3)); lie.addColorStop(.35, css(c.light, .12)); lie.addColorStop(1, css(c.light, 0)); g.fillStyle = lie; g.fillRect(-W * 4, 0, W * 8, H - sea); g.restore()
    return true

    /** A hull, three masts and the sails on them, all one dark shape. */
    function ship(z: number, paint: string) {
      g.fillStyle = paint; g.strokeStyle = paint; g.lineWidth = Math.max(.7, z * .016)
      g.beginPath(); g.moveTo(-z * .56, -z * .1); g.quadraticCurveTo(-z * .5, z * .03, -z * .4, z * .05); g.lineTo(z * .44, z * .05); g.quadraticCurveTo(z * .52, -z * .02, z * .53, -z * .16); g.lineTo(z * .36, -z * .1); g.quadraticCurveTo(0, -z * .06, -z * .56, -z * .1); g.fill()
      g.beginPath(); g.moveTo(-z * .52, -z * .1); g.lineTo(-z * .82, -z * .25); for (const [x, t] of [[-.27, .82], [.04, .95], [.32, .7]]) { g.moveTo(x * z, 0); g.lineTo(x * z, -t * z) } g.stroke()
      for (const [x, t, b] of [[-.27, .82, .15], [.04, .95, .17], [.32, .7, .12]]) for (const [p, q, a] of [[.2, .46, 1], [.49, .7, .82], [.73, .9, .6]]) { g.beginPath(); g.moveTo((x - b * a) * z, -q * t * z); g.lineTo((x + b * a) * z, -q * t * z); g.quadraticCurveTo((x + b * a * .8 - .05) * z, -(p + q) / 2 * t * z, (x + b * a * 1.08) * z, -p * t * z); g.quadraticCurveTo((x - .05) * z, -(p + .04) * t * z, (x - b * a * 1.08) * z, -p * t * z); g.quadraticCurveTo((x - b * a - .05) * z, -(p + q) / 2 * t * z, (x - b * a) * z, -q * t * z); g.fill() }
      g.beginPath(); g.moveTo(-z * .8, -z * .24); g.lineTo(-z * .29, -z * .62); g.quadraticCurveTo(-z * .42, -z * .34, -z * .4, -z * .17); g.fill()
    }
  }
}
