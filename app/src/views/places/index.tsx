import type { CSSProperties } from 'preact'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import { tryAgain } from '../../news.ts'
import type { ViewProps } from '../view.ts'
import { countPlaces, unplaced } from './count.ts'
import { type Files, filesAt } from './files.ts'
import { LEAST } from './lay.ts'
import { List } from './list.tsx'
import { PlacesMap } from './map.tsx'
import { Crossings, PlacePage, ShipPage, Somewhere } from './place.tsx'
import { PAPER } from './plane.ts'
import { sailings, underSay, yearsBrief } from './say.ts'
import { PlaceSheet } from './sheet.tsx'
import './places.css'

/** What each place is to the family. A computer gets a map, a phone gets a list, and both open the same page for one place. */
export default function PlacesView(v: ViewProps) {
  const { f, path, setPath, openPerson, openPicture, small, still, base, heading, start, inset, person, lit, setSheet, offer } = v
  const [files, setFiles] = useState<Files | null>(null), [slow, setSlow] = useState(false), [gone, setGone] = useState(false), [tries, setTries] = useState(0)
  useEffect(() => { let on = true; filesAt(base).then((x) => { if (on) setFiles(x) }); const t = setTimeout(() => setSlow(true), 400); return () => { on = false; clearTimeout(t) } }, [base, tries])
  const places = useMemo(() => files && countPlaces(f, files.atlas), [f, files])
  const root = useRef<HTMLDivElement>(null), { wide, side } = useWindow()
  const area = places?.byId.get(path[0] ?? ''), part = area?.parts.find((p) => p.id === path[1]) ?? null, crossing = path[0] === 'crossings' && !!files?.atlas.voyages.length
  const ship = (crossing && sailings(files!.atlas).find((s) => s.id === path[1])) || null
  const lost = path[0] === 'somewhere' && !area && !!places && unplaced(places).length > 0
  const page = ship ? `crossings/${ship.id}` : crossing ? 'crossings' : lost ? 'somewhere' : area ? [area.id, ...(part ? [part.id] : [])].join('/') : ''
  const opener = useRef<{ el: HTMLElement | null; to: string } | null>(null)

  /** A place with one person is that person, so it opens them. */
  const go = (to: string[]) => {
    const a = places!.byId.get(to[0] ?? ''), p = a?.parts.find((x) => x.id === to[1]), stays = p?.stays ?? a?.stays
    if (stays?.length === 1) return openPerson(stays[0].person.id)
    listed.current = page === 'crossings' && to.length > 1 && to[0] === 'crossings'
    opener.current = { el: document.activeElement as HTMLElement | null, to: to.join('/') }
    setPath(to, 'step', person ? null : undefined) // whoever's page is open makes way
  }
  /** A ship opened from the page of all of them closes back to it. */
  const listed = useRef(false), close = () => setPath(ship && listed.current ? ['crossings'] : [], 'close')
  useEffect(() => {
    if (!page || person) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented && !root.current?.closest('[inert]')) close() }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  })
  // A page that opens inside the view starts at its top with its name in focus. Going back hands the focus to what opened it.
  const was = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (!places) return
    const old = was.current; was.current = page
    const el = root.current!, h = el.querySelector<HTMLElement>('.pl-place h1'), nowhere = () => !document.activeElement || document.activeElement === document.body
    // The title that had the focus while the files came is gone, so the one that took its place gets it.
    if (old === null) { if (nowhere()) (page ? h : el.querySelector<HTMLElement>('h1'))?.focus({ preventScroll: true }); return }
    if (old === page) return
    if (!page) { const at = [...el.querySelectorAll<HTMLElement>(`[data-place="${CSS.escape(old)}"]`)].find((x) => !x.closest('[inert]')); const by = opener.current; for (const x of [by?.to === old ? by.el : null, at?.querySelector('button') ?? at, el.querySelector<HTMLElement>('h1')]) { if (!x?.isConnected || !el.contains(x)) continue; x.focus({ preventScroll: true }); if (document.activeElement === x) break } return }
    const row = page === 'crossings' && old.startsWith('crossings/') ? el.querySelector<HTMLElement>(`.pl-crossings .pl-to-ship[data-place="${CSS.escape(old)}"]`) : null
    if (row) { row.scrollIntoView({ block: 'center' }); row.focus({ preventScroll: true }); return } // back on the ship they were reading about
    h?.focus({ preventScroll: true }) // what it opens in comes up by itself
  }, [page, places])

  /** Everything goes back to opening, and the title takes the focus from the button that's gone. */
  const retry = () => tryAgain(() => { was.current = null; setFiles(null); setSlow(false); setGone(false); setTries((n) => n + 1) })

  // Somebody typing a place's name into Find Someone gets the place too.
  const pick = useRef(go); pick.current = go
  useEffect(() => { if (!places) return; offer(places.areas.map((a) => ({ id: a.id, name: a.wide ? `Somewhere in ${a.name}` : a.name, as: a.name, under: underSay(a, yearsBrief(a.runs)), go: () => pick.current([a.id]) }))); return () => offer(null) }, [places])

  // On a phone the page is a sheet, so the name and the choices above dim with the list behind it.
  const sheet = small && !!page
  useEffect(() => { if (!sheet) return; setSheet(true); return () => setSheet(false) }, [sheet])

  if (!files || !places) return <div class="dw pl" ref={root}><h1 class="pl-quiet" ref={heading} tabIndex={-1}>Places</h1>{slow && <p class="dw-story pl-empty" role="status">Opening…</p>}</div>
  // A window too narrow or too short for the whole map gets the list, in one column.
  const fits = !small && places.areas.length > 0 && wide, map = fits && !!files.lands && !gone, common = { f, small, places, files, person, lit, heading: null, onPlace: go, onPerson: openPerson, onPicture: openPicture }
  // With somebody's page open the map keeps their places and ships, the same as when they were looked for. Nobody known only by a country takes the rest away.
  const lost0 = unplaced(places), here = person && (places.areas.some((a) => !lost0.includes(a) && a.stays.some((s) => s.person.id === person)) || files.atlas.voyages.some((x) => x.people.includes(person))), kept = person ? (here ? new Set([person]) : null) : lit
  const open = ship ? <ShipPage key={page} {...common} ship={ship} /> : crossing ? <Crossings key="crossings" {...common} /> : lost ? <Somewhere key="somewhere" {...common} /> : area && <PlacePage key={page} {...common} area={area} part={part} />
  return (
    <div class={`dw pl${map ? ' has-map' : ''}${person ? ' has-person' : ''}`} ref={root} style={{ '--panel': `${side}px` } as CSSProperties}>
      <div inert={(!!page && !map) || undefined}>
        <h1 class="pl-quiet" ref={heading} tabIndex={-1}>Places</h1>
        {!map && <List f={f} places={places} files={files} lit={lit} onPlace={(id) => go([id])} onRetry={fits && (gone || files.failed) ? retry : undefined} />}
      </div>
      {map && <PlacesMap f={f} lit={kept} places={places} files={files} open={crossing ? 'crossings' : lost ? 'somewhere' : area?.id ?? ''} part={ship?.id ?? part?.id ?? null} still={still} start={start} right={person ? inset.right : 0} looking={person ? 0 : inset.right} side={side} onPlace={go} onGone={() => setGone(true)} />}
      <PlaceSheet id={page} name={ship ? `The ${ship.ship}` : crossing ? 'The Crossings' : lost ? 'Somewhere' : part?.name ?? area?.name ?? ''} small={small} still={still} onClose={close}>{open}</PlaceSheet>
    </div>
  )
}
/** The map needs this much window. The page beside it takes 500 of a wide one, and less of a narrow one. */
function useWindow(): { wide: boolean; side: number } {
  const read = () => { const w = innerWidth, h = innerHeight; return { wide: w >= PAPER.w * LEAST && h >= 640 && h / w < 0.95, side: Math.round(Math.max(400, Math.min(500, w * 0.42))) } }
  const [now, set] = useState(read)
  useEffect(() => { const on = () => set((n) => { const x = read(); return x.wide === n.wide && x.side === n.side ? n : x }); addEventListener('resize', on); return () => removeEventListener('resize', on) }, [])
  return now
}
