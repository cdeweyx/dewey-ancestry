import type { CSSProperties } from 'preact'
import { useMemo } from 'preact/hooks'
import type { Family } from '../../data/family.ts'
import { AMERICA, type Area, inTurn, type Places, slug } from './count.ts'
import type { Files } from './files.ts'
import { landPic, Shown } from './shown.tsx'
import { tidy } from '../../ui/bits.tsx'
import { PictureRow } from '../../ui/picture-row.tsx'
import { dims, held, lookOf, sailings, shipShown, shipsSay, shotSays, underSay, whoSay, yearsBrief } from './say.ts'

interface Props { f: Family; places: Places; files: Files; /** who matches what's typed in Find Someone */ lit: ReadonlySet<string> | null; onPlace(id: string): void; /** asks for the map again, on a computer where it didn't come */ onRetry?: () => void }

/** The phone's Places: the biggest one edge to edge, the others as picture rows from the oldest, then every other place by country. There's no map to drag. */
export function List({ f, places, files, lit, onPlace, onRetry }: Props) {
  const lead = useMemo(() => inTurn(places), [places]), [first, ...others] = lead, look = first && lookOf(f, files, first.id), says = look ? shotSays(look) : ''
  const textOnly = f.site.madeUp && !look?.pic && !look?.land
  const rest = useMemo(() => {
    const by = new Map<string, Area[]>()
    for (const a of places.areas) if (!lead.includes(a)) by.set(a.country, [...(by.get(a.country) ?? []), a])
    // A country with nothing listed inside it would only say its own name twice, so those share one part at the end.
    const own = [...by].filter(([country, l]) => l.length === 1 && l[0].name === country).map(([, l]) => l[0])
    if (own.length > 1) { for (const a of own) by.delete(a.country); by.set('', own) }
    return [...by].map(([country, list]): [string, Area[]] => [country, list.sort((a, b) => Number(a.wide) - Number(b.wide) || a.name.localeCompare(b.name))]).sort((a, b) => Number(!a[0]) - Number(!b[0]) || Number(b[0] === AMERICA) - Number(a[0] === AMERICA) || b[1].length - a[1].length || a[0].localeCompare(b[0]))
  }, [places])
  return (
    <div class="pl-list" data-text-only={textOnly || undefined}>
      {onRetry && <div class="pl-gone" role="alert"><p class="dw-story">The map didn’t load.</p><button class="dw-link pl-more" onClick={onRetry}>Try Again</button></div>}
      {!places.areas.length && <p class="dw-story pl-empty">There are no places here yet.</p>}
      {first && <button class={`pl-first${dims(lit, first.stays) ? ' is-dim' : ''}`} data-place={first.id} onClick={() => onPlace(first.id)}>
        {!textOnly && <Shown look={look!} name={first.name} width="(max-width: 960px) 130vw, 720px" plain list />}
        <span class="pl-first-say">{says && <span class="dw-small">{tidy(says)}</span>}{' '}<span class="dw-person">{first.name}</span>{' '}<span class="dw-small">{held(underSay(first, yearsBrief(first.runs)))}</span></span>
      </button>}
      <ul class="pl-rows" role="list">
        {others.map((a) => <li key={a.id}><PlaceRow f={f} files={files} a={a} lit={lit} onPlace={onPlace} /></li>)}
        {(files.atlas.voyages.length > 0) && <li><div data-place="crossings"><PictureRow title="The Crossings" under={shipsSay(sailings(files.atlas))} pic={shipShown(f, files)} onPress={() => onPlace('crossings')} /></div></li>}
      </ul>
      {rest.map(([country, list]) => (
        <section key={country} aria-labelledby={`pl-in-${slug(country)}`}>
          <h2 class="dw-part" id={`pl-in-${slug(country)}`}>{country || 'Elsewhere'}</h2>
          <ul class="pl-lines" role="list">{list.map((a) => {
            const one = a.stays.length === 1 ? a.stays[0].person : null, name = a.wide && country ? `Somewhere in ${a.name}` : a.name
            return <li key={a.id}><button class={`pl-line${one ? ' is-one' : ''}${dims(lit, a.stays) ? ' is-dim' : ''}`} data-place={a.id} onClick={() => onPlace(a.id)}><span class="dw-name">{name}{one && <span class="sr">,</span>}</span> <span class="dw-small">{one ? tidy(whoSay(f, one)) : held(yearsBrief(a.runs))}</span></button></li>
          })}</ul>
        </section>
      ))}
    </div>
  )
}

/** One place as the picture row the Timeline uses too. */
export function PlaceRow({ f, files, a, lit = null, onPlace }: { f: Family; files: Files; a: Area; lit?: ReadonlySet<string> | null; onPlace(id: string): void }) {
  const { pic, shot, land: big } = lookOf(f, files, a.id), trim = (pic && !pic.whole && shot?.trim) || 0, land = files.lands?.row?.[a.id] ?? big
  return <div class={`${pic ? '' : 'is-land'}${trim ? ' is-trimmed' : ''}${dims(lit, a.stays) ? ' is-dim' : ''}`} style={{ '--trim': trim } as CSSProperties} data-place={a.id}><PictureRow title={a.name} under={held(underSay(a, yearsBrief(a.runs)))} pic={pic ?? (land && landPic(land))} onPress={() => onPlace(a.id)} /></div>
}
