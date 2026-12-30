import type { ComponentChildren, CSSProperties, Ref } from 'preact'
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import { type Family, firstName } from '../../data/family.ts'
import type { Person, Picture } from '../../data/types.ts'
import { kinWord, nameFor } from '../../data/words.ts'
import { altFor, Round, picName, Picture as Img, tidy } from '../../ui/bits.tsx'
import { Unsure, Words } from '../../ui/unsure.tsx'
import { type Area, type Atlas, inTurn, type Part, type Places, runsOf, type Span, type Stay, unplaced } from './count.ts'
import type { Chapter, Paragraph, Files } from './files.ts'
import { PlaceRow } from './list.tsx'
import { Shown } from './shown.tsx'
import { aboard, afterName, byPart, cantPlace, held, inside, leaving, lookOf, nearest, opening, pictureById, nextSay, type Sailing, sailings, shipLine, shipsSay, shotSays, stayYears, underSay, yearsSay } from './say.ts'

interface Common { f: Family; small: boolean; places: Places; files: Files; person: string | null; lit: ReadonlySet<string> | null; heading: Ref<HTMLHeadingElement> | null; onPlace(path: string[]): void; onPerson(id: string): void; onPicture(l: Picture[], i: number): void }

/** One place, or one town in it: its picture, the nearest people, its story, and where the ones who left went. A phone and a computer have the same page. */
export function PlacePage({ area, part, ...c }: Common & { area: Area; part: Part | null }) {
  const { f, places, files } = c, at = part ?? area, stays = at.stays, name = area.wide ? `Somewhere in ${area.name}` : at.name
  const look = lookOf(f, files, area.id, part?.id), words = files.words.places[part ? `${area.id}/${part.id}` : area.id], under = shotSays(look), wide = '(max-width: 760px) 100vw, 500px'
  // The arrows go through the place's pictures: its own, then its story's.
  const pics = [...new Set([look.pic, ...(words?.chapter?.pictures ?? []).map((x) => pictureById(f, x.find))])].filter((x) => !!x)
  const groups = useMemo(() => (part ? [{ part: null, stays }] : byPart(area)), [area, part])
  const next = useMemo(() => { const all = inTurn(places), i = all.indexOf(area); return all[(i + 1) % all.length] }, [area, places])
  const all = groups.map((g) => <People key={g.part?.id ?? 'rest'} {...c} area={area} part={g.part} stays={g.stays} title={g.part ? `${g.part.around ? 'Around ' : ''}${g.part.name}` : groups.length > 1 ? `Elsewhere in ${inside(area.name)}` : 'The Family Here'} />)
  return (
    <article class="pl-place">
      <header class="pl-head">
        {part && <button class="dw-link pl-back" onClick={() => c.onPlace([area.id])}>{area.name}</button>}
        <h1 class="dw-person" ref={c.heading} tabIndex={-1}>{part?.around ? `Around ${inside(name)}` : name}</h1>
        <p class="dw-fact">{held(underSay(area, yearsSay(part ? runsOf(stays) : area.runs)))}</p>
      </header>
      {(look.pic || look.land) && <figure class="pl-top">
        {look.pic ? <button data-pic={look.pic.id} aria-label={`Open the Picture: ${picName(look.pic)}`} onClick={() => c.onPicture(pics, pics.indexOf(look.pic!))}><Shown look={look} name={name} width={wide} /></button> : <Shown look={look} name={name} width={wide} />}
        {under && <figcaption class="dw-small">{tidy(under)}</figcaption>}
      </figure>}
      <Nearest {...c} stays={stays}>{all}</Nearest>
      {words && !words.chapter && <div><p class="dw-story"><Words text={tidy(words.text)} unsure={words.unsure} /></p></div>}
      {words?.chapter && <Story {...c} chapter={words.chapter} before={look.pic} />}
      <Left {...c} area={area} part={part} stays={stays} />
      {next && next !== area && <nav class="pl-next" aria-labelledby="pl-next"><p class="dw-small dw-quiet" id="pl-next">Next</p><PlaceRow f={f} files={files} a={next} onPlace={(id) => c.onPlace([id])} /></nav>}
    </article>
  )
}
/** Whoever we can't put on the map, by country. */
export function Somewhere(c: Common) {
  const lost = unplaced(c.places)
  return (
    <article class="pl-place">
      <header class="pl-head"><h1 class="dw-person" ref={c.heading} tabIndex={-1}>{cantPlace(lost.reduce((n, a) => n + a.stays.length, 0))}</h1></header>
      {lost.map((a) => <section class="pl-people" key={a.id}><h2 class="dw-part">{a.name}</h2><Rows {...c} stays={a.stays} when /></section>)}
    </article>
  )
}

