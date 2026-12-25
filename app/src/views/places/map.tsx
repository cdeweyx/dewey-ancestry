import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import { Pace, spring } from '../../motion.ts'
import { type Area, during, leaders, type Part, type Places, type Stay, type Voyage } from './count.ts'
import type { Files, Land } from './files.ts'
import { inside } from './say.ts'
import { toPlane } from './plane.ts'

interface Cam { x: number; y: number; k: number }
interface Mark { id: string; name: string; path: string[]; x: number; y: number; stays: Stay[]; around: boolean; /** 0 leads, 1 another place, 2 a town inside one, 3 a crossing */ level: 0 | 1 | 2 | 3; area: string; year?: number }

/** Everything about how the map moves and what shows when, in one place. */
const LOOK = { pad: 92, most: 12, others: 1.5, towns: 5, plate: 0.62, plateIn: 420, dot: 4, grow: 1.15, spring: 13, wheel: 0.0016, step: 1.9, glide: 0.0045, half: 22 }
const AGE = 100

const mid = (stays: Stay[]): [number, number] | null => {
  // A state's middle only counts when there's nothing closer, or it would pull the place off its towns.
  const all = stays.flatMap((s) => s.spots).filter((s) => s.lat != null && s.lon != null), good = all.filter((s) => s.close !== 'region'), use = good.length ? good : all
  if (!use.length) return null
  const p = use.map((s) => toPlane(s.lat!, s.lon!))
  return [p.reduce((n, q) => n + q[0], 0) / p.length, p.reduce((n, q) => n + q[1], 0) / p.length]
}
const pull = (a: number[], b: number[], i: number) => { const dx = b[0] - a[0], dy = b[1] - a[1]; return [(a[0] + b[0]) / 2 - dy * (0.1 + i * 0.05), (a[1] + b[1]) / 2 + dx * (0.1 + i * 0.05)] }

interface Route { ships: Voyage[]; a: number[]; b: number[]; c: number[] }
/** Two ships on the same way in the same year share a line. */
function routesOf(voyages: Voyage[]): Route[] {
  const by = new Map<string, Voyage[]>()
  for (const v of voyages) { const k = [v.year, v.from.name, v.to.name].join(); by.set(k, [...(by.get(k) ?? []), v]) }
  return [...by.values()].map((ships, i) => { const a = toPlane(...ships[0].from.at), b = toPlane(...ships[0].to.at); return { ships, a, b, c: pull(a, b, i) } })
}

