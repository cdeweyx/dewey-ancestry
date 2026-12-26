import type { MapLoan } from '../view.ts'
import { clamp, ease, mix, REST, type Cam, type FilmStory, type Pic, type Stop } from './film.ts'
import { drawLines, wayOf } from './lines.ts'
import { windowScene } from './window.ts'

export interface Play { /** To the next stop, or the one before */ by(n: number): void; go(i: number, now?: boolean): void; stop(): void; /** Which stop it's on, or on its way to */ at(): number }
interface Options { film: FilmStory; stops: Stop[]; first: number; still: boolean; small: boolean; map: MapLoan | null; onStop(i: number): void; onRest(i: number): void }

/** Runs the film: the page scrolls, and everything on the screen is drawn from how far it has come. Nothing here has a clock of its own, so scrolling back plays it back. */
export function play(page: HTMLElement, box: HTMLElement, o: Options): Play {
  const { film, stops, still, small } = o, $ = <T extends HTMLElement>(q: string) => page.querySelector<T>(q)!, all = <T extends HTMLElement>(q: string) => [...page.querySelectorAll<T>(q)]
  const layers = all('[data-shot]'), words = all('[data-stop]'), side = $('.su-x-side'), dark = $('.su-x-veil.is-dark'), light = $('.su-x-veil.is-light'), lines = $<HTMLCanvasElement>('.su-x-lines'), dusk = $('.su-x-dusk'), stills = all<HTMLImageElement>('.su-x-still')
  const end = stops[stops.length - 1], total = end.from + end.long, starts = film.shots.map((_, k) => stops.find((s) => s.shot === k)!.from), red = getComputedStyle(lines).color, face = getComputedStyle(page).getPropertyValue('--dw-sans').trim() || 'sans-serif'
  let W = 0, H = 0, tall: number[] = [], y = -1, raf = 0, at = -1, asked: number | null = null, rested = 0, gone = false, ghosted = -1, called = false
  const restOf = (i: number) => (i <= 0 ? 0 : i === stops.length - 1 ? total : stops[i].from + stops[i].long * REST)
  const indexAt = (v: number) => { let i = stops.length - 1; while (i && stops[i].from > v + 1e-6) i--; return i }
  const scenes = film.shots.map((s, k) => (s.kind === 'window' ? windowScene(layers[k].querySelector('canvas')!, layers[k].querySelector('img')!, s.says.map((x) => x.cue ?? 'day')) : null))
  // Where the map is looked at from at each stop. Between two shots of it, it flies.
  const camOf = (i: number): Cam | null => { const s = stops[i] && film.shots[stops[i].shot]; if (!s || s.kind !== 'map') return null; for (let n = stops[i].say; n >= 0; n--) { const c = s.says[n].cam; if (c) return small && c.small ? { ...c, ...c.small } : c } return null }
  const drawnAt = film.lines.map((l) => stops.findIndex((s) => film.shots[s.shot].says[s.say].draw?.includes(l.id)))

  const size = () => {
    W = box.clientWidth; H = box.clientHeight
    page.style.setProperty('--su-w', `${W}px`); page.style.setProperty('--su-h', `${H}px`); page.style.setProperty('--su-all', `${(total + 1) * H}px`)
    tall = words.map((w) => w.offsetHeight); y = -1
  }

  function paper(layer: HTMLElement, i: number, f: number) {
    const s = film.shots[stops[i].shot], n = stops[i].say, pic = film.pics[s.pic!], frame = layer.querySelector<HTMLElement>('.su-x-print')!, img = layer.querySelector<HTMLElement>('.su-x-sheet')!, w = frame.clientWidth, room = layer.querySelector<HTMLElement>('.su-x-frame')!.clientHeight - 34
    const boxAt = (k: number) => { for (; k >= 0; k--) if (s.says[k].look) return s.says[k].look!; return [0, 0, 1, 1] }, a = boxAt(n - 1 < 0 ? n : n - 1), b = boxAt(n), t = ease(f, 0, .55)
    const [bx, by, bw, bh] = a.map((v, k) => mix(v, b[k], t)), k = Math.min(w / (bw * pic.w), room / (bh * pic.h)) * (1 + .02 * f), iw = pic.w * k, ih = pic.h * k, h = Math.min(room, ih)
    const place = (c: number, img: number, room: number) => (img <= room ? (room - img) / 2 : clamp(room / 2 - c * img, room - img, 0))
    frame.style.height = `${h}px`; img.style.width = `${pic.w}px`; img.style.height = `${pic.h}px`; img.style.transform = `translate(${place(bx + bw / 2, iw, w)}px,${place(by + bh / 2, ih, h)}px) scale(${k})`
    for (const m of layer.querySelectorAll<HTMLElement>('[data-mark]')) { const [on, nth] = m.dataset.mark!.split(' ').map(Number); m.style.transform = `scaleX(${on > n ? 0 : on < n ? 1 : ease(f, .26 + nth * .12, .46 + nth * .12)})`; m.style.opacity = on < n ? '.45' : '1' }
  }
  function photo(layer: HTMLElement, i: number, f: number, whole: number) {
    const s = film.shots[stops[i].shot], n = stops[i].say, img = layer.querySelector<HTMLElement>('.su-x-photo-in')!; img.style.transform = `scale(${s.tree ? 1 + .03 * whole : 1.14 - .1 * ease(whole)})`
    if (!s.tree) return
    // Without a line that brings the names in, they're there from the start. A line can hold some of them back.
    const from = s.says.findIndex((x) => x.cue === 'tree'), a = s.says[n - 1]?.lit, b = s.says[n].lit, turn = ease(f, .12, .5), dim = (names: string) => mix(!a || names.split(' ').some((x) => a.includes(x)) ? 1 : .16, !b || names.split(' ').some((x) => b.includes(x)) ? 1 : .16, turn)
    layer.querySelectorAll<HTMLElement>('[data-names]').forEach((p) => { p.style.setProperty('--on', String(dim(p.dataset.names!))) })
    layer.querySelectorAll<SVGPathElement>('.su-x-tree path').forEach((p, k) => { p.style.clipPath = `inset(-10% -100% ${100 - 100 * (n > from ? 1 : n < from ? 0 : ease(f, .06 + (k >> 1) * .24, .3 + (k >> 1) * .24))}% -100%)` })
    layer.querySelectorAll<SVGPathElement>('.su-x-drop path').forEach((p, k) => { p.style.clipPath = `inset(-10% -100% ${100 - 100 * (n > from ? 1 : n < from ? 0 : ease(f, .26 + k * .24, .36 + k * .24))}% -100%)` })
    layer.querySelectorAll<HTMLElement>('.su-x-last').forEach((p, k) => { p.style.opacity = String(n > from ? 1 : n < from ? 0 : ease(f, .2 + (k >> 1) * .24, .34 + (k >> 1) * .24)) })
  }

  function draw(v: number) {
    const i = indexAt(v), stop = stops[i], f = clamp((v - stop.from) / stop.long), k = stop.shot, shot = film.shots[k], last = i === stops.length - 1
    // The words: one line at a time, and each fades where it stands. Nothing here moves against the scroll: a phone tells the page a frame late, so it would shake.
    words.forEach((w, n) => {
      const on = n === i ? (i ? ease(f, .1, .26) : 1) * (last ? 1 : 1 - ease(f, .9, .985)) : 0
      if (w.style.opacity !== String(on)) { w.style.opacity = String(on); w.toggleAttribute('data-on', on > .5); }
    })
    const was = stops[i - 1], same = was && was.side === stop.side && was.where === stop.where, text = `${stop.side}\n${stop.where}`
    if (side.dataset.says !== text) { side.dataset.says = text; side.replaceChildren(...[stop.side, stop.where].filter(Boolean).map((x, n) => { const e = document.createElement(n || !stop.side ? 'span' : 'b'); e.textContent = x; return e })) }
    const next = stops[i + 1], stays = next && next.side === stop.side && next.where === stop.where
    side.style.opacity = String((same || !i ? 1 : ease(f, .08, .24)) * (stays || last ? 1 : 1 - ease(f, .9, .985)))
    side.style.transform = `translateY(${-(same ? mix(tall[i - 1], tall[i], ease(f, 0, .24)) : tall[i])}px)`
    // The pictures. A shot comes in over the one before it, except the map, which lies under all of them, so there the one before goes.
    const FADE = .16, seen = film.shots.map((s, n) => {
      if (s.kind === 'map') return n === k || (n === k + 1 && v > (starts[n] ?? 0) - FADE) || (n === k - 1 && v < starts[k] + FADE) ? 1 : 0
      const from = starts[n], to = starts[n + 1] ?? Infinity, under = film.shots[n + 1]?.kind === 'map'
      return (n ? ease(v, from - FADE, from + FADE) : 1) * (under ? 1 - ease(v, to - FADE, to + FADE) : v > to + FADE ? 0 : 1)
    })
    layers.forEach((l, n) => {
      const on = seen[n]; if (l.style.opacity !== String(on)) { l.style.opacity = String(on); l.style.visibility = on ? 'visible' : 'hidden' }
      if (!on || film.shots[n].kind === 'map') return
      const j = clamp(i, stops.findIndex((s) => s.shot === n), stops.findLastIndex((s) => s.shot === n)), g = n === k ? f : n < k ? 1 : 0, whole = clamp((v - starts[n]) / ((starts[n + 1] ?? total) - starts[n]))
      if (scenes[n]) scenes[n]!(stops[j].say + Math.min(.9999, g), W, H, small); else if (film.shots[n].kind === 'paper') paper(l, j, g); else photo(l, j, g, whole)
    })
    const near = k + (f > .5 && stops[i + 1] && stops[i + 1].shot !== k ? 1 : 0), tone = (n: number) => (film.shots[n]?.tone === 'dark' ? 1 : 0), into = was && was.shot !== k ? ease(v, stop.from - FADE, stop.from + FADE) : 1, ahead = next && next.shot !== k ? ease(v, next.from - FADE, next.from + FADE) : 0
    const night = mix(mix(tone(was?.shot ?? k), tone(k), into), tone(near), ahead); page.toggleAttribute('data-dark', tone(k) > .5); dark.style.opacity = String(night); light.style.opacity = String(1 - night)
    // The map
    const maps = film.shots.some((s, n) => s.kind === 'map' && seen[n]), soon = maps || film.shots[k + 1]?.kind === 'map'
    // Opening the map stops everything for a moment on a phone, so it waits until nothing has moved for a while. Until then a picture of it stands in.
    if (called) o.map?.hold(soon ? 2 : 1)
    lines.style.visibility = maps ? 'visible' : 'hidden'
    if (maps) {
      const here = camOf(i) ?? (camOf(i + 1) || camOf(i - 1))!, before = shot.kind === 'map' && shot.says[stop.say].from || camOf(i - 1) || here, t = ease(f, 0, .6), late = camOf(i) ? f : v < stop.from + .5 ? 1 : 0, cam = { x: mix(before.x, here.x, t), z: mix(before.z, here.z, t), d: Math.exp(mix(Math.log(before.d), Math.log(here.d), t)) * (1 - .035 * late) }
      const fly = still ? null : o.map?.now() ?? null, cue = film.shots[k].kind === 'map' ? shot.says[stop.say].cue : undefined, old = was && film.shots[was.shot].kind === 'map' ? film.shots[was.shot].says[was.say].cue : undefined, on = (c?: string) => (c === 'night' ? 1 : 0)
      dusk.style.opacity = String(.62 * mix(on(old), on(cue), ease(f, 0, .4)))
      if (fly) { fly.setView({ x: cam.x, z: cam.z, d: cam.d, sel: null }); const g = cue === 'family' ? 0 : 1; if (g !== ghosted) fly.ghost(ghosted = g) } else ghosted = -1
      // Until the map is here, or without one, it's a picture of the same place, with the lines where they'd be in it.
      const holds = film.shots[k].kind === 'map' ? k : film.shots[k + 1]?.kind === 'map' ? k + 1 : k - 1, set = film.shots[holds].stills ?? [], name = set[Math.min(set.length - 1, holds === k ? stop.say : 0)]
      let shown: Pic | undefined
      for (const e of stills) { const mine = !fly && e.dataset.still === `${name}${small ? '-small' : ''}`; e.style.opacity = mine ? '1' : '0'; if (mine) shown = film.pics[e.dataset.still!] }
      const fit = shown ? Math.max(W / shown.w, H / shown.h) : 1, ways = (shown as { ways?: Record<string, [number, number][]> } | undefined)?.ways
      drawLines(lines, W, H, small, film.lines.map((l, n) => {
        const d = drawnAt[n], s = d < 0 ? null : stops[d], far = !s || i < d ? 0 : i > d ? 1 : ease(f, .06, .6), lit = (j: number) => { const x = stops[j] && film.shots[stops[j].shot].kind === 'map' ? film.shots[stops[j].shot].says[stops[j].say] : null; return x && (x.draw?.includes(l.id) || x.bright?.includes(l.id)) ? 1 : .12 }
        const points = !far ? [] : fly ? wayOf(l).map(([x, z]) => { const p = fly.proj(x, .05, z); return p && p[2] > 0 ? [p[0], p[1]] as [number, number] : null }) : (ways?.[l.id] ?? []).map(([a, b]): [number, number] => [(a * shown!.w - shown!.w / 2) * fit + W / 2, (b * shown!.h - shown!.h / 2) * fit + H / 2])
        return { points, far: points.length ? far : 0, bright: mix(i === d ? 1 : lit(i - 1), lit(i), ease(f, 0, .35)), ends: l.ends }
      }), red, face)
      lines.style.opacity = String(film.shots[k].kind === 'map' ? 1 : seen[holds] ? (k < holds ? ahead : 1 - into) : 0)
    } else dusk.style.opacity = '0'
    if (i !== at) { at = i; o.onStop(i) }
  }

  // It follows the scrolling a little behind, so a wheel's clicks run together.
  const goal = () => clamp(box.scrollTop / H, 0, total)
  let quiet = 0
  const tick = () => {
    raf = 0; if (gone) return
    let to = goal(); if (still) to = restOf(indexAt(to))
    const v = y < 0 || still ? to : Math.abs(to - y) < .0006 ? to : y + (to - y) * (tween ? .34 : .2)
    if (v !== y || waits()) { y = v; draw(v) }
    if (y !== goal() && !still || waits()) wake()
    else { clearTimeout(rested); rested = window.setTimeout(() => { o.onRest(indexAt(y)); if (o.map && !called) rested = window.setTimeout(() => { called = true; o.map!.hold(1); y = -1; wake() }, 700) }, 160) }
  }
  /** The map or a picture isn't here yet, so it looks again. */
  const waits = () => { if (still || !o.map || !called) return false; const v = Math.max(0, y), k = stops[indexAt(v)].shot, on = film.shots[k].kind === 'map' || film.shots[k + 1]?.kind === 'map' && v > starts[k + 1] - .4; if (!on) return false; if (o.map.now()) return quiet++ < 8; quiet = 0; return !document.hidden }
  const wake = () => { clearTimeout(rested); raf ||= requestAnimationFrame(tick) }

  // A key or the button plays to the next stop at the film's own pace. Scrolling takes over at once.
  let tween = 0
  const halt = () => { cancelAnimationFrame(tween); tween = 0; asked = null }
  const go = (i: number, now = false) => {
    cancelAnimationFrame(tween); tween = 0; i = clamp(i, 0, stops.length - 1); const a = box.scrollTop, b = restOf(i) * H
    if (now || still || Math.abs(b - a) > H * 6) { asked = null; box.scrollTop = b; if (now) y = -1; return wake() }
    asked = i; const t0 = performance.now(), ms = clamp(Math.abs(b - a) / H * 1500, 350, 3400)
    const step = () => { const t = clamp((performance.now() - t0) / ms); box.scrollTop = a + (b - a) * (t * t * (3 - 2 * t)); wake(); if (t < 1) tween = requestAnimationFrame(step); else halt() }
    step()
  }
  const now = () => asked ?? indexAt(goal() + 1e-4), scrolled = () => wake()
  size(); box.scrollTop = restOf(o.first) * H; wake()
  const watch = new ResizeObserver(() => { const i = now(), had = H, part = goal(); size(); if (had && had !== H) box.scrollTop = (asked === null ? part : restOf(i)) * H; wake() }); watch.observe(box)
  box.addEventListener('scroll', scrolled, { passive: true }); for (const e of ['wheel', 'touchstart', 'pointerdown'] as const) box.addEventListener(e, halt, { passive: true })
  for (const img of all<HTMLImageElement>('img')) if (!img.complete) img.addEventListener('load', () => { y = -1; wake() }, { once: true })
  document.fonts?.ready.then(() => { if (!gone) { size(); wake() } })
  return { by: (n) => go(now() + n), go, at: now, stop() { gone = true; halt(); cancelAnimationFrame(raf); clearTimeout(rested); watch.disconnect(); box.removeEventListener('scroll', scrolled); for (const e of ['wheel', 'touchstart', 'pointerdown'] as const) box.removeEventListener(e, halt) } }
}