// The control expands in place, sometimes well below the first new name.
function focusRow(row?: HTMLElement | null) {
  row?.scrollIntoView({ block: 'nearest' })
  row?.focus({ preventScroll: true })
}

const FEW = 4
/** The four nearest to Conor, and everybody else one press away. */
function Nearest({ children, stays, ...c }: Common & { stays: Stay[]; children: ComponentChildren }) {
  const [all, setAll] = useState(false), box = useRef<HTMLDivElement>(null)
  const near = useMemo(() => nearest(c.f, stays).slice(0, FEW), [stays])
  useLayoutEffect(() => { if (all) focusRow(box.current?.querySelector<HTMLElement>('.pl-person')) }, [all])
  if (all) return <div class="pl-everyone" ref={box}>{children}</div>
  return (
    <section class="pl-people">
      <h2 class="pl-quiet">The Family Here</h2>
      <Rows {...c} stays={stays.length <= FEW + 2 ? stays : near} />
      {stays.length > FEW + 2 && <button class="dw-link pl-more" onClick={() => setAll(true)}>Everyone Here</button>}
    </section>
  )
}

/** The first paragraph is there to read. The rest opens in place. */
function Story({ f, chapter, plain, shown, before, onPicture }: Common & { chapter: Chapter; /** the place's own picture, which the arrows start with */ before?: Picture | null; /** the page already has this title, and more under it, so only the first lines are there to read */ plain?: boolean; /** the picture that's already at the top of the page */ shown?: string }) {
  const [all, setAll] = useState(false), told = chapter.paragraphs.map((t) => (typeof t === 'string' ? { text: t } : t) as Paragraph), pics = chapter.pictures.flatMap((x) => { const pic = pictureById(f, x.find); return pic ? [{ ...x, pic }] : [] })
  // The button is gone once it's pressed, so the first new paragraph takes the focus.
  const more = useRef<HTMLParagraphElement>(null)
  useLayoutEffect(() => { if (all) more.current?.focus({ preventScroll: true }) }, [all])
  const [first, rest] = plain ? opening(told[0]?.text ?? '') : [told[0]?.text ?? '', '']
  return (
    <section class="pl-story">
      {!plain && <h2 class="dw-part">{tidy(chapter.title)}</h2>}
      {(all ? told : told.slice(0, 1)).flatMap((t, i) => [
        i ? <p key={i} class="dw-story" ref={i === 1 && !rest ? more : undefined} tabIndex={i === 1 && !rest ? -1 : undefined}><Words text={tidy(t.text)} unsure={t.unsure} /></p>
          : <p key={i} class="dw-story">{all && rest ? <>{tidy(first)}<span ref={more} tabIndex={-1}> <Words text={tidy(rest)} unsure={t.unsure} /></span></> : <Words text={tidy(first)} unsure={t.unsure} />}</p>,
        ...(all ? pics.filter((x) => x.after === i + 1 && x.find !== shown) : []).map((x) => <figure key={x.find}><button class="dw-print" data-pic={x.pic.id} aria-label={`Open the Picture: ${picName(x.pic)}`} onClick={() => { const all = [...new Set([...(before ? [before] : []), ...pics.map((q) => q.pic)])]; onPicture(all, all.indexOf(x.pic)) }} style={x.pic.max ? { maxWidth: `${x.pic.max}px` } : undefined}><Img pic={x.pic} class="pl-pic" width="(max-width: 760px) 90vw, 700px" alt={altFor(x.pic)} /></button><figcaption class="dw-small">{tidy(x.caption)}</figcaption></figure>),
      ])}
      {!all && (told.length > 1 || rest) && <button class="dw-link pl-more" onClick={() => setAll(true)}>Read On</button>}
    </section>
  )
}

