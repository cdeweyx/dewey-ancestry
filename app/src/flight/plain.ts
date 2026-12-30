// A plain view from above, drawn without maps or WebGL. It runs the made-up family in tests, and it's what people see
// if the real flight can't start on their device. Same functions as the real one.
import { watchTextScale } from '../ui/text-scale.ts'
import type { Person } from '../data/types.ts'
import type { CreateFlight, Flight, FlightEvents, Inset } from './types.ts'

const NOW = 2026
const PER = 0.12 // a year, in ground units
const zOf = (year: number) => (NOW - year) * PER
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const LANDS = [
  { name: 'America', from: -170, to: -30, x0: -11, x1: -1.5 },
  { name: 'Britain', from: -30, to: 3.5, x0: 0.6, x1: 4.4 },
  { name: 'Europe', from: 3.5, to: 180, x0: 6.4, x1: 11 },
]

interface Dot { p: Person; x: number; z: number; r: number; year: number; land: number; sx: number; sy: number; sr: number; child: Dot | null }

export const createPlainFlight: CreateFlight = async ({ canvas, labels, family, photo, words, reduced, onProgress }) => {
  const g = canvas.getContext('2d')
  if (!g) throw new Error('No drawing surface')
  const dots = new Map<string, Dot>()
  const childOf = new Map<string, string>()
  for (const p of [...family.people].sort((a, b) => (a.back ?? 0) - (b.back ?? 0))) for (const q of p.parents) if (q.id && !childOf.has(q.id)) childOf.set(q.id, p.id)
  let n = 0
  for (const p of [...family.people].sort((a, b) => (a.back ?? 0) - (b.back ?? 0))) {
    const child = dots.get(childOf.get(p.id) ?? '') ?? null
    const year = p.born?.year ?? (p.died ? p.died.year - 50 : child ? child.year - 30 : 1990)
    const at = p.places.find((s) => s.kind === 'home' && s.lon !== null) ?? p.places.find((s) => s.lon !== null)
    const land = at ? Math.max(0, LANDS.findIndex((l) => at.lon! >= l.from && at.lon! < l.to)) : child?.land ?? 0
    const L = LANDS[land]
    const spread = ((n++ * 0.618) % 1)
    const x = p.back === 0 ? -4 : p.back === 1 ? (child?.p.parents.findIndex((q) => q.id === p.id) ? -2 : -6) : L.x0 + 0.5 + spread * (L.x1 - L.x0 - 1)
    dots.set(p.id, { p, x, z: p.back === 0 ? 1 : p.back === 1 ? 4 : zOf(year), r: p.back! < 4 ? 0.75 : p.back! < 6 ? 0.5 : 0.32, year, land, sx: 0, sy: 0, sr: 0, child })
  }
  const list = [...dots.values()]
  const far = Math.max(...list.map((d) => d.z)) + 4
  const faces = new Map<string, HTMLImageElement>()
  for (const d of list) { const ph = photo(d.p.id), src = typeof ph === 'string' ? ph : ph?.src; if (src) { const i = new Image(); i.src = src; i.onload = () => (dirty = true); faces.set(d.p.id, i) } }

  const HOME = { x: 0, z: 9, d: 24 }
  const cam = { ...HOME }
  let to: { x: number; z: number; d: number } | null = null
  let done: (() => void) | null = null
  let W = 1, H = 1, active = true, dirty = true, still = reduced, picked: string | null = null, over: string | null = null, raf = 0
  let inset: Inset = { top: 0, right: 0, bottom: 0, left: 0 }
  const fns: { [K in keyof FlightEvents]?: ((e: FlightEvents[K]) => void)[] } = {}
  const emit = <K extends keyof FlightEvents>(k: K, e: FlightEvents[K]) => fns[k]?.forEach((f) => f(e))
  const names = new Map<string, HTMLElement>()
  let textScale = 1
  const stopWatching = watchTextScale((scale) => { textScale = scale; dirty = true })
  document.fonts.ready.then(() => { dirty = true })

  const size = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2)
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr)
    g.setTransform(dpr, 0, 0, dpr, 0, 0); dirty = true
  }
  // The eye sits behind and above the point it looks at.
  const TILT = 0.86
  const project = (x: number, z: number) => {
    const w = W - inset.left - inset.right, h = H - inset.top - inset.bottom
    const f = Math.min(w * (w < 700 ? 1.5 : 0.92), h * 1.5)
    const dz = z - cam.z
    const depth = cam.d + dz * Math.cos(TILT)
    const s = depth > 0.5 ? f / depth : 0
    return { x: inset.left + w / 2 + (x - cam.x) * s, y: inset.top + h * 0.56 - dz * Math.sin(TILT) * s, s }
  }
  const unproject = (sx: number, sy: number) => {
    const w = W - inset.left - inset.right, h = H - inset.top - inset.bottom
    const f = Math.min(w * (w < 700 ? 1.5 : 0.92), h * 1.5)
    const v = (inset.top + h * 0.56 - sy) / f
    const dz = (v * cam.d) / Math.max(0.05, Math.sin(TILT) - v * Math.cos(TILT))
    return { x: cam.x + ((sx - inset.left - w / 2) * (cam.d + dz * Math.cos(TILT))) / f, z: cam.z + dz }
  }
  const quad = (x0: number, x1: number, z0: number, z1: number) => {
    const a = project(x0, z0), b = project(x1, z0), c = project(x1, z1), d = project(x0, z1)
    if (!a.s || !c.s) return false
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y); g.closePath(); return true
  }

  const draw = () => {
    g.fillStyle = '#2c6170'; g.fillRect(0, 0, W, H)
    const near = cam.z - cam.d * 0.75
    for (let c = 2100; c > 1300; c -= 100) {
      const z0 = Math.max(zOf(c), near), z1 = zOf(c - 100)
      if (z1 <= near) continue
      const age = clamp((2000 - c) / 600, 0, 1)
      LANDS.forEach((l) => { if (quad(l.x0, l.x1, z0, z1)) { g.fillStyle = `rgb(${mix(124, 214, age)},${mix(146, 189, age)},${mix(104, 139, age)})`; g.fill(); g.strokeStyle = '#f4ead2'; g.lineWidth = 1.5; g.stroke() } })
      const y = project(-12.4, zOf(c - 100) - 1)
      if (y.s && c - 100 < 2000 && zOf(c - 100) - 1 > near) { g.fillStyle = `rgb(255 255 255 / ${.85 * clamp((y.y - 72) / 48, 0, 1)})`; g.font = `400 ${clamp(y.s * 1.1, 13, 60)}px Goudy, serif`; g.textAlign = 'right'; g.fillText(String(c - 100), Math.max(y.x, clamp(y.s * 2.6, 46, 150)), y.y) }
    }
    const lit = new Set<string>()
    for (let d = dots.get(picked ?? over ?? '') ?? null; d; d = d.child) lit.add(d.p.id)
    for (const d of list) { const q = project(d.x, d.z); d.sx = q.x; d.sy = q.y; d.sr = d.z > near ? d.r * q.s : 0 }
    for (const pass of [0, 1]) for (const d of list) {
      if (!d.child || !d.sr || !d.child.sr) continue
      const on = lit.has(d.p.id)
      if (on !== !!pass) continue
      g.strokeStyle = on ? '#ff6a50' : d.p.proof?.level === 'solid' || d.p.living ? '#b3352a99' : '#b3352a33'
      g.lineWidth = on ? 4 : clamp(d.sr * 0.08, 0.6, 2.5)
      g.beginPath(); g.moveTo(d.sx, d.sy); g.bezierCurveTo(d.sx, mix(d.sy, d.child.sy, 0.5), d.child.sx, mix(d.sy, d.child.sy, 0.5), d.child.sx, d.child.sy); g.stroke()
    }
    const boxes: number[][] = []
    const used = new Set<string>()
    for (const d of [...list].sort((a, b) => b.z - a.z)) {
      if (!d.sr || d.sx < -80 || d.sx > W + 80 || d.sy < -80 || d.sy > H + 80) continue
      const r = Math.max(d.sr, 2.5), solid = d.p.living || d.p.proof?.level === 'solid'
      g.beginPath(); g.arc(d.sx, d.sy, r, 0, 7); g.fillStyle = solid ? '#fbf5e9' : '#fbf5e966'; g.fill()
      const im = faces.get(d.p.id)
      if (im?.complete && im.naturalWidth && r > 6) { g.save(); g.clip(); const k = (r * 2) / Math.min(im.naturalWidth, im.naturalHeight); g.drawImage(im, d.sx - (im.naturalWidth * k) / 2, d.sy - (im.naturalHeight * k) / 2, im.naturalWidth * k, im.naturalHeight * k); g.restore() }
      g.lineWidth = lit.has(d.p.id) ? 4 : Math.max(1, r * 0.08); g.strokeStyle = lit.has(d.p.id) ? '#ff6a50' : solid ? '#ffffff' : '#ffffff99'; g.stroke()
    }
    // Match .plain-name, including its padding. Keep a label over its dot even at the edge.
    g.font = `620 ${14.96 * textScale}px Hanken, system-ui, sans-serif`
    const h = 27 * textScale
    for (const d of [...list].sort((a, b) => Number(lit.has(b.p.id)) - Number(lit.has(a.p.id)) || b.sr - a.sr)) {
      if (d.sr < 15 && !(lit.has(d.p.id) && d.sr > 4)) continue
      const text = words?.(d.p.id)?.name ?? d.p.name.short, w = g.measureText(text).width + 22 * textScale, x = clamp(d.sx - w / 2, 4, W - w - 4), y = d.sy + d.sr + 5
      if (d.sx < 0 || d.sx > W || x + w > W - 4 || y < 0 || y + h > H || boxes.some((b) => x < b[0] + b[2] && x + w > b[0] && y < b[1] + b[3] && y + h > b[1])) continue
      boxes.push([x, y, w, h]); used.add(d.p.id)
      let e = names.get(d.p.id)
      if (!e) { e = document.createElement('div'); e.className = 'plain-name'; e.textContent = text; labels.append(e); names.set(d.p.id, e) }
      e.style.transform = `translate(${x + w / 2}px,${y}px) translateX(-50%)`; e.hidden = false
    }
    for (const [id, e] of names) if (!used.has(id)) e.hidden = true
  }

  let said = ''
  const tell = () => {
    const year = Math.round(clamp(NOW - cam.z / PER, 1300, NOW))
    const land = LANDS.reduce((a, b) => (Math.abs((a.x0 + a.x1) / 2 - cam.x) < Math.abs((b.x0 + b.x1) / 2 - cam.x) ? a : b)).name
    const atHome = Math.abs(cam.z - HOME.z) < 1.5 && Math.abs(cam.d - HOME.d) < 2 && Math.abs(cam.x - HOME.x) < 1.5
    const key = `${year}${land}${atHome}`
    if (key !== said) { said = key; emit('view', { year, land, map: 'A plain drawing, not a map', atHome, depth: clamp((HOME.d - cam.d) / 18, 0, 1) }) }
  }
  let vx = 0, vz = 0
  const frame = () => {
    raf = active ? requestAnimationFrame(frame) : 0
    if (to) {
      const k = still ? 1 : 0.1
      cam.x = mix(cam.x, to.x, k); cam.z = mix(cam.z, to.z, k); cam.d = mix(cam.d, to.d, k); dirty = true
      if (Math.hypot(cam.x - to.x, cam.z - to.z, cam.d - to.d) < 0.03) { Object.assign(cam, to); to = null; done?.(); done = null }
    } else if (Math.hypot(vx, vz) > 0.002) { cam.x += vx; cam.z += vz; vx *= 0.92; vz *= 0.92; dirty = true }
    cam.x = clamp(cam.x, -12, 12); cam.z = clamp(cam.z, 0, far); cam.d = clamp(cam.d, 4, 40)
    if (dirty) { dirty = false; draw(); tell() }
  }
  const go = (x: number, z: number, d: number, instant?: boolean) => { done?.(); vx = vz = 0; if (instant) { Object.assign(cam, { x, z, d }); to = null; done = null; dirty = true; return Promise.resolve() } to = { x, z, d }; return new Promise<void>((ok) => (done = ok)) }
  const stop = () => { to = null; done?.(); done = null }

  const fingers = new Map<number, [number, number]>()
  let moved = 0, gap = 0
  const hit = (x: number, y: number) => { let b: Dot | null = null, m = 1e9; for (const d of list) { if (d.sr < 3) continue; const q = Math.hypot(d.sx - x, d.sy - y); if (q < Math.max(d.sr, 22) && q < m) { m = q; b = d } } return b }
  const events = new AbortController()
  const listen = (k: string, f: (e: any) => void) => canvas.addEventListener(k, f, { signal: events.signal, passive: false })
  listen('pointerdown', (e: PointerEvent) => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 1) moved = 0; gap = 0; stop(); vx = vz = 0 })
  listen('pointermove', (e: PointerEvent) => {
    const was = fingers.get(e.pointerId)
    if (!was) { const d = hit(e.clientX, e.clientY); if ((d?.p.id ?? null) !== over) { over = d?.p.id ?? null; dirty = true; canvas.style.cursor = over ? 'pointer' : 'grab'; emit('hover', { id: over }) } return }
    moved += Math.hypot(e.clientX - was[0], e.clientY - was[1])
    if (fingers.size === 1) { const a = unproject(was[0], was[1]), b = unproject(e.clientX, e.clientY); vx = clamp(a.x - b.x, -2, 2); vz = clamp(a.z - b.z, -4, 4); cam.x += vx; cam.z += vz; dirty = true }
    fingers.set(e.pointerId, [e.clientX, e.clientY])
    if (fingers.size === 2) { const [a, b] = [...fingers.values()], now = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) { cam.d *= gap / now; dirty = true } gap = now }
  })
  const up = (e: PointerEvent) => { if (!fingers.delete(e.pointerId)) return; gap = 0; if (fingers.size) return; if (moved < 8 && e.type === 'pointerup') emit('press', { id: hit(e.clientX, e.clientY)?.p.id ?? null }) }
  listen('pointerup', up); listen('pointercancel', up)
  listen('wheel', (e: WheelEvent) => { e.preventDefault(); stop(); const p = unproject(e.clientX, e.clientY); const k = Math.exp(clamp(e.deltaY, -90, 90) * (e.ctrlKey ? 0.01 : 0.003)); const d = clamp(cam.d * k, 4, 40), r = d / cam.d; cam.d = d; cam.x = p.x + (cam.x - p.x) * r; cam.z = p.z + (cam.z - p.z) * r; dirty = true })
  listen('keydown', (e: KeyboardEvent) => { const s = cam.d * 0.12, m: Record<string, [number, number]> = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, s], ArrowDown: [0, -s] }; if (m[e.key]) { e.preventDefault(); go(cam.x + m[e.key][0], cam.z + m[e.key][1], cam.d) } else if (e.key === '+' || e.key === '=') flight.zoom(1.4); else if (e.key === '-') flight.zoom(1 / 1.4) })
  addEventListener('resize', size, { signal: events.signal })

  const flight: Flight = {
    setActive(on) { if (on === active && (raf || !on)) return; active = on; cancelAnimationFrame(raf); raf = 0; if (on) { size(); raf = requestAnimationFrame(frame) } },
    home: (o) => { picked = null; return go(HOME.x, HOME.z, W < 700 ? 30 : HOME.d, o?.instant) },
    goTo: (id, o) => { const d = dots.get(id); if (!d) return; picked = id; return go(d.x, d.z, 9, o?.instant) },
    goYear: (y, o) => go(cam.x, clamp(zOf(y), 0, far), Math.min(cam.d, 26), o?.instant),
    select: (id) => { picked = id; dirty = true },
    setInset: (i) => { inset = i; dirty = true },
    setReduced: (on) => { still = on },
    getView: () => ({ ...cam }), setView: (v) => { Object.assign(cam, v); to = null; dirty = true },
    zoom: (f) => { go(cam.x, cam.z, clamp(cam.d / f, 4, 40)) }, pan: (dx, dy) => { const s = cam.d / 600; go(cam.x + dx * s, cam.z - dy * s, cam.d) },
    on: (k, f) => { ((fns[k] ??= []) as any[]).push(f) },
    destroy: () => { active = false; cancelAnimationFrame(raf); events.abort(); stopWatching(); labels.textContent = ''; done?.() },
  }
  size(); flight.home({ instant: true }); active = false; flight.setActive(true); onProgress(1)
  ;(window as any).__flight = { ready: true, plain: true, cam, people: list, inset: () => inset, stats: () => ({}), at: (id: string) => { const d = dots.get(id); return d ? [d.sx, d.sy, d.sr] : null } }
  return flight
}
