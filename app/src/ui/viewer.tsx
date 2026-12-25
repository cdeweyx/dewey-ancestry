import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import type { Label, Picture as Pic } from '../data/types.ts'
import { Truth, altFor, picName, tidy, trapTab, useFocusHere } from './bits.tsx'
import { ARRIVE, CALM, LEAVE, Pace, QUICK, STILL, isStill, resist, settle, type Moving } from '../motion.ts'
import { Icon } from './icons.tsx'

interface View { k: number; x: number; y: number } // k = 1 fits the whole picture. x and y are the middle, 0 to 1
/** The biggest copy, except on a phone, where a page 1,600 wide is already sharper than the screen and a bigger one costs too much memory. */
const bigEnough = (p: Pic) => (Math.min(innerWidth, innerHeight) < 600 && p.sizes.find((s) => s.w >= 1600)) || p.sizes[p.sizes.length - 1]
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const easeOut = (t: number) => 1 - (1 - t) ** 3, easeBoth = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2)
/** Space between one picture and the next while you swipe. */
const GAP = 24
/** What a small scan never goes past, or 0. */
const capOf = (p: Pic) => p.max ?? (p.width < 1600 ? p.width : 0)

// ---- where a picture sits on the page, so it can grow out of there and go back
/** The one last pressed. A face and a card can both show the same picture. */
let pressed: HTMLElement | null = null
addEventListener('click', (e) => { const b = (e.target as Element).closest?.<HTMLElement>('[data-pic]'); if (b) pressed = b }, true)
/** A round face shows only a part of its picture, so the whole one is fetched ahead, small, to be there when the face is pressed. */
const early = new Map<string, HTMLImageElement>()
export function fetchEarly(b: HTMLElement | null) {
  const id = b?.dataset.pic, src = b?.dataset.whole, face = b?.querySelector('img'); if (!id || !src || !face || early.has(id)) return
  const e = new Image(); early.set(id, e); e.onload = () => { if (face.naturalWidth) whereIn(face, e) }; e.src = src
  if (early.size > 6) early.delete(early.keys().next().value!)
}
addEventListener('pointerdown', (e) => fetchEarly((e.target as Element).closest?.<HTMLElement>('.who-face') ?? null), true)
const onPage = (id: string) => [...document.querySelectorAll<HTMLElement>(`[data-pic="${CSS.escape(id)}"]`)].filter((x) => !x.closest('.viewer, .sheet-was, .leaving'))
/** A copy of the whole picture the page has already loaded. */
const loaded = (id: string) => onPage(id).map((x) => x.querySelector('img')).find((x) => x && x.naturalWidth && !x.dataset.part && !x.closest('.face, .dw-round')) ?? (early.get(id)?.naturalWidth ? early.get(id)! : null)

/** Which square of the whole picture a round face was cut from: x, y and width, 0 to 1. Nothing records that, so it looks. Null when it isn't sure. */
const found = new Map<string, [number, number, number] | null>()
function whereIn(face: HTMLImageElement, whole: HTMLImageElement): [number, number, number] | null {
  const key = face.currentSrc
  if (!face.naturalWidth || found.has(key)) return found.get(key) ?? null
  const gray = (i: HTMLImageElement, w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true })!; x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, g = new Float32Array(w * h); for (let n = 0; n < g.length; n++) g[n] = d[n * 4] * 0.3 + d[n * 4 + 1] * 0.59 + d[n * 4 + 2] * 0.11; return g }
  const tall = whole.naturalHeight / whole.naturalWidth
  let best = { off: Infinity, x: 0, y: 0, f: 0 }
  const look = (n: number, f: number, near?: { x: number; y: number }) => {
    const w = Math.round(n / f), h = Math.round(w * tall); if (w < n || h < n) return
    const a = gray(face, n, n), b = gray(whole, w, h)
    const x0 = near ? Math.max(0, Math.round(near.x * w) - 3) : 0, x1 = near ? Math.min(w - n, x0 + 6) : w - n, y0 = near ? Math.max(0, Math.round(near.y * h) - 3) : 0, y1 = near ? Math.min(h - n, y0 + 6) : h - n
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      let off = 0; const most = best.off * n * n
      for (let j = 0; j < n && off < most; j++) for (let i = 0; i < n; i++) off += Math.abs(a[j * n + i] - b[(y + j) * w + x + i])
      if (off < most) best = { off: off / n / n, x: x / w, y: y / h, f: n / w }
    }
  }
  try {
    for (let f = 0.1; f <= 1; f *= 1.12) look(10, f)
    const rough = { ...best }; best.off = Infinity
    for (let d = 0.9; d <= 1.1; d += 0.025) look(28, Math.min(1, rough.f * d), rough)
  } catch { /* no canvas: it fades in instead */ }
  const at: [number, number, number] | null = best.off < 16 ? [best.x, best.y, best.f] : null
  found.set(key, at); return at
}

