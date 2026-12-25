import type { ComponentChildren, Ref } from 'preact'
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import { closeness, type Family, kinWord, nameFor } from '../../data/family.ts'
import type { Picture } from '../../data/types.ts'
import { altFor, faceOf, picName, Picture as Img, tidy } from '../../ui/bits.tsx'
import { type Area, inTurn, type Part, type Places, runsOf, type Stay, toldAs } from './count.ts'
import type { Chapter, Files } from './files.ts'
import { PlaceRow } from './list.tsx'
import { Shown } from './shown.tsx'
import { byPart, inside, leaving, lookOf, pictureById, nextSay, shipLine, stayYears, yearsSay } from './say.ts'

interface Common { f: Family; places: Places; files: Files; person: string | null; small: boolean; heading: Ref<HTMLHeadingElement> | null; onPlace(path: string[]): void; onPerson(id: string): void; onPicture(l: Picture[], i: number): void }

/** How sure we are, after the words it's about. The space keeps the two apart when they're read aloud. */
const Told = ({ children }: { children: ComponentChildren }) => <>{' '}<span class="pl-told">{children}</span></>

/** One place, or one town in it: its picture, its years, a sentence, everybody in order, and where the ones who left went. */
export function PlacePage({ area, part, ...c }: Common & { area: Area; part: Part | null }) {
  const { f, places, files, small } = c, at = part ?? area, stays = at.stays, name = area.wide ? `Somewhere in ${area.name}` : at.name
  const look = lookOf(f, files, area.id, part?.id, small ? 360 : 700), words = files.words.places[part ? `${area.id}/${part.id}` : area.id]
  const says = words ?? (look.pic?.caption ? { text: look.pic.caption, label: look.pic.label } : null), told = toldAs(stays), runs = part ? runsOf(stays) : area.runs
  const groups = useMemo(() => (part ? [{ part: null, stays }] : byPart(area)), [area, part])
  const next = useMemo(() => { const all = inTurn(places), i = all.indexOf(area); return all[(i + 1) % all.length] }, [area, places])
  const picture = (look.pic || look.land) && <figure class="pl-top">{look.pic ? <button aria-label={`Open the picture: ${picName(look.pic)}`} onClick={() => c.onPicture([look.pic!], 0)}><Shown look={look} name={name} width="(max-width: 760px) 100vw, 60vw" /></button> : <Shown look={look} name={name} width="(max-width: 760px) 100vw, 60vw" />}</figure>
  const says1 = says && <p class="dw-story">{tidy(says.text)}{(says.label && says.label !== told) && <Told>{says.label}</Told>}</p>
  const time = look.pic?.kind === 'From the time' && !words && <p class="dw-small">From the time</p>
  const back = (!small || part) && <button class="dw-link pl-back" onClick={() => c.onPlace(part ? [area.id] : [])}>{part ? area.name : 'All Places'}</button>
  const top = <>
    <h1 class="dw-person" ref={c.heading} tabIndex={-1}>{part?.around ? `Around ${inside(name)}` : name}</h1>
    <p class="dw-fact">{[part ? area.name : area.wide || area.country === area.name ? '' : area.country, yearsSay(runs)].filter(Boolean).join(', ')}{told && <Told>{told}</Told>}</p>
  </>
  const all = groups.map((g) => <People key={g.part?.id ?? 'rest'} {...c} area={area} part={g.part} stays={g.stays} title={g.part ? `${g.part.around ? 'Around ' : ''}${g.part.name}` : groups.length > 1 ? `Elsewhere in ${inside(area.name)}` : 'The Family Here'} />)
  const chapter = words?.chapter && <Story {...c} chapter={words.chapter} />, left = <Left {...c} area={area} part={part} stays={stays} />
  const then = next && next !== area && <nav class="pl-next" aria-labelledby="pl-next"><p class="dw-small dw-quiet" id="pl-next">Next</p><PlaceRow f={f} files={files} a={next} onPlace={(id) => c.onPlace([id])} /></nav>
  if (small) return (
    <article class="pl-place">
      <header class="pl-head">{back}{top}</header>
      {picture}
      <Nearest {...c} stays={stays}>{all}</Nearest>
      {(says1 || time) && <div>{says1}{time}</div>}
      {chapter}{left}{then}
    </article>
  )
  return (
    <article class="pl-place">
      {picture}
      <header class="pl-head">{back}{top}{says1}{time}</header>
      {chapter}{all}{left}{then}
    </article>
  )
}

