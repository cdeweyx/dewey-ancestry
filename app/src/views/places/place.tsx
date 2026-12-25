import type { Ref } from 'preact'
import { useMemo, useState } from 'preact/hooks'
import { type Family, kinWord, nameFor } from '../../data/family.ts'
import type { Picture } from '../../data/types.ts'
import { altFor, faceOf, Picture as Img, tidy } from '../../ui/bits.tsx'
import { type Area, leaders, type Part, type Places, runsOf, type Stay, toldAs } from './count.ts'
import type { Chapter, Files } from './files.ts'
import { PlaceRow } from './list.tsx'
import { Shown } from './shown.tsx'
import { byPart, inside, lookOf, pictureById, moveFor, nextSay, shipLine, stayYears, yearsSay } from './say.ts'

interface Common { f: Family; places: Places; files: Files; person: string | null; small: boolean; heading: Ref<HTMLHeadingElement>; onPlace(path: string[]): void; onPerson(id: string): void; onPicture(l: Picture[], i: number): void }

/** One place, or one town in it: its picture, its years, a sentence, everybody in order, and where the ones who left went. */
export function PlacePage({ area, part, ...c }: Common & { area: Area; part: Part | null }) {
  const { f, places, files, small } = c, at = part ?? area, stays = at.stays, name = area.wide ? `Somewhere in ${area.name}` : at.name
  const look = lookOf(f, files, area.id, part?.id, small ? 360 : 700), words = files.words.places[part ? `${area.id}/${part.id}` : area.id]
  const says = words ?? (look.pic?.caption ? { text: look.pic.caption, label: look.pic.label } : null), told = toldAs(stays), runs = part ? runsOf(stays) : area.runs
  const groups = useMemo(() => (part ? [{ part: null, stays }] : byPart(area)), [area, part])
  const next = useMemo(() => { const all = leaders(places), i = all.indexOf(area); return all[(i + 1) % all.length] }, [area, places])
  return (
    <article class="pl-place">
      <figure class="pl-top">{look.pic ? <button aria-label="Open the picture" onClick={() => c.onPicture([look.pic!], 0)}><Shown look={look} name={name} width="(max-width: 760px) 100vw, 60vw" /></button> : <Shown look={look} name={name} width="(max-width: 760px) 100vw, 60vw" />}</figure>
      <header class="pl-head">
        <button class="dw-link pl-back" onClick={() => c.onPlace(part ? [area.id] : [])}>{part ? area.name : 'All Places'}</button>
        <h1 class="dw-person" ref={c.heading} tabIndex={-1}>{part?.around ? `Around ${inside(name)}` : name}</h1>
        <p class="dw-fact">{[part ? area.name : area.wide || area.country === area.name ? '' : area.country, yearsSay(runs)].filter(Boolean).join(', ')}{told && <span class="pl-told">{told}</span>}</p>
        {says && <p class="dw-story">{tidy(says.text)}{(says.label && says.label !== told) && <span class="pl-told">{says.label}</span>}</p>}
        {look.pic?.kind === 'From the time' && !words && <p class="dw-small">From the time</p>}
      </header>
      {words?.chapter && <Story {...c} chapter={words.chapter} />}
      {groups.map((g) => <People key={g.part?.id ?? 'rest'} {...c} area={area} part={g.part} stays={g.stays} title={g.part ? `${g.part.around ? 'Around ' : ''}${g.part.name}` : groups.length > 1 ? `Elsewhere in ${inside(area.name)}` : 'The Family Here'} />)}
      <Left {...c} area={area} stays={stays} />
      {next && next !== area && <nav class="pl-next" aria-label="The next place"><PlaceRow f={f} files={files} a={next} onPlace={(id) => c.onPlace([id])} /></nav>}
    </article>
  )
}

/** The first paragraph is there to read. The rest opens in place. */
function Story({ f, chapter, onPicture }: Common & { chapter: Chapter }) {
  const [all, setAll] = useState(false), pics = chapter.pictures.flatMap((x) => { const pic = pictureById(f, x.find); return pic ? [{ ...x, pic }] : [] })
  return (
    <section class="pl-story">
      <h2 class="dw-part">{tidy(chapter.title)}</h2>
      {(all ? chapter.paragraphs : chapter.paragraphs.slice(0, 1)).flatMap((t, i) => [
        <p key={i} class="dw-story">{tidy(t)}</p>,
        ...(all ? pics.filter((x) => x.after === i + 1) : []).map((x) => <figure key={x.find}><button class="dw-print" aria-label="Open the picture" onClick={() => onPicture(pics.map((q) => q.pic), pics.indexOf(x))} style={x.pic.max ? { maxWidth: `${x.pic.max}px` } : undefined}><Img pic={x.pic} class="pl-pic" width="(max-width: 760px) 90vw, 700px" alt={altFor(x.pic)} /></button><figcaption class="dw-small">{tidy(x.caption)}</figcaption></figure>),
      ])}
      {!all && chapter.paragraphs.length > 1 && <button class="dw-link pl-more" onClick={() => setAll(true)}>Read On</button>}
    </section>
  )
}