/** On its way, a picture is eight numbers on the screen: its left, top and width, then the four edges it's cut to, and the corners. */
/** Prints have square corners and faces on the map are round, so the frame is asked. */
const round = (e: Element, w: number) => { const c = getComputedStyle(e).borderTopLeftRadius, n = parseFloat(c) || 0; return c.endsWith('%') ? (w * n) / 100 : n }
interface Spot { img: HTMLElement; at: number[] }
function spotOf(p: Pic): Spot | null {
  const all = onPage(p.id); if (pressed && all.includes(pressed)) all.unshift(pressed)
  for (const b of all) {
    const img = b.querySelector('img'); if (!img?.naturalWidth) continue
    const r = img.getBoundingClientRect(), port = b.closest('.sheet-scroll, .paper')?.getBoundingClientRect()
    const l = Math.max(r.left, port?.left ?? 0, 0), t = Math.max(r.top, port?.top ?? 0, 0), rt = Math.min(r.right, port?.right ?? innerWidth, innerWidth), bt = Math.min(r.bottom, port?.bottom ?? innerHeight, innerHeight)
    if (rt <= l || bt <= t || (rt - l) * (bt - t) < r.width * r.height * 0.4) continue
    const face = img.closest<HTMLElement>('.face, .dw-round')
    if (face) { const whole = loaded(p.id), f = whole && whereIn(img, whole); if (!f) continue; const w = r.width / f[2]; return { img: face, at: [r.left - f[0] * w, r.top - f[1] * w * (p.height / p.width), w, l, t, rt, bt, round(face, r.width)] } }
    const part = img.dataset.part?.split(' ').map(Number) // one part of the scan in its own file: the whole is around it, off its edges
    if (part) { const [x, y, pw] = part, w = r.width / pw; return { img, at: [r.left - x * w, r.top - y * w * (p.height / p.width), w, l, t, rt, bt, 0] } }
    const s = getComputedStyle(img), [px, py] = s.objectPosition.split(' ').map((x) => parseFloat(x) / 100), kw = r.width / p.width, kh = r.height / p.height
    const k = s.objectFit === 'cover' ? Math.max(kw, kh) : Math.min(kw, kh)
    return { img, at: [r.left + (r.width - p.width * k) * (px || 0), r.top + (r.height - p.height * k) * (py || 0), p.width * k, l, t, rt, bt, parseFloat(s.borderTopLeftRadius) || 0] }
  }
  return null
}
const fade = (e: Element | null | undefined, to: number, ms: number, wait = 0) => { if (!(e instanceof HTMLElement)) return; const from = getComputedStyle(e).opacity; e.getAnimations().forEach((a) => a.cancel()); e.style.opacity = to === 1 ? '' : String(to); e.animate({ opacity: [from, to] }, { duration: ms, delay: wait, fill: 'backwards', easing: to ? ARRIVE : LEAVE }) }

