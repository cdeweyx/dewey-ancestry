import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { ViewProps } from '../view.ts'
import { countPlaces } from './count.ts'
import { type Files, filesAt } from './files.ts'
import { List } from './list.tsx'
import { PlacesMap } from './map.tsx'
import { Crossings, PlacePage } from './place.tsx'
import './places.css'

/** What each place is to the family. A computer gets a map, a phone gets a list, and both open the same page for one place. */
export default function PlacesView(v: ViewProps) {
  const { f, path, setPath, openPerson, openPicture, small, still, base, heading, start, inset, person } = v
  const [files, setFiles] = useState<Files | null>(null)
  useEffect(() => { let on = true; filesAt(base).then((x) => { if (on) setFiles(x) }); return () => { on = false } }, [base])
  const places = useMemo(() => files && countPlaces(f, files.atlas), [f, files])
  const root = useRef<HTMLDivElement>(null)
  const area = places?.byId.get(path[0] ?? ''), part = area?.parts.find((p) => p.id === path[1]) ?? null, crossing = path[0] === 'crossings' && !!files?.atlas.voyages.length
  const page = crossing ? 'crossings' : area ? [area.id, ...(part ? [part.id] : [])].join('/') : ''
  const from = useRef<{ box: DOMRect; to: string } | null>(null)

  /** A place with one person is that person, so it opens them. */
  const go = (to: string[]) => {
    const a = places!.byId.get(to[0] ?? ''), p = a?.parts.find((x) => x.id === to[1]), stays = p?.stays ?? a?.stays
    if (stays?.length === 1) return openPerson(stays[0].person.id)
    const el = root.current?.querySelector(`[data-place="${CSS.escape(to.join('/'))}"]:not([data-side=off])`), pic = el?.querySelector('img, i')
    from.current = pic && to.length ? { box: pic.getBoundingClientRect(), to: to.join('/') } : null
    setPath(to)
  }
  // A page that opens inside the view starts at its top with its name in focus. Going back hands the focus to what opened it.
  const was = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (!places) return
    const old = was.current; was.current = page
    if (old === null || old === page) return
    const el = root.current!, h = el.querySelector<HTMLElement>('.pl-place h1')
    if (!page) { const at = el.querySelector<HTMLElement>(`[data-place="${CSS.escape(old)}"]`); (at?.querySelector('button') ?? at ?? el.querySelector<HTMLElement>('h1'))?.focus({ preventScroll: true }); return }
    if (from.current?.to === page || document.activeElement === document.body || !document.activeElement) { el.parentElement!.scrollTop = 0 }
    h?.focus({ preventScroll: true })
    const top = el.querySelector<HTMLElement>('.pl-top'), start = from.current; from.current = null
    if (!top || !start || still || start.to !== page) return
    const b = top.getBoundingClientRect(); if (!b.width || !start.box.width) return
    const k = Math.max(start.box.width / b.width, start.box.height / b.height)
    top.animate([{ transform: `translate(${start.box.left + start.box.width / 2 - b.left - b.width / 2}px,${start.box.top + start.box.height / 2 - b.top - b.height / 2}px) scale(${k})` }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.22, 1, .36, 1)' })
  }, [page, places])

  if (!files || !places) return <div class="dw pl" ref={root}><h1 class="pl-quiet" ref={heading} tabIndex={-1}>Places</h1></div>
  const map = !small && !!files.lands, common = { f, places, files, person, small, heading, onPlace: go, onPerson: openPerson, onPicture: openPicture }
  return (
    <div class={`dw pl${map ? ' has-map' : ''}${page ? ' has-page' : ''}`} ref={root}>
      {!page && <h1 class="pl-quiet" ref={heading} tabIndex={-1}>Places</h1>}
      {map && <PlacesMap places={places} files={files} covered={!!page} still={still} start={start} right={inset.right} onPlace={go} />}
      {!page && !map && <List f={f} places={places} files={files} onPlace={(id) => go([id])} />}
      {crossing ? <Crossings key="crossings" {...common} /> : area && <PlacePage key={page} {...common} area={area} part={part} />}
    </div>
  )
}
