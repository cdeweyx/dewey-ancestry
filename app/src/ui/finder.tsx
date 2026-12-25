import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Family } from '../data/family.ts'
import { kinWord, lifespan, mainSpot, nameFor, sayPlace } from '../data/family.ts'
import { buildIndex, matched, search } from '../data/search.ts'
import type { Person } from '../data/types.ts'
import { Print, tidy, trapTab } from './bits.tsx'
import { Icon } from './icons.tsx'
import { Years } from './years.tsx'

export function useFinder(f: Family) {
  const index = useMemo(() => buildIndex(f), [f])
  return (q: string, limit?: number) => search(index, q, limit)
}

interface Row { person: Person; kin: string; name: string; /** What matched, when it isn't on the row already: a place or a married name. Or a place, for somebody with too little else to tell them by. */ note: string }
const NEAR = ['', 'Parents', 'Grandparents', 'Great-grandparents']

/** Find a person by name, place, year or how they're related. */
export function Finder({ f, onOpen, onClose, onList, leaving = false }: { f: Family; /** Fading out. The app takes it away a moment later. */ leaving?: boolean; onOpen(id: string): void; onClose(): void; onList(): void }) {
  const find = useFinder(f)
  const [q, setQ] = useState('')
  const [on, setOn] = useState(-1)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const typed = q.trim()
  useLayoutEffect(() => { input.current?.focus() }, []) // before the next key, so nothing typed straight after / is lost
  // Before anybody types: the last three generations, each named once.
  const close = useMemo(() => [1, 2, 3].flatMap((n) => f.people.filter((p) => p.back === n && f.shown.includes(p)).map((person, i): Row => ({ person, name: nameFor(f, person), kin: i ? '' : NEAR[n], note: '' }))), [f])
  const rows: Row[] = useMemo(() => {
    if (!typed) return close
    return find(typed, 500).map(({ person: p, why, also, whole }) => ({
      person: p, name: whole ? p.name.full : nameFor(f, p), kin: p.id === 'you' || !p.name.known ? '' : kinWord(f, p),
      note: also || why || (p.id !== 'you' && (!(p.born || p.died) || !p.name.last) && sayPlace(mainSpot(p))) || '',
    }))
  }, [typed, close])
  // The first match is ready for Enter as soon as there's something typed. Before that, nobody is picked.
  const at = Math.min(on, rows.length - 1)
  useEffect(() => { if (at >= 0) list.current?.children[at]?.scrollIntoView({ block: 'nearest' }); else list.current?.scrollTo(0, 0) }, [at, typed])
  const key = (e: KeyboardEvent) => {
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && rows.length) { e.preventDefault(); setOn(e.key === 'ArrowDown' ? (at + 1) % rows.length : at <= 0 ? rows.length - 1 : at - 1) }
    else if (e.key === 'Enter' && rows[at]) { e.preventDefault(); onOpen(rows[at].person.id) }
    else if (e.key === 'Escape') { e.stopPropagation(); onClose() }
  }
  return (
    <div class={`find-back${leaving ? ' leaving' : ''}`} inert={leaving || undefined} onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div class="find d-paper d-panel" role="dialog" aria-modal="true" aria-label="Find someone" onKeyDown={trapTab}>
        <div class="find-top">
          <input ref={input} class="d-field" type="search" value={q} placeholder="Name, place or year" aria-label="Find someone by name, place or year" role="combobox" list={undefined} aria-expanded={rows.length > 0} aria-controls="found" aria-autocomplete="list" aria-activedescendant={rows[at] ? `hit-${rows[at].person.id}` : undefined} autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck={false} enterkeyhint="search" onInput={(e) => { const v = e.currentTarget.value; setQ(v); setOn(v.trim() ? 0 : -1) }} onKeyDown={key} />
          <button class="find-close" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <p class="sr" role="status">{typed ? (rows.length ? `${rows.length} ${rows.length === 1 ? 'person' : 'people'}` : '') : ''}</p>
        {rows.length > 0 && <ul class={`found${typed ? '' : ' near'}`} id="found" role="listbox" aria-label="People" ref={list}>
          {rows.map(({ person: p, name, kin, note }, i) => (
            <li key={p.id} id={`hit-${p.id}`} class={`d-row${kin ? ' first' : ''}`} role="option" aria-selected={i === at} aria-label={[name, p.name.known && p.id !== 'you' ? kinWord(f, p) : '', p.living && !p.born ? '' : lifespan(p), note].filter(Boolean).join(', ')} onClick={() => onOpen(p.id)}>
              <span class="found-kin">{tidy(kin)}</span>
              <Print p={p} />
              <span class={`d-name${p.name.known || p.id === 'you' ? '' : ' no-name'}`}>{typed ? matched(tidy(name), typed).map((t, n) => (n % 2 ? <mark key={n}>{t}</mark> : t)) : tidy(name)}</span>
              <Years p={p} />
              {note && <span class="found-note">{tidy(note)}</span>}
            </li>
          ))}
        </ul>}
        {typed && !rows.length && <div class="nobody-here"><p class="d-read">Nobody matches “{typed}”.</p><button class="d-text" onClick={onList}><span>Everyone</span></button></div>}
      </div>
    </div>
  )
}