/** One picture or page, big. Drag, pinch, scroll, keys or buttons, and one press to the part worth reading. */
export function Viewer({ list, start, still: stillAll, showing = false, leaving = false, onClose }: { list: Pic[]; start: number; still: boolean; showing?: boolean; /** Closed, and on its way back to where it came from. It's taken away 300 ms after. */ leaving?: boolean; onClose(): void }) {
  const [i, setI] = useState(start)
  const pic = list[i]
  const still = stillAll || !!pic.calm
  const stage = useRef<HTMLDivElement>(null)
  const img = useRef<HTMLImageElement>(null)
  const v = useRef<View>({ k: 1, x: 0.5, y: 0.5 })
  const goal = useRef<View>({ k: 1, x: 0.5, y: 0.5 })
  const raf = useRef(0)
  const box = useRef<HTMLDivElement>(null)
  const fly = useRef<HTMLDivElement>(null) // carries the pictures as a whole: swiped, pulled down, or on the way from and to the page
  const [state, setState] = useState<'loading' | 'ok' | 'bad'>('loading')
  const [seen, setSeen] = useState('') // whose small copy is showing already
  const [sharp, setSharp] = useState('') // whose biggest copy is showing, on a phone
  const [was, setWas] = useState<number | null>(null) // the last one, while it's still moving out of view
  const [more, setMore] = useState(false)
  const [cut, setCut] = useState(false)
  const cap = useRef<HTMLParagraphElement>(null)
  const [close, setClose] = useState(false)
  const [long, setLong] = useState(false)
  const head = useFocusHere<HTMLHeadingElement>(null, !leaving)

  // Small scans have a width they shouldn't go past. On a sharp screen they start a little under it, so they stay crisp.
  const most1 = capOf(pic)
  // On a computer a wide page stops where the words start, and doesn't touch the window. On a phone a tall one starts under Close.
  const side = useRef(0), top = useRef(0)
  const edges = () => { if (!stage.current) return; const c = getComputedStyle(stage.current!); side.current = parseFloat(c.paddingLeft) || 0; top.current = parseFloat(c.paddingTop) || 0 }
  const lower = (k: number) => (top.current / 2) * clamp(3 - 2 * k, 0, 1) // close up it has the whole stage
  const fitOf = (p: Pic) => { const s = stage.current, m = capOf(p); const w = s?.clientWidth || 1, h = s?.clientHeight || 1; const k = Math.min((w - 2 * side.current) / p.width, (h - top.current) / p.height, m ? (m / p.width) * (devicePixelRatio > 1 && m < 800 ? 0.8 : 1) : 9); return { w, h, pw: p.width * k, ph: p.height * k } }
  const fit = () => fitOf(pic)
  // A small scan never gets bigger than it is: the ink would only turn to mush.
  const most = () => (most1 ? Math.max(1, most1 / fit().pw) : Math.max(3, (pic.width / fit().pw) * 1.6))
  const hold = (g: View): View => {
    const { w, h, pw, ph } = fit(); const k = clamp(g.k, 1, most())
    const half = (box: number, size: number) => Math.min(0.5, box / (size * k) / 2)
    return { k, x: clamp(g.x, half(w, pw), 1 - half(w, pw)), y: clamp(g.y, half(h, ph), 1 - half(h, ph)) }
  }
  const lay = (e: HTMLElement, p: Pic, { k, x, y }: View, aside = 0) => { const { w, h, pw, ph } = fitOf(p); e.style.width = `${pw}px`; e.style.height = `${ph}px`; e.style.transform = `translate(${w / 2 - x * pw * k + aside}px,${h / 2 + lower(k) - y * ph * k}px) scale(${k})` }
  const crossing = useRef(false) // changing places by a fade, so the last one stays put
  const paint = () => { if (!stage.current) return; for (const e of fly.current?.children ?? []) { const n = Number((e as HTMLElement).dataset.n); if (n === i) lay(e as HTMLElement, pic, v.current) } }
  /** The ones beside it wait just off the edge. */
  const paintAll = () => { paint(); const w = stage.current!.clientWidth + GAP; for (const e of fly.current?.children ?? []) { const n = Number((e as HTMLElement).dataset.n); if (n !== i && list[n]) lay(e as HTMLElement, list[n], { k: 1, x: 0.5, y: 0.5 }, crossing.current ? 0 : (n - i) * w) } }
  const moving = useRef(false)
  /**
   * Moves to the goal in a set time, the same on every screen. The middle is tied to the size, so it heads straight for the place
   * instead of swinging past it. Pressed again on the way, it carries on from where it is.
   */
  const run = (ms = 220) => {
    cancelAnimationFrame(raf.current)
    const a = { ...v.current }, b = goal.current, t0 = performance.now(), ease = ms > 300 && !moving.current ? easeBoth : easeOut, flat = Math.abs(b.k / a.k - 1) < 0.002
    const tick = () => {
      const t = still ? 1 : clamp((performance.now() - t0) / ms, 0, 1), e = ease(t), k = a.k * Math.pow(b.k / a.k, e), u = flat ? 1 - e : (1 / k - 1 / b.k) / (1 / a.k - 1 / b.k)
      v.current = t === 1 ? { ...b } : { k, x: b.x + (a.x - b.x) * u, y: b.y + (a.y - b.y) * u }
      paint(); moving.current = t < 1
      if (t < 1) raf.current = requestAnimationFrame(tick)
    }
    tick(); setClose(goal.current.k > 1.25); sharpen()
  }
  const stopHere = () => { cancelAnimationFrame(raf.current); moving.current = false }
  // Close up on a phone the usual copy turns to mush, so the biggest one takes its place once it's ready to show, and only while it's needed.
  const asked = useRef('')
  const sharpen = () => {
    const best = pic.sizes[pic.sizes.length - 1], k = goal.current.k
    const usual = bigEnough(pic); if (usual === best) return
    if (k < 1.2) { asked.current = ''; setSharp(''); return }
    if (fit().pw * k * devicePixelRatio < usual.w * 1.05 || asked.current === pic.id) return
    const id = asked.current = pic.id, e = new Image(); e.src = best.src
    e.decode().then(() => { if (asked.current === id) setSharp(id) }).catch(() => { if (asked.current === id) asked.current = '' })
  }
  const to = (g: View, slow = false) => { goal.current = hold(g); run(slow ? 620 : 220) }
  const zoomAt = (f: number, cx?: number, cy?: number) => {
    offLine()
    const { w, h, pw, ph } = fit(), g = goal.current, k = clamp(g.k * f, 1, most())
    const ox = (cx ?? w / 2) - w / 2, oy = (cy ?? h / 2) - h / 2
    to({ k, x: g.x + (ox / pw) * (1 / g.k - 1 / k), y: g.y + (oy / ph) * (1 / g.k - 1 / k) })
  }
  const first = useRef(true)
  const onLine = useRef(false) // still where "Go to the line" left it, so it stays there when the words below grow
  const [lit, setLit] = useState<'' | 'lit' | 'lit soon'>('') // the light on the line
  const offLine = () => { onLine.current = false; setLit('') }
  const whole = () => { offLine(); to({ k: 1, x: 0.5, y: 0.5 }, true) }
  // On a phone held upright a wide strip fits as an unreadable ribbon, so it opens close up, at its left end, ready to drag along.
  const ribbon = () => { const { w, h, ph, pw } = fit(); return !pic.zoom && !pic.calm && h > w * 0.7 && pw / ph > 2 && ph < h * 0.4 }
  const read = (): View => { const { h, ph } = fit(); return hold({ k: clamp((h * 0.62) / ph, 1, 2), x: 0, y: 0.5 }) }
  // Where the line is. On a phone held upright it comes in at least twice as close, from the line's left end. `null` when moving would hardly show.
  const aim = (): View | null => {
    if (!pic.zoom) return null
    if (pic.only) { const [x, y, zw, zh] = pic.only, { w, h, pw, ph } = fit(); return { k: Math.min(w / (zw * pw), h / (zh * ph)) * 0.9, x: x + zw / 2, y: y + zh / 2 } }
    const [x, y, zw, zh] = pic.zoom, { w, h, pw, ph } = fit(), k = Math.min(w / (zw * pw), h / (zh * ph)) * 0.86, near = Math.min(2, most())
    if (h > w * 0.7 && w < 700 && k < near) return { k: near, x: x + w / (pw * near) / 2, y: y + zh / 2 }
    return { k: Math.min(k, most()), x: x + zw / 2, y: y + zh / 2 }
  }
  const line = () => { const g = aim(); return g && (pic.only || g.k > 1.3) ? g : null }
  const part = () => { const g = line(); if (g) { to(g, true); onLine.current = true; if (!pic.calm) setLit('lit') } }

  // Before anything is drawn, so the small copy the page already had is there in the first frame. A picture the browser already has
  // can finish before this runs, so ask instead of waiting for a load that's been and gone.
  useLayoutEffect(() => {
    edges()
    const e = img.current, r = ribbon(), s = slip.current; slip.current = null
    // On a phone held upright a record opens at the line that matters, since the whole page is too small to read there.
    // In the showing with less motion it's there from the start too.
    const at = !pic.calm && (showing ? stillAll || !!pic.only : first.current && innerHeight > innerWidth && innerWidth < 700) ? line() : null; first.current = false
    setState(e?.complete && e.naturalWidth ? 'ok' : 'loading'); setLong(r); setMore(false); asked.current = ''; setSharp('')
    stopHere(); v.current = goal.current = at ? (pic.only ? at : hold(at)) : r ? read() : { k: 1, x: 0.5, y: 0.5 }; setClose(!!at || r); onLine.current = !!at; setLit(at ? 'lit soon' : ''); if (at || r) sharpen()
    crossing.current = !!s && !s.slide; paintAll()
    const c = cap.current; c?.closest('.viewer-words')?.scrollTo(0, 0); setCut(!!c && c.scrollHeight > c.clientHeight + 3)
    if (e !== img.current || !fly.current || (!s && was === null && !slide.current)) return
    slide.current?.stop(); slide.current = null; place(0, 0)
    if (!s) return
    const end = () => { slide.current = null; crossing.current = false; setWas(null) }
    if (s.slide) slide.current = settle(fly.current, [s.at + s.d * (stage.current!.clientWidth + GAP)], [0], [s.speed], ([x]) => ({ transform: moved(x, 0) }), end, 24)
    else for (const x of fly.current.children) { const now = Number((x as HTMLElement).dataset.n) === i; if (now || Number((x as HTMLElement).dataset.n) === was) { const a = x.animate({ opacity: now ? [0, 1] : [1, 0] }, { duration: stillAll ? STILL : now ? CALM : QUICK, easing: now ? ARRIVE : LEAVE, fill: now ? 'none' : 'forwards' }); if (now) a.onfinish = end } }
  }, [i])
  // On the big screen nobody is at the controls, so once the room has seen the whole page we move in to the words that matter.
  useEffect(() => { if (!showing || stillAll || !!pic.only || state !== 'ok' || !pic.zoom) return; const t = setTimeout(part, 2600); return () => clearTimeout(t) }, [showing, state, i])
  useEffect(() => { const o = new ResizeObserver(() => { if (!stage.current) return; edges(); goal.current = (onLine.current && aim()) ? (pic.only ? aim()! : hold(aim()!)) : hold(goal.current); v.current = { ...goal.current }; stopHere(); paintAll() }); o.observe(stage.current!); return () => { o.disconnect(); cancelAnimationFrame(raf.current) } }, [i])
  useEffect(() => {
    const s = stage.current!, fingers = new Map<number, [number, number]>(); let gap = 0, moved = 0, last = 0, from: [number, number] = [0, 0], alone = true, axis = '', base = 0, pace = new Pace()
    const stop = new AbortController(), o = { signal: stop.signal, passive: false }
    const xy = (e: PointerEvent): [number, number] => { const b = s.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] }
    s.addEventListener('wheel', (e) => { e.preventDefault(); const b = s.getBoundingClientRect(); zoomAt(Math.exp(-clamp(e.deltaY, -80, 80) * (e.ctrlKey ? 0.012 : 0.004)), e.clientX - b.left, e.clientY - b.top) }, o)
    const atFit = () => goal.current.k <= 1.05, letGo = (speed: [number, number]) => { axis = ''; base = 0; settleBack(speed) }
    s.addEventListener('pointerdown', (e) => {
      if (trip.current) return // still on its way in
      s.setPointerCapture(e.pointerId); fingers.set(e.pointerId, xy(e)); gap = 0
      if (moving.current) { stopHere(); goal.current = { ...v.current } } // caught where it is
      if (fingers.size === 1) { moved = 0; from = xy(e); alone = true; axis = ''; pace = new Pace(); pace.add(e); base = 0; if (slide.current) { base = slide.current.stop().x[0]; slide.current = null; place(base, 0) } }
      else { alone = false; if (axis || base) letGo([0, 0]) }
    }, o)
    s.addEventListener('pointermove', (e) => {
      const was = fingers.get(e.pointerId); if (!was) return
      const at = xy(e); moved += Math.hypot(at[0] - was[0], at[1] - was[1]); fingers.set(e.pointerId, at); pace.add(e)
      const { pw, ph } = fit(), g = goal.current
      if (fingers.size === 1 && alone && atFit() && !showing) {
        // With the whole picture in view it goes along with the finger: sideways to the next one, or down to put it away.
        const dx = at[0] - from[0], dy = at[1] - from[1]
        if (pic.calm) return
        if (!axis && Math.hypot(dx, dy) > 7) { axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; from = at; return }
        if (axis === 'x') { const x = base + dx, next = list[i - Math.sign(x)]; place(next && !next.calm ? x : x / 3, 0) }
        else if (axis === 'y') lift(dx, dy, from)
      }
      else if (fingers.size === 1) { if (moved < 5) return; if (onLine.current) offLine(); stopHere(); goal.current = hold({ k: g.k, x: g.x - (at[0] - was[0]) / (pw * g.k), y: g.y - (at[1] - was[1]) / (ph * g.k) }); v.current = { ...goal.current }; paint() }
      else if (fingers.size === 2) { const [a, b] = [...fingers.values()], now = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) { zoomAt(now / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); stopHere(); v.current = { ...goal.current }; paint() } gap = now }
    }, o)
    const up = (e: PointerEvent) => { if (!fingers.delete(e.pointerId)) return; gap = 0
      const [dx, dy] = [xy(e)[0] - from[0], xy(e)[1] - from[1]], lifted = e.type === 'pointerup', speed: [number, number] = lifted ? pace.speed(e) : [0, 0], ax = axis
      if (ax || base) {
        const next = i - Math.sign(dx), far = Math.abs(dx) > 45 ? dx * speed[0] > -100 : Math.abs(speed[0]) > 350 && dx * speed[0] > 0
        if (ax === 'x' && lifted && far && list[next]) { axis = ''; const x = drag.current.x; base = 0; return step(next - i, 'finger', x, speed[0]) }
        if (ax === 'y' && lifted && (dy > 90 ? speed[1] > -200 : dy > 15 && speed[1] > 500)) { axis = ''; thrown.current = speed; return onClose() }
        return letGo(speed)
      }
      // A calm picture doesn't follow the finger, but the swipe still counts.
      if (alone && !fingers.size && lifted && atFit() && pic.calm && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.6) { if (!showing) step(dx < 0 ? 1 : -1); return }
      // Close up, a drag glides on a little and stops at the edge.
      if (alone && !fingers.size && lifted && !atFit() && !still && moved > 8 && Math.hypot(...speed) > 150) { const { pw, ph } = fit(), g = goal.current; goal.current = hold({ k: g.k, x: g.x - (speed[0] * 0.11) / (pw * g.k), y: g.y - (speed[1] * 0.11) / (ph * g.k) }); return run(330) }
      if (moved < 8 && !fingers.size && lifted) { if (e.timeStamp - last < 320) { const [x, y] = xy(e); goal.current.k > 1.4 ? whole() : zoomAt(3, x, y); last = 0 } else last = e.timeStamp } }
    s.addEventListener('pointerup', up, o); s.addEventListener('pointercancel', up, o)
    return () => stop.abort()
  }, [i])

  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); if (goal.current.k > 1.05) whole(); else onClose(); return }
    const g = goal.current, s = 0.12 / g.k
    if (e.key === '+' || e.key === '=') zoomAt(1.5); else if (e.key === '-') zoomAt(1 / 1.5)
    else if (e.key.startsWith('Arrow')) {
      e.preventDefault()
      if (g.k <= 1.05 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return step(e.key === 'ArrowRight' ? 1 : -1)
      offLine(); to({ k: g.k, x: g.x + (e.key === 'ArrowRight' ? s : e.key === 'ArrowLeft' ? -s : 0), y: g.y + (e.key === 'ArrowDown' ? s : e.key === 'ArrowUp' ? -s : 0) })
    }
  }
  // Keys work wherever the focus is, even after a button that had it goes away.
  const keys = useRef(key); keys.current = key
  useEffect(() => { if (showing || leaving) return; const k = (e: KeyboardEvent) => keys.current(e); addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [showing, leaving])
  // ---- moving the picture as a whole
  const drag = useRef({ x: 0, y: 0, s: 1 })
  const slide = useRef<Moving | null>(null), trip = useRef<Moving | null>(null)
  const slip = useRef<{ d: number; at: number; speed: number; slide: boolean } | null>(null)
  const thrown = useRef<[number, number]>([0, 0]) // how fast it was going when it was let go to close
  const hidden = useRef<HTMLElement | null>(null) // the small one on the page, while the picture is the one in the air
  const moved = (x: number, y: number, s = 1) => `translate3d(${x}px,${y}px,0) scale(${s})`
  const place = (x: number, y: number, s = 1) => { drag.current = { x, y, s }; if (fly.current) fly.current.style.transform = x || y || s !== 1 ? moved(x, y, s) : '' }
  const loose = (on: boolean) => box.current?.toggleAttribute('data-loose', on) // free of its frame, with the page showing behind it
  const around = () => [box.current?.querySelector('.viewer-foot'), box.current?.querySelector('.viewer-x')] as (HTMLElement | null)[]
  const back = () => box.current?.querySelector<HTMLElement>('.viewer-back')
  const hide = (e: HTMLElement | null) => { if (hidden.current) hidden.current.style.opacity = ''; hidden.current = e; if (e) e.style.opacity = '0' }
  /** Pulled down, it gets smaller around the finger and the page comes through behind it. */
  const lift = (dx: number, dy: number, [cx, cy]: [number, number]) => {
    const h = stage.current!.clientHeight, y = dy < 0 ? -resist(-dy, 60) : dy, part = clamp(y / h, 0, 1), s = 1 - part * 0.35
    loose(true); place(dx * (y < 0 ? 0 : 1) + cx * (1 - s), y + cy * (1 - s), s)
    const b = back(); if (b) { b.getAnimations().forEach((a) => a.cancel()); b.style.opacity = String(1 - clamp(part * 1.7, 0, 0.9)) }
    for (const e of around()) if (e) { e.getAnimations().forEach((a) => a.cancel()); e.style.opacity = String(1 - clamp(y / 110, 0, 1)) }
  }
  const settleBack = (speed: [number, number]) => {
    const { x, y, s } = drag.current; place(0, 0); fade(back(), 1, CALM); around().forEach((e) => fade(e, 1, CALM))
    if (isStill()) return loose(false)
    slide.current = settle(fly.current!, [x, y, s * 1000], [0, 0, 1000], y ? [...speed, 0] : [speed[0], 0, 0], ([x, y, s]) => ({ transform: moved(x, y, s / 1000) }), () => { slide.current = null; loose(false); setWas(null) })
  }

  /** Where the picture is on the screen now, in the same eight numbers as its place on the page. */
  const here = (d = drag.current): number[] => {
    const S = stage.current!.getBoundingClientRect(), { w, h, pw, ph } = fit(), { k, x, y } = v.current
    const X = S.left + d.x + d.s * (w / 2 - x * pw * k), Y = S.top + d.y + d.s * (h / 2 + lower(k) - y * ph * k), W = pw * k * d.s, H = ph * k * d.s, room = 80 // past its edge, for the frame around a print
    return k > 1.05 ? [X, Y, W, Math.max(X, S.left), Math.max(Y, S.top), Math.min(X + W, S.right), Math.min(Y + H, S.bottom), 0] : [X, Y, W, X - room, Y - room, X + W + room, Y + H + room, 0]
  }
  /** Turns the eight numbers into a move of the whole layer. */
  const drawing = () => {
    const S = stage.current!.getBoundingClientRect(), f = here({ x: 0, y: 0, s: 1 }), fx = f[0] - S.left, fy = f[1] - S.top
    return ([x, y, w, l, t, r, b, round]: number[]) => { const s = w / f[2], tx = x - S.left - s * fx, ty = y - S.top - s * fy, at = (a: number, o: number) => (a - o) / s; return { transform: moved(tx, ty, s), clipPath: `inset(${at(t, S.top + ty)}px ${S.width - at(r, S.left + tx)}px ${S.height - at(b, S.top + ty)}px ${at(l, S.left + tx)}px round ${round / s}px)` } }
  }
  const comeIn = (from: { x: number[]; v: number[] } | null) => {
    const spot = isStill() ? null : spotOf(pic)
    if (box.current) box.current.style.opacity = ''
    if (!from && !spot) { for (const e of [back(), fly.current, ...around()]) e?.animate({ opacity: [0, 1] }, { duration: isStill() ? STILL : CALM, easing: ARRIVE }); return }
    hide(spot?.img ?? null); loose(true)
    const draw = drawing(); place(0, 0); fly.current!.style.clipPath = ''
    if (!from) { const b = back(); if (b) b.style.opacity = '0'; around().forEach((e) => e && (e.style.opacity = '0')) }
    fade(back(), 1, CALM); around().forEach((e) => fade(e, 1, CALM, from ? 0 : 90))
    trip.current = settle(fly.current!, from?.x ?? spot!.at, here(), from?.v ?? [], draw, () => { trip.current = null; hide(null); loose(false) })
  }
  const goBack = () => {
    const root = box.current!
    if (document.activeElement && root.contains(document.activeElement)) (document.activeElement as HTMLElement).blur() // so the page can have it back now
    stopHere(); fingersOff()
    const spot = isStill() ? null : spotOf(pic), [vx, vy] = thrown.current; thrown.current = [0, 0]
    if (!spot) { root.style.opacity = '0'; root.animate({ opacity: [1, 0] }, { duration: isStill() ? STILL : QUICK, easing: LEAVE }); return }
    const at = trip.current?.now() ?? { x: here(slide.current ? { x: slide.current.now().x[0], y: 0, s: 1 } : drag.current), v: [vx, vy, 0, vx, vy, vx, vy, 0] }
    trip.current?.stop(); slide.current?.stop(); slide.current = null; hide(spot.img); loose(true)
    const draw = drawing(), end = draw(spot.at) as { transform: string; clipPath: string }
    fly.current!.style.transform = end.transform; fly.current!.style.clipPath = end.clipPath; drag.current = { x: 0, y: 0, s: 1 }
    fade(back(), 0, 200); around().forEach((e) => fade(e, 0, QUICK))
    // It has 300 ms before it's taken away, so it's quicker than on the way in.
    trip.current = settle(fly.current!, at.x, spot.at, at.v, draw, () => { hide(null); root.style.opacity = '0' }, 28)
  }
  const fingersOff = () => { slip.current = null }
  const went = useRef(false)
  useLayoutEffect(() => {
    if (showing) return
    if (pic.calm) { box.current!.style.visibility = leaving ? 'hidden' : ''; went.current = leaving; return } // no animation at all, either way
    if (leaving) { went.current = true; goBack() }
    else { const from = went.current && trip.current ? trip.current.stop() : null; trip.current = null; went.current = false; comeIn(from) }
  }, [leaving])
  useLayoutEffect(() => () => { hide(null) }, [])

  /** To the next one or the one before. Under a finger it slides on from there. The keys simply show it. */
  const step = (d: number, by: 'finger' | 'button' | 'key' = 'key', at = 0, speed = 0) => {
    const n = clamp(i + d, 0, list.length - 1); if (n === i) return
    const quiet = by === 'key' || pic.calm || list[n].calm, now = slide.current?.now()
    slip.current = quiet ? null : { d, at: now?.x[0] ?? at, speed: now?.v[0] ?? speed, slide: !stillAll && (by === 'finger' || innerWidth <= 760) }
    if (quiet) place(0, 0)
    setWas(quiet ? null : i); setI(n)
  }
  const near = [i - 1, i, i + 1].filter((n) => list[n] && (n === i || n === was || (!pic.calm && !list[n].calm)))
  /** The rest of the page pales, and a warm band lies on the line. It's over the picture and never in it, so the ink is untouched. */
  const light = ([x, y, w, h]: [number, number, number, number]) => ({ '--l': `${x * 100}%`, '--t': `${y * 100}%`, '--r': `${(x + w) * 100}%`, '--b': `${(y + h) * 100}%`, '--w': `${w * 100}%`, '--h': `${h * 100}%`, '--k': String(Math.max(1, aim()?.k ?? 1)) })
  const piece = pic.only ? { clipPath: `inset(${pic.only[1] * 100}% ${(1 - pic.only[0] - pic.only[2]) * 100}% ${(1 - pic.only[1] - pic.only[3]) * 100}% ${pic.only[0] * 100}%)` } : {}
  const small = (p: Pic) => loaded(p.id)?.currentSrc || p.sizes[Math.min(1, p.sizes.length - 1)].src
  const frame = (p: Pic) => (capOf(p) && !p.calm && p.kind !== 'From the time' ? ' print' : '')
  return (
    <div class="viewer" ref={box} inert={leaving || undefined} role="dialog" aria-modal="true" aria-label={picName(pic)} onKeyDown={trapTab}>
      <div class="viewer-back" />
      <div class="viewer-stage" ref={stage}>
        <div class="viewer-fly" ref={fly}>
          {/* The small copy the page already has, at full size, until the big one is there. The ones on either side are ready for a swipe. */}
          {near.map((n) => (n !== i || state !== 'bad') && <img key={`small ${list[n].id}`} data-n={n} style={n === i ? piece : {}} class={`first${n === i ? ' now' : ''}${frame(list[n])}`} alt="" src={small(list[n])} draggable={false} onLoad={() => n === i && setSeen(pic.id)} />)}
          {was !== null && was !== i && list[was] && <img key={list[was].id} data-n={was} class="ok" alt="" src={bigEnough(list[was]).src} draggable={false} />}
          <img key={pic.id} data-n={i} ref={img} style={piece} class={`${state}${pic.calm ? ' calm' : ''}`} alt={altFor(pic)} src={(sharp === pic.id ? pic.sizes[pic.sizes.length - 1] : bigEnough(pic)).src} draggable={false} onLoad={() => { setState('ok'); paint() }} onError={() => setState('bad')} />
          {pic.zoom && !pic.calm && <div key={`light ${pic.id}`} data-n={i} class={`viewer-light ${lit}`} style={{ ...light(pic.zoom), ...piece }} aria-hidden="true"><i /><b /></div>}
        </div>
        {state === 'loading' && seen !== pic.id && <p class="viewer-say soon">Opening…</p>}
        {state === 'bad' && <p class="viewer-say">This picture didn’t load.</p>}
      </div>
      <div class="viewer-foot">
        <div class="viewer-words">
          <h2 ref={head} tabIndex={-1}>{close && !long && pic.reads ? `Reads: ${tidy(pic.reads)}` : picName(pic)}</h2>
          <div class={`viewer-cap${more ? ' all' : ''}`}><p ref={cap}>{!pic.calm && <b class="kind">{pic.kind}</b>}{pic.year && !picName(pic).includes(String(pic.year)) ? ` ${pic.about ? 'About ' : ''}${pic.year}.` : ''} {pic.title || pic.caption.length >= 60 ? tidy(pic.caption) : ''}</p>{cut && <button class="viewer-more" onClick={() => setMore(!more)} aria-expanded={more}>{more ? 'Less' : 'More'}</button>}</div>
          {pic.cut && <p class="viewer-cut">{tidy(pic.cut)}</p>}
          <p class="viewer-from">{pic.label && pic.label !== pic.kind && (['On record', 'Probably', 'Family story'].includes(pic.label) ? <Truth label={pic.label as Label} /> : <span class="truth t-unknown"><i aria-hidden="true" />{tidy(pic.label)}</span>)}{pic.source && (pic.url ? <a href={pic.url} target="_blank" rel="noreferrer">{tidy(pic.source)}</a> : <span>{tidy(pic.source)}</span>)}{pic.license && <a href={pic.license.url} target="_blank" rel="noreferrer">{pic.license.name}</a>}</p>
          {(pic.why || pic.missing) && <details><summary>How We Know</summary>{pic.why && <p>{tidy(pic.why)}</p>}{pic.missing && <p><b>We don’t know yet.</b> {tidy(pic.missing)}</p>}</details>}
        </div>
        <div class="viewer-acts">
          {/* One button that changes its words, so the keyboard doesn't lose its place when it's pressed. */}
          {(close || line()) && <button class="btn main" onClick={close ? whole : part}>{close ? 'Whole Page' : 'Read the Line'}</button>}
          <button class="icon-btn" onClick={() => zoomAt(1 / 1.6)} aria-label="Farther"><Icon name="minus" /></button>
          <button class="icon-btn" onClick={() => zoomAt(1.6)} aria-label="Closer"><Icon name="plus" /></button>
          {list.length > 1 && <><button class="icon-btn" onClick={() => step(-1, 'button')} disabled={i === 0} aria-label="Picture Before"><Icon name="back" /></button><button class="icon-btn" onClick={() => step(1, 'button')} disabled={i === list.length - 1} aria-label="Next Picture"><Icon name="next" /></button></>}
        </div>
      </div>
      <button class="btn viewer-x" onClick={onClose}><Icon name="close" />Close</button>
    </div>
  )
}
