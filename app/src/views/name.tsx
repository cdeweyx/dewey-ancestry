import { useEffect, useRef, useState } from 'preact/hooks'
import { isDrawn, nearestSea, seaIn } from './sea.ts'
import { Case } from '../ui/case.tsx'

/** The last piece of map somebody saw, for the name to unfold. For this visit only. */
let seen: string | null = null
const W = 416, H = 80
const told = new Set<() => void>()
/**
 * Takes a strip of the map as it's drawn now, from a part with nobody's face in it: a face is never folded. It's read in the frame
 * it's drawn in, since the picture is gone after that. With nothing to take, the last one stays.
 * Pale land gets lost on pale land, so of the free spots it takes the one nearest to 60% sea.
 */
export function takeStrip(canvas: HTMLCanvasElement | null) {
  // A map that isn't moving isn't being drawn either. This asks it for one more frame, and this comes right after it.
  canvas?.dispatchEvent(new PointerEvent('pointermove', { clientX: -99, clientY: -99, pointerType: 'mouse' }))
  // A map at rest draws only every other frame or so, and an undrawn one reads as blank, so this tries a few in a row.
  let left = 10
  const look = () => {
    try {
      const people = ((globalThis as any).__flight?.people ?? []) as { sx: number; sy: number; r0?: number; sr?: number }[]
      if (!canvas?.width || !canvas.clientWidth) return
      const k = canvas.width / canvas.clientWidth, near = people.filter((p) => (p.r0 || p.sr || 0) > 8)
      // A phone full of faces may have no room for a whole strip, so then it takes a smaller piece, a little closer to them.
      const spotsFor = ([w, h, far, more]: number[]) => {
        const free = (x: number, y: number) => near.every((p) => { const dx = Math.max(x - p.sx, 0, p.sx - x - w), dy = Math.max(y - p.sy, 0, p.sy - y - h); return Math.hypot(dx, dy) > (p.r0 || p.sr || 0) * far + more })
        return [.42, .5, .34, .6, .7, .26, .8, .18].flatMap((y) => [.4, .55, .25, .7, .1].map((x) => [x * canvas.clientWidth, y * canvas.parentElement!.clientHeight])).filter(([x, y]) => x + w < canvas.clientWidth && free(x, y))
      }
      let w = W / 2, h = H / 2, spots = spotsFor([w, h, 1.5, 30])
      if (!spots.length) { w = W / 4; h = H / 4; spots = spotsFor([w, h, 1.2, 10]) }
      const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = W; c.height = H
      // The whole map, small, read once: how much of each spot is sea.
      const s = document.createElement('canvas'), t = s.getContext('2d')!, n = 144 / canvas.clientWidth; s.width = 144; s.height = Math.max(1, Math.round(canvas.clientHeight * n)); t.drawImage(canvas, 0, 0, s.width, s.height)
      const at = spots[nearestSea(spots.map(([x, y]) => seaIn(t.getImageData(Math.round(x * n), Math.round(y * n), Math.max(1, Math.round(w * n)), Math.max(1, Math.round(h * n))).data)))]
      if (at) g.drawImage(canvas, at[0] * k, at[1] * k, w * k, h * k, 0, 0, W, H)
      if (at && isDrawn(g.getImageData(W / 2, H / 2, 1, 1).data)) { seen = c.toDataURL('image/jpeg', .8); told.forEach((f) => f()) }
      else if (--left) requestAnimationFrame(look)
    } catch { /* the last one, or plain paper */ }
  }
  requestAnimationFrame(look)
}

/** Takes one strip soon after the map has settled, so the name has a real piece of it even when it's first pressed from another view. `on` is only while the map
 * is awake, and coming back to it starts over. It tries for 8 seconds, since the map can take 5 to wake. */
export function useStrip(canvas: { current: HTMLCanvasElement | null }, on: boolean) {
  useEffect(() => {
    if (!on || seen) return
    let n = 0; const t = setInterval(() => { if (seen || n++ > 20) return clearInterval(t); takeStrip(canvas.current) }, 400)
    return () => clearInterval(t)
  }, [on])
}

/** The name, the same in every view: a cloth case with a folded map in it. Pressing it goes home at once, and the map comes out and folds away meanwhile. */
export function Name({ title, local, dim, inert, onHome, look }: { title: string; local?: boolean; dim: boolean; inert: boolean; onHome(): void; look(): void }) {
  const [out, setOut] = useState(0), [strip, setStrip] = useState(seen), t = useRef(0)
  useEffect(() => { const f = () => setStrip(seen); told.add(f); f(); return () => { told.delete(f); clearTimeout(t.current) } }, [])
  const press = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return
    e.preventDefault(); look(); setOut((n) => n + 1); clearTimeout(t.current); t.current = window.setTimeout(() => setOut(0), 1000); onHome()
  }
  // Each fold holds the next, so they stay joined while they open one after another.
  const fold = (i: number) => <i class="name-fold" style={{ '--i': i }}>{i < 3 && fold(i + 1)}</i>
  return (
    <a class={`dw name${out ? ' is-out' : ''}${dim ? ' is-dim' : ''}`} href="#/" aria-label={`${title}, ${local ? 'Overview' : 'see everyone'}`} inert={inert || undefined} onPointerEnter={look} onFocus={look} onClick={press}>
      <span class="name-map" key={out} style={strip ? { '--strip': `url(${strip})` } : undefined} aria-hidden="true">{fold(0)}</span>
      <Case title={title} />
    </a>
  )
}
