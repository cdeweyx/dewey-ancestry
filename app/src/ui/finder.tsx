import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Family } from '../data/family.ts'
import { byBirth, cap, closeness, kinWord, lifespan, mainSpot, nameFor, relationWord, sayPlace } from '../data/family.ts'
import { buildIndex, matched, search } from '../data/search.ts'
import type { Person } from '../data/types.ts'
import { Print, tidy, trapTab } from './bits.tsx'
import { Icon } from './icons.tsx'
import { Years } from './years.tsx'

export function useFinder(f: Family) {
  const index = useMemo(() => buildIndex(f), [f])
  return (q: string, limit?: number) => search(index, q, limit)
}

interface Row { /** Nobody, when we know there was a grandfather and nothing about him. */ person: Person | null; kin: string; name: string; /** What matched, when it isn't on the row already: a place or a married name. Or a place, for somebody with too little else to tell them by. */ note: string }
const NEAR = ['', 'Parents', 'Grandparents', 'Great-grandparents']
/** Who comes after each generation, when the family has them: your own brothers and sisters, then your parents'. */
const BESIDE = ['Brothers and sisters', 'Aunts and uncles']
/** More rows than anybody scrolls through. The count still says how many there are. */
const MOST = 300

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
  const close = useMemo(() => [1, 2, 3].flatMap((n): Row[] => {
    const here = f.people.filter((p) => p.back === n && f.shown.includes(p)).map((person): Row => ({ person, name: nameFor(f, person), kin: '', note: '' }))
    // Somebody living says nothing here about a parent who isn't in the file.
    const gone = f.people.filter((p) => p.back === n - 1 && !p.living).flatMap((p) => p.parents.filter((q) => !q.id && q.role !== 'parent').map((q): Row => ({ person: null, name: cap(relationWord(n, q.role).replace('Your ', '')), kin: '', note: '' })))
    const also = !BESIDE[n - 1] ? [] : byBirth(f.shown.filter((p) => p.back === null && (Math.abs(closeness(f, p) - n - 0.2) < 0.01 || (n === 2 && /^(aunt|uncle)\b/i.test(p.relation))))).map((person): Row => ({ person, name: nameFor(f, person), kin: '', note: '' }))
    return [[NEAR[n], [...here, ...gone]] as const, [BESIDE[n - 1] ?? '', also] as const].flatMap(([say, rs]) => rs.map((r, i) => ({ ...r, kin: i ? '' : say })))
  }), [f])
  const [rows, many]: [Row[], number] = useMemo(() => {
    if (!typed) return [close, 0]
    const hits = find(typed, Infinity)
    return [hits.slice(0, MOST).map(({ person: p, why, also, whole }) => ({
      person: p, name: whole ? p.name.full : nameFor(f, p), kin: p.id === 'you' || !p.name.known ? '' : kinWord(f, p),
      note: also || why || (p.id !== 'you' && (!(p.born || p.died) || !p.name.last) && sayPlace(mainSpot(p))) || '',
    })), hits.length]
  }, [typed, close])
  // The first match is ready for Enter as soon as there's something typed. Before that, nobody is picked.
  const people = rows.flatMap((r) => r.person ?? [])
  const at = Math.min(on, people.length - 1), picked = people[at]
  useEffect(() => { if (picked) document.getElementById(`hit-${picked.id}`)?.scrollIntoView({ block: 'nearest' }); else list.current?.scrollTo(0, 0) }, [at, typed])
  const key = (e: KeyboardEvent) => {
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && people.length) { e.preventDefault(); setOn(e.key === 'ArrowDown' ? (at + 1) % people.length : at <= 0 ? people.length - 1 : at - 1) }
    else if (e.key === 'Enter' && picked) { e.preventDefault(); onOpen(picked.id) }
    else if (e.key === 'Escape') { e.stopPropagation(); onClose() }
  }
  return (
    <div class={`find-back${leaving ? ' leaving' : ''}`} inert={leaving || undefined} onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div class="find d-paper d-panel" role="dialog" aria-modal="true" aria-label="Find someone" onKeyDown={trapTab}>
        <div class="find-top">
          <input ref={input} class="d-field" type="search" value={q} placeholder="Name, place or year" aria-label="Find someone by name, place or year" role="combobox" list={undefined} aria-expanded={rows.length > 0} aria-controls="found" aria-autocomplete="list" aria-activedescendant={picked ? `hit-${picked.id}` : undefined} autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck={false} enterkeyhint="search" onInput={(e) => { const v = e.currentTarget.value; setQ(v); setOn(v.trim() ? 0 : -1) }} onKeyDown={key} />
          <p class="find-many d-small d-quiet" role="status">{many ? `${many} ${many === 1 ? 'person' : 'people'}` : ''}</p>
          <button class="find-close" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        {rows.length > 0 && <ul class={`found${typed ? '' : ' near'}`} id="found" role="listbox" aria-label="People" ref={list}>
          {rows.map(({ person: p, name, kin, note }) => !p ? (
            <li key={`no-${name}`} class={`d-row nobody-known${kin ? ' first' : ''}`} role="presentation"><span class="found-kin">{kin}</span><span class="print none" /><span class="d-name no-name">{name}</span></li>
          ) : (
            <li key={p.id} id={`hit-${p.id}`} class={`d-row${kin ? ' first' : ''}`} role="option" aria-selected={p === picked} aria-label={[name, p.name.known && p.id !== 'you' ? kinWord(f, p) : '', p.living && !p.born ? '' : lifespan(p), note].filter(Boolean).join(', ')} onClick={() => onOpen(p.id)}>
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
