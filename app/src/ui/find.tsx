import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import { type Family, childOf, lifespan, mainSpot, sayPlace } from '../data/family.ts'
import { buildIndex, type Hit, matched, nearest, offered, search } from '../data/search.ts'
import type { Person } from '../data/types.ts'
import { callThem, cap, firstName, kinWord, nameFor, underName } from '../data/words.ts'
import type { Inset } from '../flight/types.ts'
import type { Offer } from '../views/view.ts'
import { isStill, SHUT, STILL } from '../motion.ts'
import { Round, faceOf, tidy, Under } from './bits.tsx'
import { Icon } from './icons.tsx'

export const useIndex = (f: Family) => useMemo(() => buildIndex(f), [f])
/** Rows before "See All" */
const FEW = 8

/** Conor's parents and grandparents. On a phone his parents are last, nearest the thumb. */
function closest(f: Family, small: boolean): Person[] {
  const me = f.get('you'), up = (ps: Person[]) => ps.flatMap((p) => p.parents.flatMap((q) => f.get(q.id) ?? [])).filter((p, i, a) => a.indexOf(p) === i)
  if (!me) return []
  const parents = up([me]), before = up(parents)
  // Somebody living without a name isn't offered, and their own parents still are.
  return (small ? [...before, ...parents] : [...parents, ...before].slice(0, 5)).filter((p) => f.shown.includes(p))
}
const years = (p: Person) => (p.born || p.died ? lifespan(p) : '')
/** Who they are to Conor and when they lived, then whatever tells them apart or says why they matched. */
function about(f: Family, h: Hit, twin: boolean): { say: string; why: string } {
  const p = h.person
  const why = h.also ? cap(h.also) : h.why || (twin ? childOf(f, p) : '') || (!years(p) || !p.name.last ? childOf(f, p) || sayPlace(mainSpot(p)) || '' : '')
  return { say: tidy(underName(f, p).map((x) => x.text).join(', ')), why: tidy(why) }
}

/**
 * Find Someone: one glass button in the same place on every view. On a computer it grows into a field at the top right, and the page stays as
 * it is behind it. On a phone it takes the screen, with the field on the keyboard and the best match at the top.
 */
