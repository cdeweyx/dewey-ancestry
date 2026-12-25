import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Family } from '../data/family.ts'
import { callThem, lifespan, mainSpot, sayPlace } from '../data/family.ts'
import { buildIndex, search } from '../data/search.ts'
import type { Person } from '../data/types.ts'
import { FaceSlot, faceOf, tidy, trapTab } from './bits.tsx'
import { Icon } from './icons.tsx'

export function useFinder(f: Family) {
  const index = useMemo(() => buildIndex(f), [f])
  return (q: string, limit?: number) => search(index, q, limit)
}

/** Find a person by name, place, year or how they're related. */
export function Finder({ f, onOpen, onClose, onList, leaving }: { f: Family; /** Fading out. The app takes it away a moment later. */ leaving: boolean; onOpen(id: string): void; onClose(): void; onList(): void }) {
  const find = useFinder(f)
  const [q, setQ] = useState('')
  const [on, setOn] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)
  useEffect(() => { input.current?.focus() }, [])
  const hits = find(q)
  const near = useMemo(() => {
    const close = f.shown.filter((p) => p.back !== null && p.back <= 2)
    const seen = f.shown.filter((p) => (p.back ?? 0) > 2 && (faceOf(p) || f.site.landings[p.id]))
    return [...close, ...seen].slice(0, 9)
  }, [f])
  const rows: { person: Person; why: string; also: string }[] = q.trim() ? hits : near.map((person) => ({ person, why: '', also: '' }))
  const at = Math.min(on, Math.max(0, rows.length - 1))
  useEffect(() => { list.current?.children[at]?.scrollIntoView({ block: 'nearest' }) }, [at])
  const key = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (rows.length) setOn((at + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length) }
    else if (e.key === 'Enter' && rows[at]) { e.preventDefault(); onOpen(rows[at].person.id) }
    else if (e.key === 'Escape') { e.stopPropagation(); onClose() }
  }
  return (
    <div class={`finder-wrap${leaving ? ' leaving' : ''}`} inert={leaving || undefined} onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div class="finder pane" role="dialog" aria-modal="true" aria-label="Find someone" onKeyDown={trapTab}>
        <div class="finder-top">
          <Icon name="find" />
          <input ref={input} type="search" value={q} placeholder="A name, a place or a year" aria-label="Find someone by name, place or year" role="combobox" list={undefined} aria-expanded="true" aria-controls="found" aria-activedescendant={rows[at] ? `hit-${rows[at].person.id}` : undefined} autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck={false} enterkeyhint="search" onInput={(e) => { setQ(e.currentTarget.value); setOn(0) }} onKeyDown={key} />
          <button class="icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <p class="finder-say" role="status">{q.trim() ? (rows.length ? `${rows.length === 40 ? 'The first 40' : rows.length} ${rows.length === 1 ? 'person' : 'people'}` : '') : 'Closest to you'}</p>
        {rows.length > 0 && <ul class="hits" id="found" role="listbox" aria-label="People" ref={list}>
          {rows.map(({ person: p, why, also }, i) => (
            <li key={p.id} id={`hit-${p.id}`} role="option" aria-selected={i === at} onClick={() => onOpen(p.id)} onPointerMove={() => i !== at && setOn(i)}>
              <FaceSlot p={p} />
              <span class="hit-main"><b>{p.id === 'you' ? p.ownName ?? 'You' : callThem(p)}{also && <i>, {also}</i>}</b><small>{tidy(f.relation(p))}</small><small class="hit-low">{lifespan(p)}</small><small class="hit-low">{why || sayPlace(mainSpot(p))}</small></span>
              <span class="hit-side"><span>{lifespan(p)}</span><small>{why || sayPlace(mainSpot(p)) || ''}</small></span>
            </li>
          ))}
        </ul>}
        {q.trim() && !rows.length && <div class="nobody"><p><b>Nobody here matches “{q.trim()}”</b></p><p>Old records spell names many ways. Try the first few letters, or a place.</p><button class="btn" onClick={onList}>See everyone in a list</button></div>}
      </div>
    </div>
  )
}
