import { useMemo } from 'preact/hooks'
import { type Family, closeness, lifespan } from '../data/family.ts'
import type { Person, Picture } from '../data/types.ts'
import { generation, kinWord, nameFor } from '../data/words.ts'
import { tidy, useFocusHere } from './bits.tsx'
import { PersonBody, PersonHead } from './person.tsx'
import { Sheet } from './sheet.tsx'

const BESIDE = ['', 'Brothers and sisters', 'Aunts, uncles and cousins']
/** The whole family by generation, closest first: whoever leads to Conor, then the brothers, sisters and cousins beside them. */
function generations(f: Family): { say: string; people: Person[]; beside: boolean }[] {
  const last = Math.max(...f.people.map((p) => p.back ?? 0)), out: { say: string; people: Person[]; beside: boolean }[] = []
  // In each generation his father's side comes first, and couples stay together.
  let level = [f.get('you')].flatMap((p) => p ?? []); const seen = new Set<Person>()
  for (let n = 1; n <= last; n++) {
    level = level.flatMap((p) => p.parents.flatMap((q) => f.get(q.id) ?? [])).filter((p) => p.back === n && !seen.has(p) && seen.add(p))
    const line = [...level, ...f.people.filter((p) => p.back === n && !seen.has(p) && seen.add(p))].filter((p) => f.shown.includes(p))
    const beside = f.beside.filter((p) => f.shown.includes(p) && Math.floor(closeness(f, p)) === n).sort((a, b) => closeness(f, a) - closeness(f, b) || (a.born?.year ?? 9999) - (b.born?.year ?? 9999))
    if (line.length) out.push({ say: generation(f, n), people: line, beside: false })
    if (beside.length) out.push({ say: BESIDE[n] ?? 'Beside them', people: beside, beside: true })
  }
  const put = new Set(out.flatMap((g) => g.people)), rest = f.beside.filter((p) => f.shown.includes(p) && !put.has(p))
  return rest.length ? [...out, { say: 'More of the family', people: rest, beside: true }] : out
}

/** Everybody's name on one plain page. It's only made when somebody asks for it, and it's the page for a keyboard or a screen reader. */
export function Everyone({ f, id, small, canFly, inert, onOpen, onClose, onSee, onPicture }: { f: Family; id: string | null; small: boolean; canFly: boolean; inert: boolean; onOpen(id: string): void; onClose(): void; onSee(id: string): void; onPicture(l: Picture[], i: number): void }) {
  const groups = useMemo(() => generations(f), [f]), p = f.get(id)
  const top = useFocusHere<HTMLHeadingElement>('everyone', !p), head = useFocusHere<HTMLHeadingElement>(id, !!p)
  return (
    <main class="every dw dw-wall" id="main" inert={inert || undefined}>
      <div class="every-in" inert={(p && small) || undefined}>
        <a class="every-home dw-part" href="#/">{f.site.title}</a>
        <h1 class="dw-person" ref={top} tabIndex={-1}>Everyone</h1>
        {id && !p && <p class="dw-fact" role="alert">We can’t find that person. The link may be old.</p>}
        {groups.map((g) => <section key={g.say + g.people[0].id}><h2 class="dw-part">{g.say}</h2>
          <ul>{g.people.map((x) => { const when = x.born || x.died ? lifespan(x) : ''; return <li key={x.id}><button onClick={() => onOpen(x.id)} aria-current={x === p || undefined}><span class="dw-name">{tidy(nameFor(f, x))}</span> <span class="dw-small">{tidy([g.beside ? kinWord(f, x) : '', when].filter(Boolean).join('. '))}</span></button></li> })}</ul>
        </section>)}
      </div>
      {p && <Sheet id={p.id} small={small} label={nameFor(f, p)} closeText="Close and go back to everyone" onClose={onClose} onInset={() => {}} head={<PersonHead f={f} p={p} heading={head} onPicture={onPicture} />}>
        <PersonBody f={f} p={p} onOpen={onOpen} onPicture={onPicture} onSee={canFly ? () => onSee(p.id) : null} />
      </Sheet>}
    </main>
  )
}