export function PlacesMap({ places, files, covered, still, start, right, onPlace }: { places: Places; files: Files; /** a place's page is open over it */ covered: boolean; still: boolean; start: number; /** the room a person's page takes */ right: number; onPlace(path: string[]): void }) {
  const box = useRef<HTMLDivElement>(null), paper = useRef<HTMLCanvasElement>(null), [age, setAge] = useState<number | null>(null)
  const lands = files.lands!, routes = useMemo(() => routesOf(files.atlas.voyages), [files])
  const marks = useMemo(() => {
    const lead = new Set(leaders(places)), out: Mark[] = []
    const add = (a: Area, level: 0 | 1) => { const m = mid(a.stays); if (m && !a.wide) out.push({ id: a.id, name: a.name, path: [a.id], x: m[0], y: m[1], stays: a.stays, around: false, level, area: a.id }) }
    const town = (a: Area, p: Part) => { if (p.lat != null && p.lon != null) { const [x, y] = toPlane(p.lat, p.lon); out.push({ id: `${a.id}/${p.id}`, name: p.name, path: [a.id, p.id], x, y, stays: p.stays, around: p.around, level: 2, area: a.id }) } }
    for (const a of lead) add(a, 0)
    routes.forEach((r, i) => out.push({ id: `ship-${i}`, name: `${r.ships.map((v) => v.ship).join(' and ')}, ${r.ships[0].year}`, path: ['crossings'], x: (r.a[0] + 2 * r.c[0] + r.b[0]) / 4, y: (r.a[1] + 2 * r.c[1] + r.b[1]) / 4, stays: [], around: false, level: 3, area: '', year: r.ships[0].year }))
    for (const a of places.areas) if (!lead.has(a)) add(a, 1)
    for (const a of places.areas) for (const p of a.parts) town(a, p)
    return out
  }, [places, routes])
  const ages = useMemo(() => {
    const ys = places.areas.flatMap((a) => (a.from === null ? [] : [a.from, a.to!])); if (!ys.length) return []
    const out: number[] = []; for (let y = Math.floor(Math.min(...ys) / AGE) * AGE; y <= Math.max(...ys); y += AGE) out.push(y)
    return out
  }, [places])
  const live = useRef({ age, still, covered }); live.current = { age, still, covered }
  const api = useRef<{ home(quick?: boolean): void; zoom(by: number): void; show(m: Mark): void; pan(dx: number, dy: number): void; clear(m: string, right: number): void; tell(): void } | null>(null)
  const pressed = useRef<string | null>(null)

  useLayoutEffect(() => {
    const el = box.current!, cv = paper.current!, g = cv.getContext('2d')!, style = getComputedStyle(el), color = (n: string) => style.getPropertyValue(n).trim()
    const ink = color('--dw-ink-2'), rule = color('--dw-line')
    let W = 0, H = 0, ratio = 1, cam: Cam = { x: 0, y: 0, k: 0.2 }, base = 0.2, moved = false, frame = 0, gone = false
    const nodes = new Map(marks.map((m) => [m.id, el.querySelector<HTMLElement>(`[data-mark="${m.id}"]`)!]))
    const size = new Map<string, number>(), measure = () => { for (const [id, n] of nodes) size.set(id, n.querySelector<HTMLElement>('.pl-name')!.offsetWidth) }

    // ---- pictures of the land, each fetched when it's first needed
    const art = new Map<string, { img: ImageBitmap | HTMLImageElement | HTMLCanvasElement; since: number } | null>()
    let soft: HTMLCanvasElement | null = null
    /** A close-up's edges fade, so it has no seam where it meets the wider map under it. */
    const feather = () => {
      if (soft) return soft
      soft = document.createElement('canvas'); soft.width = 320; soft.height = 200
      const c = soft.getContext('2d')!, d = c.createImageData(320, 200)
      for (let y = 0; y < 200; y++) for (let x = 0; x < 320; x++) { const e = Math.min(1, Math.min(x, 319 - x, y, 199 - y) / 26); d.data[(y * 320 + x) * 4 + 3] = 255 * e * e * (3 - 2 * e) }
      c.putImageData(d, 0, 0); return soft
    }
    const need = (id: string, l: Land, plate: boolean) => {
      const has = art.get(id); if (has !== undefined) return has
      art.set(id, null)
      const img = new Image(); img.decoding = 'async'; img.src = l.sizes.at(-1)!.src
      img.decode().then(() => {
        if (gone) return
        let use: HTMLImageElement | HTMLCanvasElement = img
        if (plate) { use = document.createElement('canvas'); use.width = img.naturalWidth; use.height = img.naturalHeight; const c = use.getContext('2d')!; c.drawImage(img, 0, 0); c.globalCompositeOperation = 'destination-in'; c.drawImage(feather(), 0, 0, use.width, use.height) }
        art.set(id, { img: use, since: performance.now() }); draw()
      }, () => {}) // the wider map stays, and the names are all there
      return null
    }
    const lines = new Path2D()
    for (const b of lands.borders) { lines.moveTo(b[0], b[1]); for (let i = 2; i < b.length; i += 2) lines.lineTo(b[i], b[i + 1]) }

    // ---- drawing: only when something changed
    const X = (x: number) => (x - cam.x) * cam.k + W / 2, Y = (y: number) => (y - cam.y) * cam.k + H / 2
    const seen = (l: Land) => X(l.x) < W && X(l.x + l.w) > 0 && Y(l.y) < H && Y(l.y + l.h) > 0
    let again = false
    const land = (now: number) => {
      g.setTransform(ratio, 0, 0, ratio, 0, 0); g.clearRect(0, 0, W, H)
      for (const [id, l] of Object.entries(lands.base)) if (seen(l)) { const a = need(`base-${id}`, l, false); if (a) g.drawImage(a.img, X(l.x), Y(l.y), l.w * cam.k, l.h * cam.k) }
      for (const [id, l] of Object.entries(lands.map)) {
        const wide = l.w * cam.k, a = wide > LOOK.plateIn && seen(l) ? need(`map-${id}`, l, true) : null
        if (!a) continue
        const t = live.current.still ? 1 : Math.min(1, (now - a.since) / 260), o = Math.min(1, (wide - LOOK.plateIn) / 160) * t; if (t < 1) again = true
        g.globalAlpha = o; g.globalCompositeOperation = 'destination-out'; g.drawImage(feather(), X(l.x), Y(l.y), wide, l.h * cam.k)
        g.globalCompositeOperation = 'source-over'; g.drawImage(a.img, X(l.x), Y(l.y), wide, l.h * cam.k); g.globalAlpha = 1
      }
      g.setTransform(ratio * cam.k, 0, 0, ratio * cam.k, ratio * (W / 2 - cam.x * cam.k), ratio * (H / 2 - cam.y * cam.k))
      g.strokeStyle = rule; g.globalAlpha = 0.45; g.lineWidth = 0.8 / cam.k; g.stroke(lines); g.globalAlpha = 1
      for (const r of routes) {
        const { age } = live.current; if (age !== null && !r.ships.some((v) => v.year >= age && v.year < age + AGE)) continue
        const v = r.ships[0]
        // The line stops short when the record only says where they were bound.
        const way = g.createLinearGradient(r.a[0], r.a[1], r.b[0], r.b[1]); way.addColorStop(0, ink); way.addColorStop(v.landed ? 1 : 0.66, ink); if (!v.landed) way.addColorStop(0.9, 'transparent')
        g.strokeStyle = way; g.lineWidth = 1.3 / cam.k; g.globalAlpha = 0.75; g.setLineDash(v.label === 'On record' ? [] : [5 / cam.k, 5 / cam.k])
        g.beginPath(); g.moveTo(r.a[0], r.a[1]); g.quadraticCurveTo(r.c[0], r.c[1], r.b[0], r.b[1]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1
      }
    }
    const names = () => {
      const { age } = live.current, near = cam.k / base, open = new Set(Object.entries(lands.map).filter(([, l]) => l.w * cam.k > W * LOOK.plate).map(([id]) => id)), taken: number[][] = [[0, 0, 240, 84], [W - 230, 0, W, 84]]
      const hits = (b: number[]) => b[0] < 8 || b[2] > W - 8 || taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1])
      const list = marks.map((m) => {
        const towns = open.has(m.area) || (!lands.map[m.area] && near > LOOK.towns), n = m.level === 3 ? 1 : age === null ? m.stays.length : during(m.stays, age, age + AGE - 1).length
        const on = n > 0 && (m.level === 3 ? near < 2.4 && (age === null || (m.year! >= age && m.year! < age + AGE)) : m.level === 2 ? towns : !(towns && places.byId.get(m.area)!.parts.length) && (m.level === 0 || near > LOOK.others || age !== null))
        return { m, n, on, x: X(m.x), y: Y(m.y), r: m.level === 3 ? 0 : LOOK.dot + LOOK.grow * Math.sqrt(n) }
      })
      const up = list.filter((q) => q.on && q.x > -60 && q.x < W + 60 && q.y > -40 && q.y < H + 40)
      for (const q of up) if (q.m.level !== 3) taken.push([q.x - q.r, q.y - q.r, q.x + q.r, q.y + q.r])
      const side = new Map<string, string>()
      for (const q of [...up].sort((a, b) => Number(a.m.level === 3) - Number(b.m.level === 3) || b.n - a.n)) {
        const w = size.get(q.m.id) ?? 80, h = q.m.level === 0 ? 15 : 12, gap = q.r + 7, { x, y } = q
        const tries: [string, number[]][] = q.m.level === 3 ? [['c', [x - w / 2, y - h, x + w / 2, y + h]]] : [['r', [x + gap, y - h, x + gap + w, y + h]], ['l', [x - gap - w, y - h, x - gap, y + h]], ['b', [x - w / 2, y + q.r + 3, x + w / 2, y + q.r + 3 + 2 * h]], ['t', [x - w / 2, y - q.r - 3 - 2 * h, x + w / 2, y - q.r - 3]]]
        const fit = tries.find(([, b]) => !hits(b)); if (fit) { side.set(q.m.id, fit[0]); taken.push(fit[1]) }
      }
      const upIds = new Set(up.map((q) => q.m.id))
      for (const q of list) {
        const n = nodes.get(q.m.id)!, on = upIds.has(q.m.id) && (q.m.level !== 3 || side.has(q.m.id)), was = n.dataset.side, now = on ? side.get(q.m.id) ?? 'none' : 'off'
        if (was !== now) n.dataset.side = now
        if (on) { n.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`; const r = q.r.toFixed(1); if (n.dataset.r !== r) { n.dataset.r = r; n.style.setProperty('--r', r) } }
      }
    }
    // ---- moving
    let goal: Cam | null = null, from: number[] = [], speed = [0, 0, 0], began = 0, coast: [number, number] | null = null, last = 0
    const hold = () => {
      const [x0, y0, x1, y1] = world; cam.k = Math.max(base * 0.85, Math.min(LOOK.most, cam.k)); cam.x = Math.max(x0, Math.min(x1, cam.x)); cam.y = Math.max(y0, Math.min(y1, cam.y))
    }
    const tick = (now: number) => {
      frame = 0; again = false
      if (gone || live.current.covered) return
      if (goal) {
        const t = (now - began) / 1000, s = from.map((o, i) => spring(o, speed[i], t, LOOK.spring))
        // Zoom and place move together, so a town that's in the middle at the end comes there in a straight line.
        cam = { k: goal.k * Math.exp(s[0][0]), x: goal.x + s[1][0] / (goal.k * Math.exp(s[0][0])), y: goal.y + s[2][0] / (goal.k * Math.exp(s[0][0])) }
        if (Math.abs(s[0][0]) < 0.001 && Math.hypot(s[1][0], s[2][0]) < 0.3) { cam = goal; goal = null } else again = true
      } else if (coast) {
        const dt = Math.min(40, now - last), k = Math.exp(-LOOK.glide * dt); cam.x -= (coast[0] * dt) / 1000 / cam.k; cam.y -= (coast[1] * dt) / 1000 / cam.k; coast = [coast[0] * k, coast[1] * k]; hold()
        if (Math.hypot(...coast) < 12) coast = null; else again = true
      }
      last = now; land(now); names(); if (again) draw()
    }
    const draw = () => { if (!frame && !gone) { frame = requestAnimationFrame(tick) } }
    const stop = () => { goal = null; coast = null }
    const to = (c: Cam, quick = live.current.still) => {
      moved = true; coast = null; const was = { ...cam }; cam = { ...c }; hold(); const end = { ...cam }
      if (quick) { goal = null; draw(); return }
      cam = was; goal = end; from = [Math.log(was.k / end.k), (was.x - end.x) * was.k, (was.y - end.y) * was.k]; speed = [0, 0, 0]; began = performance.now(); draw()
    }
    const about = (px: number, py: number, k: number): Cam => { const nk = Math.max(base * 0.85, Math.min(LOOK.most, k)), x = cam.x + (px - W / 2) / cam.k, y = cam.y + (py - H / 2) / cam.k; return { k: nk, x: x - (px - W / 2) / nk, y: y - (py - H / 2) / nk } }

    // The opening frame holds every place that leads, and nothing of the empty north.
    const lead = marks.filter((m) => m.level === 0), all = marks.filter((m) => m.level < 2), use = lead.length ? lead : all
    const span = (l: Mark[]) => [Math.min(...l.map((m) => m.x)), Math.min(...l.map((m) => m.y)), Math.max(...l.map((m) => m.x)), Math.max(...l.map((m) => m.y))]
    const world = all.length ? span(all) : [0, 0, 1, 1]
    const home = (): Cam => { if (!use.length) return cam; const [x0, y0, x1, y1] = span(use), side = Math.min(190, W * 0.13), k = Math.min((W - 2 * side) / Math.max(200, x1 - x0), (H - 2 * LOOK.pad - 60) / Math.max(120, y1 - y0)); return { k, x: (x0 + x1) / 2, y: (y0 + y1) / 2 } }
    const fit = () => {
      const w = el.clientWidth, h = el.clientHeight; if (!w || !h || (w === W && h === H)) return
      W = w; H = h; ratio = Math.min(2, devicePixelRatio || 1); cv.width = W * ratio; cv.height = H * ratio
      const c = home(); base = c.k; if (!moved) cam = { ...c }
      hold(); if (frame) cancelAnimationFrame(frame); tick(performance.now())
    }
    measure(); fit(); document.fonts?.ready.then(() => { if (!gone) { measure(); draw() } })
    const watch = new ResizeObserver(fit); watch.observe(el)

    api.current = {
      home: (quick) => { to(home(), quick); moved = false }, zoom: (by) => to(about(W / 2, H / 2, (goal ?? cam).k * by)),
      pan: (dx, dy) => { const c = goal ?? cam; to({ k: c.k, x: c.x + dx / c.k, y: c.y + dy / c.k }) },
      show: (m) => { const x = X(m.x), y = Y(m.y); if (x < 40 || x > W - 40 || y < 90 || y > H - 90) to({ ...cam, x: m.x, y: m.y }) },
      clear: (id, r) => { const m = marks.find((q) => q.id === id); if (m && X(m.x) > W - r - 60) to({ ...cam, x: m.x + r / 2 / cam.k }) }, tell: draw,
    }

    // ---- hands: a drag, two fingers, a wheel or a trackpad
    const down = new Map<number, PointerEvent>(); let pace = new Pace(), dragged = false, gap = 0
    const local = (e: { clientX: number; clientY: number }) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
    const press = (e: PointerEvent) => { if (e.button || (e.target as Element).closest('.pl-ages, .pl-zoom')) return; stop(); down.set(e.pointerId, e); pace = new Pace(); pace.add(e); if (down.size === 1) dragged = false; if (down.size === 2) { const [a, b] = [...down.values()]; gap = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) } }
    const drag = (e: PointerEvent) => {
      const was = down.get(e.pointerId); if (!was) return
      const first = !dragged && down.size === 1 && Math.hypot(e.clientX - was.clientX, e.clientY - was.clientY) < 5; if (first) return
      if (!dragged) { dragged = true; try { el.setPointerCapture(e.pointerId) } catch { /* it already let go */ } }
      down.set(e.pointerId, e); moved = true
      if (down.size === 2) { const [a, b] = [...down.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), [mx, my] = local({ clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 }); cam = about(mx, my, (cam.k * d) / (gap || d)); gap = d }
      cam.x -= (e.clientX - was.clientX) / cam.k / down.size; cam.y -= (e.clientY - was.clientY) / cam.k / down.size; pace.add(e); hold(); draw()
    }
    const lift = (e: PointerEvent) => { if (!down.delete(e.pointerId)) return; if (!down.size && dragged && !live.current.still && e.type === 'pointerup') { const v = pace.speed(e); if (Math.hypot(...v) > 80) { coast = v; last = performance.now(); draw() } } }
    const click = (e: MouseEvent) => { if (dragged) { e.stopPropagation(); e.preventDefault(); dragged = false } }
    const wheel = (e: WheelEvent) => { e.preventDefault(); stop(); moved = true; const [x, y] = local(e), d = e.deltaMode ? e.deltaY * 18 : e.deltaY; cam = about(x, y, cam.k * Math.exp(-Math.max(-160, Math.min(160, d)) * (e.ctrlKey ? 0.009 : LOOK.wheel))); hold(); draw() }
    const twice = (e: MouseEvent) => { if ((e.target as Element).closest('button, label')) return; const [x, y] = local(e); to(about(x, y, cam.k * LOOK.step)) }
    el.addEventListener('pointerdown', press); el.addEventListener('pointermove', drag); el.addEventListener('pointerup', lift); el.addEventListener('pointercancel', lift); el.addEventListener('click', click, true); el.addEventListener('wheel', wheel, { passive: false }); el.addEventListener('dblclick', twice)
    return () => { gone = true; cancelAnimationFrame(frame); watch.disconnect(); art.clear(); api.current = null; el.removeEventListener('pointerdown', press); el.removeEventListener('pointermove', drag); el.removeEventListener('pointerup', lift); el.removeEventListener('pointercancel', lift); el.removeEventListener('click', click, true); el.removeEventListener('wheel', wheel); el.removeEventListener('dblclick', twice) }
  }, [marks, lands])

  useEffect(() => { api.current?.tell() }, [age, covered, still])
  useEffect(() => { if (right && pressed.current) api.current?.clear(pressed.current, right) }, [right])
  const began = useRef(start)
  useEffect(() => { if (began.current !== start) { began.current = start; setAge(null); api.current?.home() } }, [start])

  const keys = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || (e.target as Element).closest('.pl-ages')) return
    const move = ({ ArrowLeft: [-120, 0], ArrowRight: [120, 0], ArrowUp: [0, -120], ArrowDown: [0, 120] } as Record<string, [number, number]>)[e.key]
    if (move) api.current?.pan(...move); else if (e.key === '+' || e.key === '=') api.current?.zoom(LOOK.step); else if (e.key === '-') api.current?.zoom(1 / LOOK.step); else return
    e.preventDefault()
  }
  return (
    <div class={`pl-map${covered ? ' is-covered' : ''}`} ref={box} onKeyDown={keys} role="group" aria-label="Map of the family’s places">
      <canvas ref={paper} aria-hidden="true" />
      {marks.map((m) => (
        <button key={m.id} class={`pl-mark is-${['lead', 'other', 'town', 'ship'][m.level]}${m.around ? ' is-around' : ''}`} data-mark={m.id} data-place={m.path.join('/')} data-side="off" aria-label={m.level === 3 ? `${m.name}, a crossing` : `${m.around ? 'Around ' : ''}${m.around ? inside(m.name) : m.name}`}
          onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) api.current?.show(m) }} onClick={() => { pressed.current = m.id; onPlace(m.path) }}>
          {m.level !== 3 && <i />}<span class={`pl-name ${m.level === 0 ? 'dw-part' : m.level === 3 ? 'dw-small' : 'dw-name'}`}>{m.name}</span>
        </button>
      ))}
      {ages.length > 1 && <fieldset class="pl-ages dw-glass"><legend>Years</legend>
        {[...ages, null].map((y) => <label key={y ?? 'all'}><input type="radio" name="pl-age" checked={age === y} onChange={() => setAge(y)} aria-label={y === null ? 'All years' : `${y} to ${y + AGE - 1}`} /><span>{y ?? 'All'}</span></label>)}
      </fieldset>}
      <div class="pl-zoom"><button class="dw-glass dw-tap" aria-label="Closer" onClick={() => api.current?.zoom(LOOK.step)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" /></svg></button><button class="dw-glass dw-tap" aria-label="Farther" onClick={() => api.current?.zoom(1 / LOOK.step)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12" /></svg></button></div>
    </div>
  )
}