const FEW = 4
/** On a phone, the four nearest to Conor, and everybody else one press away. */
function Nearest({ children, stays, ...c }: Common & { stays: Stay[]; children: ComponentChildren }) {
  const [all, setAll] = useState(false), box = useRef<HTMLDivElement>(null)
  const near = useMemo(() => [...stays].sort((a, b) => closeness(c.f, a.person) - closeness(c.f, b.person)).slice(0, FEW), [stays])
  useLayoutEffect(() => { if (all) box.current?.querySelector<HTMLElement>('.pl-person')?.focus({ preventScroll: true }) }, [all])
  if (all) return <div class="pl-everyone" ref={box}>{children}</div>
  return (
    <section class="pl-people">
      <h2 class="pl-quiet">The Family Here</h2>
      <Rows {...c} stays={stays.length <= FEW + 2 ? stays : near} />
      {stays.length > FEW + 2 && <button class="dw-link pl-more" onClick={() => setAll(true)}>All {stays.length} People</button>}
    </section>
  )
}

/** The first paragraph is there to read. The rest opens in place. */
function Story({ f, chapter, plain, onPicture }: Common & { chapter: Chapter; /** the page already has this title */ plain?: boolean }) {
  const [all, setAll] = useState(false), pics = chapter.pictures.flatMap((x) => { const pic = pictureById(f, x.find); return pic ? [{ ...x, pic }] : [] })
  // The button is gone once it's pressed, so the first new paragraph takes the focus.
  const more = useRef<HTMLParagraphElement>(null)
  useLayoutEffect(() => { if (all) more.current?.focus({ preventScroll: true }) }, [all])
  return (
    <section class="pl-story">
      {!plain && <h2 class="dw-part">{tidy(chapter.title)}</h2>}
      {(all ? chapter.paragraphs : chapter.paragraphs.slice(0, 1)).flatMap((t, i) => [
        <p key={i} class="dw-story" ref={i === 1 ? more : undefined} tabIndex={i === 1 ? -1 : undefined}>{tidy(t)}</p>,
        ...(all ? pics.filter((x) => x.after === i + 1) : []).map((x) => <figure key={x.find}><button class="dw-print" aria-label={`Open the picture: ${picName(x.pic)}`} onClick={() => onPicture(pics.map((q) => q.pic), pics.indexOf(x))} style={x.pic.max ? { maxWidth: `${x.pic.max}px` } : undefined}><Img pic={x.pic} class="pl-pic" width="(max-width: 760px) 90vw, 700px" alt={altFor(x.pic)} /></button><figcaption class="dw-small">{tidy(x.caption)}</figcaption></figure>),
      ])}
      {!all && chapter.paragraphs.length > 1 && <button class="dw-link pl-more" onClick={() => setAll(true)}>Read On</button>}
    </section>
  )
}

/** People, one to a row. A phone leaves out their years here, which their own page has. */
function Rows({ f, stays, among = stays, small, person, onPerson, from = -1 }: Pick<Common, 'f' | 'small' | 'person' | 'onPerson'> & { stays: Stay[]; /** everybody they're listed with, to tell two of one name apart */ among?: Stay[]; /** the row that takes the focus, once more are showing */ from?: number }) {
  const twice = useMemo(() => { const n = new Map<string, number>(); for (const s of among) { const k = nameFor(f, s.person); n.set(k, (n.get(k) ?? 0) + 1) } return n }, [among])
  const list = useRef<HTMLUListElement>(null)
  useLayoutEffect(() => { if (from >= 0) list.current?.querySelectorAll<HTMLElement>('.pl-person')[from]?.focus({ preventScroll: true }) }, [from])
  return (
    <ul ref={list} role="list">{stays.map((s) => {
      const p = s.person, pic = faceOf(p), face = pic?.face, short = nameFor(f, p), sure = pic?.label && pic.label !== 'On record' ? pic.label : null, when = !small && stayYears(s)
      return <li key={p.id}><button class="pl-person" aria-current={person === p.id || undefined} onClick={() => onPerson(p.id)}>
        <span class="pl-who-is"><span class="dw-name">{twice.get(short)! > 1 && p.name.known && p.id !== 'you' ? tidy(p.name.full) : short}</span>{' '}{p.name.known && p.id !== 'you' && <span class="dw-small">{tidy(kinWord(f, p))}</span>}{small && sure && <Told>{sure}</Told>}</span>{' '}
        {!small && <span class="dw-small pl-when">{when}{sure && <Told>{sure}</Told>}</span>}
        {face ? <span class="dw-round is-small"><img alt="" src={face[0].src} loading="lazy" decoding="async" draggable={false} /></span> : <span />}
      </button></li>
    })}</ul>
  )
}