/** People, one to a row. */
function Rows({ f, stays, person, lit, onPerson, from = -1, when }: Pick<Common, 'f' | 'person' | 'lit' | 'onPerson'> & { stays: (Span & { person: Stay['person'] })[]; /** the row that takes the focus, once more are showing */ from?: number; /** with their years here */ when?: boolean }) {
  const list = useRef<HTMLUListElement>(null)
  useLayoutEffect(() => { if (from >= 0) focusRow(list.current?.querySelectorAll<HTMLElement>('.pl-person')[from]) }, [from])
  return (
    <ul ref={list} role="list">{stays.map((s) => {
      const p = s.person, name = nameFor(f, p), who = kinWord(f, p), says = [who !== name && who, when && stayYears(s)].filter(Boolean).join(', ')
      return <li key={p.id}><button class={`pl-person${lit && !lit.has(p.id) ? ' is-dim' : ''}`} aria-current={person === p.id || undefined} onClick={() => onPerson(p.id)}>
        <span class="pl-who-is"><span class="dw-name">{tidy(name)}</span>{' '}{says && <span class="dw-small">{tidy(says)}</span>}</span>{' '}
        <Round p={p} />
      </button></li>
    })}</ul>
  )
}

const FIRST = 8
function People({ area, part, stays, title, ...c }: Common & { area: Area; part: Part | null; stays: Stay[]; title: string }) {
  const [all, setAll] = useState(false), long = stays.length > FIRST + 4 && title !== 'The Family Here', show = useMemo(() => (long && !all ? stays.slice(0, FIRST) : stays), [stays, all, long])
  return (
    <section class="pl-people">
      <h2 class="dw-part">{title}</h2>
      <Rows {...c} stays={show} from={all ? FIRST : -1} when />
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
        const x = who[0], end = places.byId.get(to.at(-1)![0]), ship = move ? undefined : files.atlas.voyages.find((v) => v.people.includes(x.person.id)), line = ship && shipLine(x.person, ship.ship)
        const ways = to.flatMap((p) => { const a = places.byId.get(p[0]), t = p[1] ? a?.parts.find((q) => q.id === p[1]) : a; return t ? [{ path: p, name: t.name }] : [] })
        return <li key={x.person.id} class="dw-story">
          {move ? <Linked text={tidy(move.words)} ways={[...ways.map((w) => ({ name: inside(w.name), go: () => onPlace(w.path) })), ...move.people.flatMap((id) => f.get(id) ?? []).map((p) => ({ name: calledIn(tidy(move.words), f, p), say: twin(f, stays, p), go: () => onPerson(p.id) })).filter((w) => w.name)]} /> : <><button class="pl-in dw-link" onClick={() => onPerson(x.person.id)}>{nameFor(f, x.person)}</button>{line ? ` ${afterName(tidy(line.text))} ` : x.next?.kind === 'died' ? ' ' : ' was '}{end && <Linked text={`${line ? `${firstName(x.person)}${x.next?.kind === 'died' ? '' : ' was'} ` : ''}${nextSay(x, there(end))}.`} ways={ways.map((w) => ({ name: inside(w.name), go: () => onPlace(w.path) }))} />}</>}
          <Unsure why={move ? move.unsure : line?.unsure} />
        </li>
      })}</ul>
    </section>
  )
}
/** What a sentence calls somebody: the whole name, or the first and last, or only the first, as in "Amos and Hannah Merrow". */
function calledIn(text: string, f: Family, p: Person): string {
  const full = tidy(nameFor(f, p)), first = tidy(firstName(p))
  return [full, `${first} ${full.split(' ').at(-1)}`, first].find((n) => n.trim() && text.includes(n)) ?? ''
}
/** The whole name, when somebody else here has the same first and last. */
function twin(f: Family, stays: Stay[], p: Person): string | undefined {
  const short = (q: Person) => `${firstName(q)} ${nameFor(f, q).split(' ').at(-1)}`
  return stays.some((s) => s.person !== p && short(s.person) === short(p)) ? tidy(nameFor(f, p)) : undefined
}
const there = (a: Area) => inside(a.wide ? `somewhere in ${a.name}` : a.name)
/** The first time a sentence names a place or a person with a page, the name opens it. */
function Linked({ text, ways }: { text: string; ways: { name: string; /** to say instead */ say?: string; go(): void }[] }) {
  let rest = text; const out: ComponentChildren[] = []
  for (;;) {
    const hit = ways.map((w) => ({ w, name: w.name, i: rest.indexOf(w.name) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i)[0]
    if (!hit) break
    // A comma right after a name stays on its line.
    const after = rest.slice(hit.i + hit.name.length), mark = /^[.,;:]*/.exec(after)![0]
    out.push(rest.slice(0, hit.i), <span key={hit.name} class="pl-kept"><button class="pl-in dw-link" onClick={hit.w.go}>{hit.w.say ?? hit.name}</button>{mark}</span>)
    rest = after.slice(mark.length); ways = ways.filter((w) => w !== hit.w)
  }
  return <>{out}{rest}</>
}

/** A page of a ship's list, cut to the family's own lines and set edge to edge, or the ship itself. Pressed, it opens whole. */
function Paper({ pic, cuts, says, short, onPress }: { pic: Picture; cuts: Atlas['cuts']; /** only their own lines, when there's more to read under it */ short?: boolean; /** a few words under it, when nothing beside it says what it is */ says?: boolean; onPress(): void }) {
  const cut = pic.whole ? undefined : pic.line?.wide, shape = cut ? pic.line!.shape ?? 2 : pic.width / pic.height, row = pic.line?.row
  const own = pic.whole ? undefined : cuts?.[pic.id], how = own && (cut ?? pic.sizes).some((s) => s.src.includes(own.of)) ? own : null, keep = how && ((short && how.short) || how.keep), part = (n: number) => `${(100 * n).toFixed(2)}%`
  const ink = <Img pic={cut ? { ...pic, sizes: cut, width: 1000, height: Math.round(1000 / shape) } : pic} class={`pl-ink${short && !pic.whole && !keep && shape < 2.9 ? ' is-short' : ''}`} width="(max-width: 760px) 100vw, 500px" alt={altFor(pic)} />
  return (
    <figure class="pl-top pl-paper" style={{ '--at': `50% ${row ? Math.round(100 * Math.min(1, row[0] + row[1] / 2)) : 50}%` }}>
      <button data-pic={pic.id} aria-label={`Open the Picture: ${picName(pic)}`} onClick={onPress} style={pic.max && !cut ? { maxWidth: `${pic.max}px` } : undefined}>{keep ? <span class="pl-cut" style={{ aspectRatio: `${shape / keep[1]}`, '--up': part(-keep[0] / keep[1]) } as CSSProperties}>{ink}{!short && how.lines?.map(([x, y, w, h]) => <i key={y} class="dw-mark" aria-hidden="true" style={{ left: part(x), top: part((y - keep[0]) / keep[1]), width: part(w), height: part(h / keep[1]) }} />)}</span> : ink}</button>
      {says && <figcaption class="dw-small">{picName(pic)}</figcaption>}
    </figure>
  )
}
const wayOf = (s: Sailing) => [s.way, s.year].filter(Boolean).join(', ')

/** One ship: its way and year, its list or the ship when we hold a picture of that very one, and who was on it. */
export function ShipPage({ ship, ...c }: Common & { ship: Sailing }) {
  const pic = ship.pictures.map((id) => pictureById(c.f, id)).find((x) => x), stays = ship.people.flatMap((id) => { const p = c.f.get(id); return p ? [{ person: p, from: null, to: null }] : [] })
  return (
    <article class="pl-place">
      <header class="pl-head">
        <h1 class="dw-person" ref={c.heading} tabIndex={-1}>The {ship.ship}</h1>
        <p class="dw-fact"><Words text={held(wayOf(ship))} unsure={ship.unsure} /></p>
      </header>
      {pic && <Paper pic={pic} cuts={c.files.atlas.cuts} says onPress={() => c.onPicture([pic], 0)} />}
      <section class="pl-people"><h2 class="pl-quiet">On This Ship</h2><Rows {...c} stays={stays} /></section>
      <button class="dw-link pl-more" onClick={() => c.onPlace(['crossings'])}>All the Crossings</button>
    </article>
  )
}

/** The ships we know. The chapter tells it. Until there is one, each ship has the family file's own lines. */
export function Crossings(c: Common) {
  const { f, files, heading, onPerson, onPlace } = c, all = sailings(files.atlas), says = files.words.crossings
  const lines = (ids: string[], ship: string) => ids.flatMap((id) => { const p = f.get(id), l = shipLine(p, ship); return p && l ? [{ p, l }] : [] })
  // The first paragraph's own picture leads the page.
  const pics = says?.chapter?.pictures.flatMap((x) => { const pic = pictureById(f, x.find); return pic ? [{ after: x.after, pic }] : [] }) ?? [], top = pics.find((x) => x.after === 1)?.pic
  return (
    <article class="pl-place pl-crossings">
      <header class="pl-head">
        <h1 class="dw-person" ref={heading} tabIndex={-1}>The Crossings</h1>
        {all.length > 0 && <p class="dw-fact">{shipsSay(all)}</p>}
        {says && !says.chapter && <p class="dw-story"><Words text={tidy(says.text)} unsure={says.unsure} /></p>}
      </header>
      {top && <Paper pic={top} cuts={files.atlas.cuts} short onPress={() => c.onPicture(pics.map((x) => x.pic), pics.findIndex((x) => x.pic === top))} />}
      {says?.chapter && <Story {...c} chapter={says.chapter} plain shown={top?.id} />}
      <ul class="pl-ships" role="list">{all.map((v) => {
        const { named, more } = aboard(v.people.flatMap((id) => f.get(id) ?? []))
        return <li key={v.id}>
          <h2 class="dw-part"><button class="pl-to-ship" data-place={`crossings/${v.id}`} onClick={() => onPlace(['crossings', v.id])}><span class="dw-link">The {v.ship}</span></button></h2><p class="dw-small"><Words text={wayOf(v)} unsure={v.unsure} /></p>
          {says?.chapter ? <><Rows {...c} stays={named.map((person) => ({ person, from: null, to: null }))} />{more && <button class="dw-link pl-more" aria-label={`${more} on the ${v.ship}`} onClick={() => onPlace(['crossings', v.id])}>{more}</button>}</>
            : <ul role="list">{lines(v.people, v.ship).map(({ p, l }) => <li key={p.id}><button class="pl-who dw-name" onClick={() => onPerson(p.id)}><span class="dw-link">{nameFor(f, p)}</span></button><p class="dw-fact"><Words text={tidy(l.text)} unsure={l.unsure} /></p></li>)}</ul>}
        </li>
      })}</ul>
    </article>
  )
}
