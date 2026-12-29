import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Picture } from '../../data/types.ts'
import { tidy } from '../../ui/bits.tsx'
import { Icon } from '../../ui/icons.tsx'
import { Unsure } from '../../ui/unsure.tsx'
import type { ViewProps } from '../view.ts'
import { pathTo, stopAt, stopsOf, type FilmStory, type Pic, type Shot } from './film.ts'
import { play, type Play } from './play.ts'
import { piecesOf } from './story.ts'
import './summary.css'
import './film.css'

const FORWARD = ['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'], BACK = ['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace']
const setOf = (p: Pic) => ({ src: p.sizes[Math.min(1, p.sizes.length - 1)].src, srcset: p.sizes.map((s) => `${s.src} ${s.w}w`).join(', ') })
/** Words with the names in them as links to those people. */
const Words = ({ t, onPerson }: { t: string; onPerson: ((id: string) => void) | null }) => <>{piecesOf(tidy(t)).map((x) => (typeof x === 'string' ? x : onPerson ? <a href={`#/summary?person=${x.id}`} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return; e.preventDefault(); onPerson(x.id) }}>{x.name}</a> : x.name))}</>

/** Where the Story was left: its address then, and how many screens down it was. For this visit only. */
let left: { at: string; y: number } | null = null

/** Four families, told once from start to end: one line at a time, with a picture that moves as far as the page has been scrolled. */
export function Film(props: ViewProps & { film: FilmStory }) {
  const { f, film, heading, path, setPath, openPerson, openPicture, small, still, person, inset, start, map } = props
  const page = useRef<HTMLDivElement>(null), run = useRef<Play | null>(null), stops = useMemo(() => stopsOf(film), [film]), asked = stopAt(path, film, stops), n = stops.length
  const [at, setAt] = useState(asked), [full, setFull] = useState(false), [rest, setRest] = useState(false), box = () => page.current!.closest<HTMLElement>('.v-summary')!
  const live = useRef({ setPath, path, person, openPerson }); live.current = { setPath, path, person, openPerson }
  const own = useRef(asked), title = useRef<HTMLHeadingElement>(null), lent = useRef(map); lent.current = map
  // What's near comes first, and the rest once that's on the screen, so nothing comes late to its own line and nothing holds up the first one.
  useEffect(() => { const t = setTimeout(() => setRest(true), 900); return () => clearTimeout(t) }, [])
  useEffect(() => () => lent.current?.hold(0), [])
  useLayoutEffect(() => {
    const p = play(page.current!, box(), { film, stops, first: own.current, still, small, map: still || small ? null : { hold: (x) => lent.current?.hold(x), now: () => lent.current?.now() ?? null }, onStop: setAt,
      onRest(i) { own.current = i; if (stopAt(live.current.path, film, stops) !== i) live.current.setPath(pathTo(film, stops, i), 'replace') } })
    // Started again for Full Screen, it goes on from the line that's there, even while the page is still settling from a scroll
    run.current = p; return () => { own.current = p.at(); p.stop(); run.current = null }
  }, [film, still, small, full])
  // A link to a line opens there, and the lit word goes back to the first.
  const seen = useRef({ start })
  useLayoutEffect(() => { if (asked === own.current && seen.current.start === start) return; seen.current = { start }; own.current = asked; queueMicrotask(() => run.current?.go(asked, true)) }, [asked, start])
  // Opened again, it's drawn at once, and then the frame puts it at the top, since it keeps no place for an address that changed without another scroll. So right after the frame it goes to
  // where it was left. An address it wasn't left at goes to its own line.
  useLayoutEffect(() => {
    const b = box(), now = () => live.current.path.join('/'), was = left, keep = () => { left = { at: now(), y: b.scrollTop / b.clientHeight } }
    queueMicrotask(() => { if (was?.at === now()) b.scrollTop = was.y * b.clientHeight; else run.current?.go(own.current, true) })
    b.addEventListener('scroll', keep, { passive: true }); return () => { b.removeEventListener('scroll', keep); if (left) left.at = now() }
  }, [])
  useLayoutEffect(() => { if (heading && typeof heading === 'object') heading.current = title.current }, [])
  useLayoutEffect(() => { const b = box(); b.style.setProperty('--su-aside', `${small ? 0 : inset.right}px`); return () => { b.style.removeProperty('--su-aside') } }, [inset.right, small])

  const leave = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); setFull(false) }
  const enter = () => { const on = () => setFull(true); (document.documentElement.requestFullscreen?.() ?? Promise.resolve()).then(on, on) }
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const on = e.target as HTMLElement, d = run.current
      if (!d || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || live.current.person || on.closest?.('input, textarea, dialog, [inert]') || page.current!.closest('[inert]')) return
      if ((e.key === ' ' || e.key === 'Enter') && on.closest?.('a, button') || (e.key === 'Enter' || e.key === 'Backspace') && !full) return
      const by = FORWARD.includes(e.key) && !(e.key === ' ' && e.shiftKey) ? 1 : BACK.includes(e.key) || e.key === ' ' ? -1 : 0
      if (by) { e.preventDefault(); if (!e.repeat) d.by(by) } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); d.go(e.key === 'Home' ? 0 : n - 1, true) } else if (e.key === 'Escape' && full) { e.preventDefault(); leave() }
    }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [full, n])
  useEffect(() => {
    if (!full) return
    const was = !!document.fullscreenElement, out = () => { if (was && !document.fullscreenElement) setFull(false) }
    let lock: { release(): Promise<void> } | null = null, gone = false
    const wake = () => { if (!document.hidden) (navigator as any).wakeLock?.request('screen').then((l: any) => { if (gone) l.release(); else lock = l }, () => {}) }
    wake(); document.addEventListener('fullscreenchange', out); document.addEventListener('visibilitychange', wake); page.current?.querySelector<HTMLElement>('.su-keys')?.focus({ preventScroll: true })
    return () => { gone = true; document.removeEventListener('fullscreenchange', out); document.removeEventListener('visibilitychange', wake); lock?.release().catch(() => {}); page.current?.querySelector<HTMLElement>('.su-present')?.focus({ preventScroll: true }) }
  }, [full])

  const whole = useMemo(() => { const m = new Map<string, Picture>(); for (const p of [...f.people, ...f.beside]) for (const x of p.pictures) if (!m.has(x.id)) m.set(x.id, x); return m }, [f])
  // Pictures come a few shots ahead of the one that's on, and stay once they're here. A computer has the map itself, so it only asks for the pictures of it that are next.
  const got = useRef(new Set<string>()), ask = (key: string, k: number, ahead: number) => { const on = got.current; if (Math.abs(k - now.shot) < 2 || rest && k > now.shot && k - now.shot <= ahead) on.add(key); return on.has(key) }
  const now = stops[at] ?? stops[0], near = (k: number) => ask(String(k), k, 9), shot = film.shots[now.shot], opens = shot.pic && film.pics[shot.pic].id ? whole.get(film.pics[shot.pic].id!) : undefined
  const maps = [...new Set(film.shots.flatMap((s) => s.stills ?? []))].map((x) => (small ? `${x}-small` : x)).filter((x) => film.pics[x])

  return (
    <div class="su-page su-x-film dw" ref={page} data-small={small} data-fits="true" data-still={still || undefined} data-cover={full || undefined} onFocusCapture={(e) => { const s = (e.target as HTMLElement).closest<HTMLElement>('[data-stop]'); if (s && !s.hasAttribute('data-on')) run.current?.go(Number(s.dataset.stop), true) }}>
      <div class="su-x-stage">
        {maps.map((x) => <img key={x} class="su-x-still" data-still={x} src={film.shots.some((s, k) => s.stills?.includes(x.replace(/-small$/, '')) && ask(x, k, small || still ? 9 : 1)) ? setOf(film.pics[x]).src : undefined} alt="" />)}
        <i class="su-x-dusk" /><canvas class="su-x-lines" aria-hidden="true" />
        <i class="su-x-veil is-dark" /><i class="su-x-veil is-light" />
        {film.shots.map((s, k) => <Layer key={s.at} s={s} k={k} film={film} near={near(k)} small={small} />)}
        <h1 class="sr" ref={title} tabIndex={-1}>{tidy(film.title)}</h1>
        <p class="su-x-side" aria-hidden="true" />
        <div class="su-x-said">{film.shots.map((s, k) => (
          <section key={s.at} aria-label={[stops.find((x) => x.shot === k)!.side, stops.find((x) => x.shot === k)!.where].filter(Boolean).join(', ') || undefined}>
            {s.says.map((x, j) => <p key={j} data-stop={stops.findIndex((t) => t.shot === k && t.say === j)} class={`su-x-line${x.big ? ' is-big' : ''}`}><Words t={x.t} onPerson={full ? null : (id) => live.current.openPerson(id)} />{x.unsure && <Unsure why={x.unsure} />}</p>)}
          </section>))}</div>
        {!full && <button class="su-next dw-glass" aria-label={`Next, ${at + 1} of ${n}`} hidden={at === n - 1} style={{ '--part': (at + 1) / n }} onClick={() => run.current?.by(1)}><svg class="su-ring" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22.4" /><circle cx="24" cy="24" r="22.4" pathLength="1" /></svg><Icon name="down" /></button>}
        {!full && !small && <button class="su-present is-top dw-glass" hidden={inset.right > 0} aria-label="Full Screen" onClick={enter}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" /></svg><span>Full Screen</span></button>}
        {!full && opens && shot.kind === 'paper' && <button class="su-x-whole dw-glass" onClick={() => openPicture([opens], 0)}>{shot.press ?? 'See the Whole Page'}</button>}
        {full && <div class="su-keys dw-glass" role="group" aria-label={tidy(film.title)} tabIndex={-1}>
          <button class="dw-tap" onClick={() => run.current?.by(-1)} aria-disabled={at === 0} aria-label="Back"><Icon name="back" /></button>
          <span class="su-count" role="status">{`${at + 1} of ${n}`}</span>
          <button class="dw-tap" onClick={() => run.current?.by(1)} aria-disabled={at === n - 1} aria-label="Next"><Icon name="next" /></button>
          <button class="dw-tap" onClick={leave} aria-label="Leave Full Screen"><Icon name="close" /></button>
        </div>}
      </div>
    </div>
  )
}

/** What's behind the words in one shot. The map has nothing of its own here: it's the site's own map, under everything. */
function Layer({ s, k, film, near, small }: { s: Shot; k: number; film: FilmStory; near: boolean; small: boolean }) {
  const p = s.pic ? film.pics[s.pic] : null, img = p && near ? setOf(p) : null
  if (s.kind === 'type') return (
    <div class="su-x-layer is-type is-dark" data-shot={k}><div class="su-x-items" data-many={(s.items?.length ?? 0) > 1 || undefined} style={{ '--n': s.items?.length || 1 }}>{(s.items ?? []).map((x, i) => <b key={i} class="su-x-item">{x}</b>)}</div>{s.caption && <p class="su-x-note">{s.caption}</p>}</div>)
  if (s.kind === 'sea') return <div class="su-x-layer is-window" data-shot={k}><canvas aria-hidden="true" /></div>
  if (s.kind === 'map' || !p) return <div class="su-x-layer" data-shot={k} />
  if (s.kind === 'window') return <div class="su-x-layer is-window" data-shot={k}><canvas aria-hidden="true" /><img class="su-x-behind" src={img?.src} alt="" /></div>
  if (s.kind === 'paper') return (
    <div class={`su-x-layer is-paper is-${s.tone}${s.wide ? ' is-wide' : ''}`} data-shot={k}><figure class="su-x-frame"><div class="su-x-print"><div class="su-x-sheet"><img {...img} sizes={small ? '160vw' : '90vw'} alt={p.alt} />
      {s.says.flatMap((x, n) => (x.mark ?? []).map((m, j) => <i key={`${n} ${j}`} class="su-x-hi" data-mark={`${n} ${j}`} style={{ left: `${m[0] * 100}%`, top: `${m[1] * 100}%`, width: `${m[2] * 100}%`, height: `${m[3] * 100}%` }} />))}</div></div>
      {s.caption && <figcaption>{s.caption}</figcaption>}</figure></div>)
  // Each pair of last names stands over the one they lead to, and a line comes down from both. Across is in parts of the photo, and the names stand wider than it.
  const tree = s.tree ?? [], order = [...tree].sort((a, b) => a.to[0] - b.to[0]), spots = tree.flatMap((t) => t.names.map((name, j) => ({ name, to: t.to, x: (small ? 13 : 11) + (order.indexOf(t) * 2 + j) * ((small ? 74 : 78) / (tree.length * 2 - 1)) })))
  return (
    <div class={`su-x-layer is-photo is-${s.tone}${tree.length ? ' has-tree' : ''}${s.homes ? ' has-homes' : ''}${s.cap ? ' is-small' : ''}${s.whole ? ' is-across' : ''}${s.opens ? ' is-opening' : ''}`} data-shot={k}><figure class="su-x-frame" style={{ '--ratio': p.w / (p.h * (s.opens ?? 1)), '--most': `${s.cap ?? Math.round(p.w * 1.9)}px` }}>
      <div class="su-x-photo"><img class="su-x-photo-in" {...img} sizes={small ? (s.opens ? '100vw' : '80vw') : '50vw'} alt={p.alt} />{tree.length > 0 && <svg class="su-x-drop" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{tree.map((t, i) => <path key={i} data-names={t.names.join(' ')} d={`M${t.to[0] * 100} 0 V${t.to[1] * 100}`} />)}</svg>}</div>
      {tree.length > 0 && <div class="su-x-tree"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{spots.map(({ x, to, name }, i) => <path key={i} data-names={name} data-x={x} data-to={to[0] * 100} d={`M${x} 0 C${x} 62 ${to[0] * 100} 34 ${to[0] * 100} 100`} />)}</svg>{spots.map(({ name, x }) => <b key={name} class="su-x-last" data-names={name} style={{ left: `${x}%`, order: Math.round(x) }}>{name}{s.homes && <small>{(s.homes[name] ?? []).map((h) => <span key={h}>{h}</span>)}</small>}</b>)}</div>}
      {s.caption && <figcaption>{s.caption}</figcaption>}</figure></div>)
}
