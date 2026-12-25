import { useEffect, useRef, useState } from 'preact/hooks'
import { Case } from '../ui/case.tsx'

/** The last piece of map somebody saw, for the name to unfold. For this visit only. */
let seen: string | null = null
const W = 416, H = 80
/**
 * Takes a strip of the map as it's drawn now, from a part with nobody's face in it: a face is never folded. It's read in the frame
 * it's drawn in, since the picture is gone after that. With nothing to take, the last one stays.
 */
export function takeStrip(canvas: HTMLCanvasElement | null) {
  requestAnimationFrame(() => {
    try {
      const people = ((globalThis as any).__flight?.people ?? []) as { sx: number; sy: number; r0?: number; sr?: number }[]
      if (!canvas?.width || !canvas.clientWidth) return
      const k = canvas.width / canvas.clientWidth, w = W / 2, h = H / 2, near = people.filter((p) => (p.r0 || p.sr || 0) > 8)
      const free = (x: number, y: number) => near.every((p) => { const r = (p.r0 || p.sr || 0) * 1.5 + 24, dx = Math.max(x - p.sx, 0, p.sx - x - w), dy = Math.max(y - p.sy, 0, p.sy - y - h); return Math.hypot(dx, dy) > 2 * r })
      const spots = [.42, .5, .34, .6, .7, .26].flatMap((y) => [.4, .55, .25, .7, .1].map((x) => [x * canvas.clientWidth, y * canvas.clientHeight])), at = spots.find(([x, y]) => x + w < canvas.clientWidth && free(x, y))
      if (!at) return
      const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = W; c.height = H
      g.drawImage(canvas, at[0] * k, at[1] * k, w * k, h * k, 0, 0, W, H)
      if (g.getImageData(W / 2, H / 2, 1, 1).data[3] === 255) seen = c.toDataURL('image/jpeg', .8)
    } catch { /* the last one, or plain paper */ }
  })
}

/** Takes one strip soon after the map has settled, so the name has a real piece of it even when it's first pressed from another view. */
export function useStrip(canvas: { current: HTMLCanvasElement | null }, on: boolean) {
  useEffect(() => {
    if (!on || seen) return
    let n = 0; const t = setInterval(() => { if (seen || n++ > 8) return clearInterval(t); takeStrip(canvas.current) }, 400)
    return () => clearInterval(t)
  }, [on])
}

/** The name, the same in every view: a cloth case with a folded map in it. Pressing it goes home at once, and the map comes out and folds away meanwhile. */
export function Name({ title, dim, inert, onHome, look }: { title: string; dim: boolean; inert: boolean; onHome(): void; look(): void }) {
  const [out, setOut] = useState(0), [strip, setStrip] = useState(seen), t = useRef(0)
  const peek = () => { look(); requestAnimationFrame(() => requestAnimationFrame(() => setStrip(seen))) }
  useEffect(() => () => clearTimeout(t.current), [])
  const press = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return
    e.preventDefault(); peek(); setOut((n) => n + 1); clearTimeout(t.current); t.current = window.setTimeout(() => setOut(0), 1000); onHome()
  }
  // Each fold holds the next, so they stay joined while they open one after another.
  const fold = (i: number) => <i class="name-fold" style={{ '--i': i }}>{i < 3 && fold(i + 1)}</i>
  return (
    <a class={`dw name${out ? ' is-out' : ''}${dim ? ' is-dim' : ''}`} href="#/" aria-label={`${title}, see everyone`} inert={inert || undefined} onPointerEnter={peek} onFocus={peek} onClick={press}>
      <span class="name-map" key={out} style={strip ? { '--strip': `url(${strip})` } : undefined} aria-hidden="true">{fold(0)}</span>
      <Case title={title} />
    </a>
  )
}