export function Find({ f, offers, open, small, inert, onOpen, onClose, onPick, onOffer, onEveryone, onLit, onInset }: {
  f: Family; /** What the view that's showing has besides people */ offers: Offer[] | null; onOffer(o: Offer): void; open: boolean; small: boolean; inert?: boolean; onOpen(): void; onClose(): void; onPick(id: string): void; /** Nothing on Everyone itself */ onEveryone: (() => void) | null
  /** Everybody who matches, so a view can keep them bright, or null when nobody is being looked for */ onLit(ids: ReadonlySet<string> | null): void
  /** The room it takes at the right, the same way an open page says so */ onInset(i: Partial<Inset>): void
}) {
  const index = useIndex(f), input = useRef<HTMLInputElement>(null), box = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null), list = useRef<HTMLUListElement>(null)
  const [q, setQ] = useState(''), /** The row they've moved to, or null before they have */ [on, setOn] = useState<number | null>(null), [all, setAll] = useState(false)
  const typed = q.trim()
  // What it showed stays a moment, so it can be seen closing.
  const [here, setHere] = useState(open); if (open && !here) setHere(true)
  useEffect(() => { if (open || !here) return; const t = setTimeout(() => { setHere(false); setQ(''); setAll(false); setOn(null) }, isStill() ? STILL : SHUT); return () => clearTimeout(t) }, [open])
  useLayoutEffect(() => { if (open) input.current?.focus({ preventScroll: true }) }, [open]) // before the next key, so nothing typed straight after / is lost
  const was = useRef(open)
  useEffect(() => { if (was.current && !open && (box.current?.contains(document.activeElement) || document.activeElement === document.body)) button.current?.focus({ preventScroll: true }); was.current = open }, [open])

  const near = useMemo(() => closest(f, small), [f, small])
  const hits = useMemo(() => (typed ? search(index, typed, Infinity) : []), [index, typed])
  const spots = useMemo(() => offered(offers, typed), [offers, typed])
  const guess = useMemo(() => (typed && !hits.length && !spots.length ? nearest(index, typed) : null), [hits, spots])
  const rows = useMemo(() => (hits.length ? hits.slice(0, all ? Infinity : FEW) : guess ? search(index, guess, 3) : []), [hits, guess, all])
  const lines = useMemo(() => { const names = rows.map((h) => (h.whole ? h.person.name.full : nameFor(f, h.person))), n = new Map<string, number>(); for (const x of names) n.set(x, (n.get(x) ?? 0) + 1); return rows.map((h, i) => ({ p: h.person, name: tidy(names[i]), say: about(f, h, n.get(names[i])! > 1) })) }, [f, rows])
  // Enter opens the first match. When nothing matched, the others are only close, so it waits until somebody moves to one.
  const total = spots.length + rows.length, at = on === null ? (guess ? -1 : 0) : Math.min(on, total - 1), spot = spots[at], picked = rows[at - spots.length]?.person, chosen = spot ? `spot-${spot.id}` : picked && `hit-${picked.id}`
  useEffect(() => onLit(open && hits.length ? new Set(hits.map((h) => h.person.id)) : null), [hits, open])
  useEffect(() => { if (chosen) document.getElementById(chosen)?.scrollIntoView({ block: 'nearest' }) }, [at, typed])
  useEffect(() => { onInset(open && !small && box.current ? { right: Math.round(innerWidth - box.current.offsetLeft), bottom: 0 } : { right: 0, bottom: 0 }) }, [open, small])

  // A press anywhere else closes it, and still does what it was for.
  useEffect(() => {
    if (!open || small) return
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) onClose() }
    addEventListener('pointerdown', out, true); return () => removeEventListener('pointerdown', out, true)
  }, [open, small])
  // The field sits on the keyboard, which a phone doesn't count as part of the page.
  useLayoutEffect(() => {
    const v = window.visualViewport, e = box.current!; if (!here || !small || !v) return
    const fit = () => { e.classList.toggle('is-short', v.height < 400); e.style.setProperty('--seen', `${Math.round(v.height)}px`); e.style.setProperty('--off', `${Math.round(v.offsetTop)}px`); const r = e.querySelector('.find-results'); if (r && !input.current?.value) r.scrollTop = r.scrollHeight /* the row nearest the thumb first */ }
    fit(); v.addEventListener('resize', fit); v.addEventListener('scroll', fit)
    return () => { v.removeEventListener('resize', fit); v.removeEventListener('scroll', fit); e.style.removeProperty('--seen'); e.style.removeProperty('--off') }
  }, [here, small])

  const type = (v: string) => { setQ(v); setOn(null); setAll(false) }
  const key = (e: KeyboardEvent) => {
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && total) { e.preventDefault(); setOn(e.key === 'ArrowDown' ? (at + 1) % total : at < 1 ? total - 1 : at - 1) }
    else if (e.key === 'Enter' && chosen && !e.isComposing) { e.preventDefault(); if (spot) onOffer(spot); else onPick(picked!.id) }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); q ? type('') : onClose() }
  }
  const everyone = onEveryone && <button class="act dw-fact find-all" onClick={onEveryone}><span class="dw-link">See Everyone</span></button>
  return (
    <div class={`find dw${small ? ' is-phone' : ''}${here ? ' is-here' : ''}${open ? ' is-open' : ''}`} role="search" aria-label="Find Someone" inert={inert || undefined} ref={box}
      onKeyDown={(e) => { if (e.key === 'Escape' && open && !e.defaultPrevented) { e.preventDefault(); e.stopPropagation(); onClose() } }}>
      <div class={`find-field dw-glass${here ? ' is-read' : ''}`}>
        <button class="find-open" ref={button} onClick={() => { input.current?.focus({ preventScroll: true }); onOpen() }} aria-label="Find Someone" aria-keyshortcuts="/ Meta+K" aria-expanded={open} tabIndex={open ? -1 : 0}><Icon name="find" /><span>Find Someone</span></button>
        <input ref={input} type="search" value={q} tabIndex={open ? 0 : -1} aria-hidden={!open || undefined} placeholder="Name, place or year" aria-label="Find someone by name, place or year" role="combobox" list={undefined} aria-expanded={total > 0} aria-controls="found" aria-autocomplete="list" aria-activedescendant={open && chosen ? chosen : undefined}
          autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck={false} enterkeyhint="search" onInput={(e) => type(e.currentTarget.value)} onKeyDown={key} />
        <button class="find-x dw-tap" onClick={onClose} aria-label="Close" tabIndex={open ? 0 : -1}><Icon name="close" /></button>
      </div>
      {here && <div class="find-results">
        <p class="sr" role="status">{typed ? [spots.map((o) => o.name).join(', '), hits.length ? `${hits.length} ${hits.length === 1 ? 'person' : 'people'}` : spots.length ? '' : rows.length ? `Nothing found. ${rows.length} close to that name` : 'Nothing found'].filter(Boolean).join('. ') : ''}</p>
        {!typed && <ul class="find-near">{near.map((p) => <li key={p.id}><button onClick={() => onPick(p.id)} aria-label={[nameFor(f, p), kinWord(f, p)].filter(Boolean).join(', ')}><Near p={p} /><span class="dw-name">{firstName(p) || callThem(p)}</span></button></li>)}</ul>}
        {typed && !hits.length && !spots.length && <p class="find-none dw-name">Nothing found for “{typed}”.</p>}
        {guess && rows.length > 0 && <h3 class="find-close dw-small" id="find-close">Close to That Name</h3>}
        {total > 0 && <ul class="found" id="found" role="listbox" aria-label={guess ? undefined : spots.length ? 'Places and people' : 'People'} aria-labelledby={guess ? 'find-close' : undefined} ref={list}>{spots.map((o, i) => (
          <li key={o.id} id={`spot-${o.id}`} role="option" aria-selected={i === at} aria-label={[o.name, o.under].filter(Boolean).join(', ')} onClick={() => onOffer(o)}><span><span class="dw-name">{matched(tidy(o.name), typed).map((t, n) => (n % 2 ? <mark key={n}>{t}</mark> : t))}</span><span class="dw-small">{o.under}</span></span></li>
        ))}{lines.map(({ p, name, say }, i) => (
            <li key={p.id} id={`hit-${p.id}`} role="option" aria-selected={i + spots.length === at} aria-label={[[name, say.say].filter(Boolean).join(', '), say.why].filter(Boolean).join('. ')} onClick={() => onPick(p.id)}>
              <span><span class="dw-name">{matched(name, typed).map((t, n) => (n % 2 ? <mark key={n}>{t}</mark> : t))}</span><span class="dw-small"><Under f={f} p={p} />{say.why && `${say.say ? '. ' : ''}${say.why}`}</span></span><Round p={p} at="list" />
            </li>
        ))}</ul>}
        {hits.length > rows.length && !all ? <button class="act dw-fact" onClick={() => { setAll(true); input.current?.focus({ preventScroll: true }) }}><span class="dw-link">See All {hits.length}</span></button> : !hits.length && !spots.length && everyone}
      </div>}
    </div>
  )
}
/** Their picture, or a dot to press for somebody without one. */
const Near = ({ p }: { p: Person }) => (faceOf(p) ? <Round p={p} at="near" /> : <span class="find-dot" aria-hidden="true" />)
