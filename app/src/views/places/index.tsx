import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { ViewProps } from '../view.ts'
import { countPlaces } from './count.ts'
import { type Files, filesAt } from './files.ts'
import { List } from './list.tsx'
import { PlacesMap } from './map.tsx'
import { Crossings, PlacePage } from './place.tsx'
import { PlaceSheet } from './sheet.tsx'
import './places.css'

/** What each place is to the family. A computer gets a map, a phone gets a list, and both open the same page for one place. */
export default function PlacesView(v: ViewProps) {
  const { f, path, setPath, openPerson, openPicture, small, still, base, heading, start, inset, person, lit } = v
  const [files, setFiles] = useState<Files | null>(null), [slow, setSlow] = useState(false)
  useEffect(() => { let on = true; filesAt(base).then((x) => { if (on) setFiles(x) }); const t = setTimeout(() => setSlow(true), 400); return () => { on = false; clearTimeout(t) } }, [base])
  const places = useMemo(() => files && countPlaces(f, files.atlas), [f, files])
  const root = useRef<HTMLDivElement>(null)
  const area = places?.byId.get(path[0] ?? ''), part = area?.parts.find((p) => p.id === path[1]) ?? null, crossing = path[0] === 'crossings' && !!files?.atlas.voyages.length
  const page = crossing ? 'crossings' : area ? [area.id, ...(part ? [part.id] : [])].join('/') : ''
  const from = useRef<{ box: DOMRect; to: string } | null>(null), opener = useRef<{ el: HTMLElement | null; to: string } | null>(null)

  /** A place with one person is that person, so it opens them. */
  const go = (to: string[]) => {
    const a = places!.byId.get(to[0] ?? ''), p = a?.parts.find((x) => x.id === to[1]), stays = p?.stays ?? a?.stays
    if (stays?.length === 1) return openPerson(stays[0].person.id)
    const el = root.current?.querySelector(`[data-place="${CSS.escape(to.join('/'))}"]:not([data-side=off], [data-side=away])`), pic = el?.querySelector('img, i')
    opener.current = { el: document.activeElement as HTMLElement | null, to: to.join('/') }
    from.current = pic && to.length ? { box: pic.getBoundingClientRect(), to: to.join('/') } : null
    direct.current = !page && to.length > 0
    setPath(to)
  }
  /** Closing a sheet steps back to the list it came from. One that came with the address, or after another, just closes. */
  const direct = useRef(false), closing = useRef('')
  const close = () => { if (closing.current === page) return; closing.current = page; if (direct.current && opener.current?.to === page) history.back(); else setPath([]); direct.current = false }
  useEffect(() => {
    if (!small || !page || person) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented && !root.current?.closest('[inert]')) close() }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  })
  // A page that opens inside the view starts at its top with its name in focus. Going back hands the focus to what opened it.
  const was = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (!places) return
    const old = was.current; was.current = page; closing.current = ''
    const el = root.current!, h = el.querySelector<HTMLElement>('.pl-place h1'), nowhere = () => !document.activeElement || document.activeElement === document.body
    // The title that had the focus while the files came is gone, so the one that took its place gets it.
    if (old === null) { if (nowhere()) (page ? h : el.querySelector<HTMLElement>('h1'))?.focus({ preventScroll: true }); return }
    if (old === page) return
    if (!page) { const at = el.querySelector<HTMLElement>(`[data-place="${CSS.escape(old)}"]`); const by = opener.current; for (const x of [by?.to === old ? by.el : null, at?.querySelector('button') ?? at, el.querySelector<HTMLElement>('h1')]) { if (!x?.isConnected || !el.contains(x)) continue; x.focus({ preventScroll: true }); if (document.activeElement === x) break } return }
    if (small) { from.current = null; h?.focus({ preventScroll: true }); return } // the sheet comes up over the list by itself
    if (from.current?.to === page || nowhere()) { el.parentElement!.scrollTop = 0 }
    h?.focus({ preventScroll: true })
    const top = el.querySelector<HTMLElement>('.pl-top'), start = from.current; from.current = null
    if (!top || !start || still || start.to !== page) return
    const b = top.getBoundingClientRect(); if (!b.width || !start.box.width) return
    const k = Math.max(start.box.width / b.width, start.box.height / b.height)
    top.animate([{ transform: `translate(${start.box.left + start.box.width / 2 - b.left - b.width / 2}px,${start.box.top + start.box.height / 2 - b.top - b.height / 2}px) scale(${k})` }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.22, 1, .36, 1)' })
  }, [page, places])

  if (!files || !places) return <div class="dw pl" ref={root}><h1 class="pl-quiet" ref={heading} tabIndex={-1}>Places</h1>{slow && <p class="dw-story pl-empty" role="status">Opening…</p>}</div>
  const map = !small && !!files.lands && places.areas.length > 0, common = { f, places, files, person, lit, small, heading, onPlace: go, onPerson: openPerson, onPicture: openPicture }
  // On a phone the list stays under the sheet, so its title is still the view's own.
  const under = small && !!page, open = crossing ? <Crossings key="crossings" {...common} heading={small ? null : heading} /> : area && <PlacePage key={page} {...common} heading={small ? null : heading} area={area} part={part} />
  return (
    <div class={`dw pl${map ? ' has-map' : ''}${page && !small ? ' has-page' : ''}`} ref={root}>
      {(!page || small) && <div inert={under || undefined}>
        <h1 class="pl-quiet" ref={heading} tabIndex={-1}>Places</h1>
        {!map && <List f={f} places={places} files={files} lit={lit} onPlace={(id) => go([id])} />}
      </div>}
      {map && <PlacesMap f={f} lit={lit} places={places} files={files} covered={!!page} still={still} start={start} right={inset.right} onPlace={go} />}
      {small ? <PlaceSheet id={page} name={crossing ? 'The Crossings' : part?.name ?? area?.name ?? ''} still={still} onClose={close}>{open}</PlaceSheet> : open}
    </div>
  )
}