const FIRST = 8
function People({ area, part, stays, title, ...c }: Common & { area: Area; part: Part | null; stays: Stay[]; title: string }) {
  const [all, setAll] = useState(false), long = !c.small && stays.length > FIRST + 4, show = useMemo(() => (long && !all && title !== 'The Family Here' ? stays.slice(0, FIRST) : stays), [stays, all, long])
  return (
    <section class="pl-people">
      <h2 class="dw-part">{title}</h2>
      <Rows {...c} stays={show} among={stays} from={all ? FIRST : -1} />
      {show.length < stays.length && <button class="dw-link pl-more" onClick={() => (part ? c.onPlace([area.id, part.id]) : setAll(true))}>See All {stays.length}</button>}
    </section>
  )
}

/** Who left, and where they went: the way a Norwegian farm book ends each family. */
function Left({ f, places, files, area, part, stays, onPerson, onPlace }: Common & { area: Area; part: Part | null; stays: Stay[] }) {
  const left = useMemo(() => leaving(places, files.atlas, files.words.moves, area.id, part?.id ?? null, stays), [places, files, area, part])
  if (!left.length) return null
  return (
    <section class="pl-left">
      <h2 class="dw-part">Where They Went</h2>
      <ul role="list">{left.map(({ who, move, to }) => {
        const s = who[0], end = places.byId.get(to.at(-1)![0]), ship = move ? undefined : files.atlas.voyages.find((v) => v.people.includes(s.person.id)), line = ship && shipLine(s.person, ship.ship)
        const ways = to.flatMap((p) => { const a = places.byId.get(p[0]), t = p[1] ? a?.parts.find((x) => x.id === p[1]) : a; return t && t.stays.length > 1 ? [{ path: p, name: t.name }] : [] })
        return <li key={s.person.id}>
          <div class="pl-whos">{who.map((w) => <button key={w.person.id} class="pl-who dw-name" onClick={() => onPerson(w.person.id)}><span class="dw-link">{nameFor(f, w.person)}</span></button>)}</div>
          <p class="dw-fact">{move ? tidy(move.words) : <>{line && `${tidy(line.text)} `}{end && upper(nextSay(s, inside(end.wide ? `somewhere in ${end.name}` : end.name)))}.</>}{(move?.label ?? line?.label) && <Told>{move?.label ?? line!.label}</Told>}</p>
          {ways.length > 0 && <div class="pl-tos">{ways.map((w) => <button key={w.path.join('/')} class="pl-to dw-small" onClick={() => onPlace(w.path)}><span class="dw-link">{w.name}</span></button>)}</div>}
        </li>
      })}</ul>
    </section>
  )
}
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** The ships we know. The chapter tells it. Until there is one, each ship has the family file's own lines, and no word that they were the only ones who crossed. */
export function Crossings(c: Common) {
  const { f, files, heading, small, onPlace, onPerson } = c, { voyages, ships = [] } = files.atlas, says = files.words.crossings
  const lines = (ids: string[], ship: string) => ids.flatMap((id) => { const p = f.get(id), l = shipLine(p, ship); return p && l ? [{ p, l }] : [] })
  return (
    <article class="pl-place pl-crossings">
      <header class="pl-head">
        {!small && <button class="dw-link pl-back" onClick={() => onPlace([])}>All Places</button>}
        <h1 class="dw-person" ref={heading} tabIndex={-1}>The Crossings</h1>
        <p class="dw-story">{says ? tidy(says.text) : 'These are the ships we’ve found. Others in the family crossed too.'}{says?.label && <Told>{says.label}</Told>}</p>
      </header>
      {says?.chapter && <Story {...c} chapter={says.chapter} plain />}
      <ul class="pl-ships" role="list">{[...voyages.map((v) => ({ ...v, way: v.landed ? `${v.from.name} to ${v.to.name}` : `From ${v.from.name}, bound for ${v.to.name}` })), ...ships.map((v) => ({ ...v, way: '' }))].sort((a, b) => a.year - b.year).map((v) => (
        <li key={v.id}>
          <h2 class="dw-part">The {v.ship}</h2><p class="dw-small">{[v.way, v.year].filter(Boolean).join(', ')}<Told>{v.label}</Told></p>
          <ul role="list">{lines(v.people, v.ship).map(({ p, l }) => <li key={p.id}><button class="pl-who dw-name" onClick={() => onPerson(p.id)}><span class="dw-link">{nameFor(f, p)}</span></button>{!says?.chapter && <p class="dw-fact">{tidy(l.text)}{l.label !== v.label && <Told>{l.label}</Told>}</p>}</li>)}</ul>
        </li>
      ))}</ul>
    </article>
  )
}
