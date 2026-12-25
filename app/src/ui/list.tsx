import { useMemo, useState } from 'preact/hooks'
import type { Family } from '../data/family.ts'
import { closeness, isSolid, lifespan, mainPlace, mainSpot, nameFor, sayPlace } from '../data/family.ts'
import { fold } from '../data/search.ts'
import type { Person, Picture } from '../data/types.ts'
import { FaceSlot, tidy, useFocusHere } from './bits.tsx'
import { useFinder } from './finder.tsx'
import { Icon } from './icons.tsx'
import { PersonBody, PersonHead } from './person.tsx'
import { Sheet } from './sheet.tsx'

type Sort = 'close' | 'name' | 'place'

/** The whole family as a list: no flying, no maps. A person opens over it, as they do over the map. */
export function ListView({ f, id, small, onOpen, onAll, onFly, onPicture, canFly }: { f: Family; small: boolean; id: string | null; onOpen(id: string): void; onAll(): void; onFly(id: string | null): void; onPicture(l: Picture[], i: number): void; canFly: boolean }) {
  const p = f.get(id)
  const head = useFocusHere<HTMLHeadingElement>(id, !!id)
  const [startsHere] = useState(!id), top = useFocusHere<HTMLHeadingElement>('everyone', startsHere)
  const lost = id && !p
  return (
    <>
      <div class={lost ? 'paper reading d-paper' : 'paper'} inert={(p && small) || undefined}>
        <nav class="paper-nav" aria-label="Pages">
          {lost ? <button class="d-text" onClick={onAll}><span>Everyone</span></button> : <span class="paper-title">{f.site.title}</span>}
          {canFly && !lost && <button class="btn dark" onClick={() => onFly(null)}><Icon name="everyone" />From above</button>}
        </nav>
        <main id="main">
          {lost ? <article class="page"><h1 ref={head} tabIndex={-1} class="d-title">We can’t find that person</h1><p class="d-read">The link may be old.</p></article>
            : <Everyone f={f} onOpen={onOpen} heading={top} />}
        </main>
      </div>
      {p && <div class="hud over-paper">
        <Sheet id={p.id} small={small} label={nameFor(f, p)} closeText="Close and go back to everyone" onClose={onAll} onInset={() => {}} head={<PersonHead f={f} p={p} heading={head} onPicture={onPicture} />}>
          <PersonBody f={f} p={p} onOpen={onOpen} onPicture={onPicture} onSee={canFly ? () => onFly(p.id) : null} />
        </Sheet>
      </div>}
    </>
  )
}

function groupName(back: number | null) {
  if (back === null) return 'Brothers, sisters, aunts, uncles and cousins'
  if (back === 1) return 'Your parents'
  if (back === 2) return 'Your grandparents'
  const g = back - 2
  return g <= 2 ? `Your ${'great-'.repeat(g)}grandparents` : `Your ${nth(g)} great-grandparents`
}
const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`

function Everyone({ f, onOpen, heading }: { f: Family; onOpen(id: string): void; heading: preact.Ref<HTMLHeadingElement> }) {
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<Sort>('close')
  const find = useFinder(f)
  const hits = useMemo(() => (q.trim() ? find(q, 500) : []), [f, q])
  const also = new Map(hits.filter((h) => h.also).map((h) => [h.person.id, h.also]))
  const groups = useMemo((): [string, Person[]][] => {
    if (q.trim()) return [['', hits.map((h) => h.person)]]
    const m = new Map<string, Person[]>()
    const add = (k: string, p: Person) => m.set(k, [...(m.get(k) ?? []), p])
    const byName = (a: Person, b: Person) => fold(a.name.last || a.name.full).localeCompare(fold(b.name.last || b.name.full)) || fold(a.name.first).localeCompare(fold(b.name.first)) || (b.born?.year ?? 0) - (a.born?.year ?? 0)
    if (sort === 'close') for (const p of [...f.shown].sort((a, b) => (a.back ?? 1.5) - (b.back ?? 1.5) || (a.back === null ? closeness(f, a) - closeness(f, b) : 0) || (b.born?.year ?? -1) - (a.born?.year ?? -1))) add(groupName(p.back), p)
    else if (sort === 'name') for (const p of [...f.shown].filter((x) => x.name.known).sort(byName)) add(fold(p.name.last || p.name.full).charAt(0).toUpperCase(), p)
    else {
      for (const p of [...f.shown].sort(byName)) add(mainPlace(p)?.split(', ').at(-1) ?? 'Place not known', p)
      return [...m].sort((a, b) => Number(a[0] === 'Place not known') - Number(b[0] === 'Place not known') || a[0].localeCompare(b[0]))
    }
    return [...m]
  }, [f, q, sort])
  const beside = f.beside.filter((p) => f.shown.includes(p)).length, total = f.shown.length - beside
  const found = groups.reduce((n, g) => n + g[1].length, 0)
  return (
    <div class="everyone">
      <h1 ref={heading} tabIndex={-1}>Everyone who led to you</h1>
      <p class="lead">{total} people, back to {f.first < 1000 ? 'the earliest' : `about ${Math.round(f.first / 10) * 10}`}{beside ? `, and ${beside} more relatives` : ''}.</p>
      <div class="tools">
        <label class="search"><Icon name="find" /><span class="sr">Find someone by name, place or year</span><input type="search" value={q} placeholder="A name, a place or a year" onInput={(e) => setQ(e.currentTarget.value)} autocomplete="off" autocorrect="off" spellcheck={false} /></label>
        {!q.trim() && <fieldset class="seg"><legend class="sr">Order</legend>{([['close', 'Closest first'], ['name', 'By name'], ['place', 'By place']] as const).map(([k, t]) => <label key={k}><input type="radio" name="order" checked={sort === k} onChange={() => setSort(k)} /><span>{t}</span></label>)}</fieldset>}
      </div>
      <p class="sr" role="status">{q.trim() ? `${found} found` : ''}</p>
      {!found && <div class="nobody"><p><b>Nobody here matches “{q.trim()}”</b></p><p>Old records spell names many ways. Try the first few letters, or a place.</p></div>}
      {groups.map(([name, ps]) => <section key={name} class="group">{name && <h2>{name} <small>{ps.length}</small></h2>}
        <ul class="rows">{ps.map((p) => <li key={p.id}><button onClick={() => onOpen(p.id)}><FaceSlot p={p} /><span class="row-name"><b>{nameFor(f, p)}{also.get(p.id) && <i>, {also.get(p.id)}</i>}</b><small>{q.trim() || sort !== 'close' ? tidy(f.relation(p)) : lifespan(p)}</small></span><span class="row-side"><span>{q.trim() || sort !== 'close' ? lifespan(p) : sayPlace(mainSpot(p)) ?? 'Place not known'}</span><small>{isSolid(p) ? (p.living ? '' : 'Every step has a source') : 'Family story'}</small></span></button></li>)}{!q.trim() && sort === 'close' && f.people.filter((c) => c.back !== null && ps[0]?.back === c.back + 1 && c.back < 3).flatMap((c) => c.parents.filter((x) => !x.id).map((x) => <li key={c.id + x.role} class="row-none"><FaceSlot /><span class="row-name"><b>{tidy(x.why ?? "We don't know").replace(/\.$/, '')}</b><small>{nameFor(f, c)}’s {x.role}</small></span></li>))}</ul>
      </section>)}
    </div>
  )
}