const FIRST = 8
function People({ f, area, part, stays, title, person, onPerson, onPlace }: Common & { area: Area; part: Part | null; stays: Stay[]; title: string }) {
  const twice = useMemo(() => { const n = new Map<string, number>(); for (const s of stays) { const k = nameFor(f, s.person); n.set(k, (n.get(k) ?? 0) + 1) } return n }, [stays])
  const [all, setAll] = useState(false), long = stays.length > FIRST + 4, show = long && !all && title !== 'The Family Here' ? stays.slice(0, FIRST) : stays
  return (
    <section class="pl-people">
      <h2 class="dw-part">{title}</h2>
      <ul>{show.map((s) => {
        const p = s.person, pic = faceOf(p), face = pic?.face, short = nameFor(f, p), sure = pic?.label && pic.label !== 'On record' ? pic.label : null
        return <li key={p.id}><button class="pl-person" aria-current={person === p.id || undefined} onClick={() => onPerson(p.id)}>
          <span><span class="dw-name">{twice.get(short)! > 1 && p.name.known && p.id !== 'you' ? tidy(p.name.full) : short}</span> {p.name.known && p.id !== 'you' && <span class="dw-small">{kinWord(f, p)}</span>}</span>
          <span class="dw-small pl-when">{stayYears(s)}{sure && <span class="pl-told">{sure}</span>}</span>
          {face ? <span class="dw-round is-small"><img alt="" src={face[0].src} loading="lazy" decoding="async" draggable={false} /></span> : <span />}
        </button></li>
      })}</ul>
      {show.length < stays.length && <button class="dw-link pl-more" onClick={() => (part ? onPlace([area.id, part.id]) : setAll(true))}>See All {stays.length}</button>}
    </section>
  )
}

/** Who left, and where they went: the way a Norwegian farm book ends each family. */
function Left({ f, places, files, area, stays, onPerson, onPlace }: Common & { area: Area; stays: Stay[] }) {
  const left = stays.filter((s) => s.next), said = new Set<unknown>()
  if (!left.length) return null
  return (
    <section class="pl-left">
      <h2 class="dw-part">Where They Went</h2>
      <ul>{left.map((s) => {
        const to = places.byId.get(s.next!.area)!, move = moveFor(files.words.moves, files.atlas, area.id, s), who = nameFor(f, s.person)
        if (move) { if (said.has(move)) return null; said.add(move) }
        const ship = files.atlas.voyages.find((v) => v.people.includes(s.person.id)), line = !move && ship ? shipLine(s.person, ship.ship) : undefined
        const there = to.stays.length > 1
        return <li key={s.person.id}>
          <button class="pl-who dw-name" onClick={() => onPerson(s.person.id)}><span class="dw-link">{who}</span></button>
          <p class="dw-fact">{move ? tidy(move.words) : <>{line && `${tidy(line.text)} `}{upper(nextSay(s, inside(to.wide ? `somewhere in ${to.name}` : to.name)))}.</>}{(move?.label ?? line?.label) && <span class="pl-told">{move?.label ?? line!.label}</span>}</p>
          {there && <button class="pl-to dw-small" onClick={() => onPlace([to.id])}><span class="dw-link">{to.name}</span></button>}
        </li>
      })}</ul>
    </section>
  )
}
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** The ships we know. A sentence for each from the family file's own lines, and no word that they were the only ones who crossed. */
export function Crossings(c: Common) {
  const { f, files, heading, onPlace, onPerson } = c, { voyages, ships = [] } = files.atlas, says = files.words.crossings
  const lines = (ids: string[], ship: string) => ids.flatMap((id) => { const p = f.get(id), l = shipLine(p, ship); return p && l ? [{ p, l }] : [] })
  return (
    <article class="pl-place pl-crossings">
      <header class="pl-head">
        <button class="dw-link pl-back" onClick={() => onPlace([])}>All Places</button>
        <h1 class="dw-person" ref={heading} tabIndex={-1}>The Crossings</h1>
        <p class="dw-story">{says ? tidy(says.text) : 'These are the ships we’ve found. Others in the family crossed too.'}{says?.label && <span class="pl-told">{says.label}</span>}</p>
      </header>
      {says?.chapter && <Story {...c} chapter={says.chapter} />}
      <ul class="pl-ships">{[...voyages.map((v) => ({ ...v, way: v.landed ? `${v.from.name} to ${v.to.name}` : `From ${v.from.name}, bound for ${v.to.name}` })), ...ships.map((v) => ({ ...v, way: '' }))].sort((a, b) => a.year - b.year).map((v) => (
        <li key={v.id}>
          <h2 class="dw-part">The {v.ship}</h2><p class="dw-small">{[v.way, v.year].filter(Boolean).join(', ')}<span class="pl-told">{v.label}</span></p>
          <ul>{lines(v.people, v.ship).map(({ p, l }) => <li key={p.id}><button class="pl-who dw-name" onClick={() => onPerson(p.id)}><span class="dw-link">{nameFor(f, p)}</span></button><p class="dw-fact">{tidy(l.text)}{l.label !== v.label && <span class="pl-told">{l.label}</span>}</p></li>)}</ul>
        </li>
      ))}</ul>
    </article>
  )
}
