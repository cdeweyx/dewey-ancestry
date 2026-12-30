import { type ComponentChildren, toChildArray } from 'preact'
import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { type Family, type Kin, type Near, around, toConor, unsureStep } from '../data/family.ts'
import { fewDates, lifeInOrder, type Moment, opening, shortLife } from '../data/life.ts'
import type { Person, Picture as Pic, Section } from '../data/types.ts'
import { inkOf, leadsLine } from '../data/ink.ts'
import { apart, cap, firstName, fromTo, keptAt, kinLine, longest, lower, middleName, nameFor, own, pagesSaid, unsureYears, yearsOf } from '../data/words.ts'
import { picturesOf } from '../data/chapters.ts'
import { papersIn } from '../data/papers.ts'
import { ARRIVE, CALM, STILL, isStill } from '../motion.ts'
import { useSmall } from '../settings.ts'
import { Gap, Picture, Round, altFor, faceOf, picName, tidy } from './bits.tsx'
import { ChapterLinks } from './chapter.tsx'
import { Unsure, Words } from './unsure.tsx'

interface Props { f: Family; p: Person; onOpen(id: string): void; onPicture(list: Pic[], i: number): void; onLand?: (() => void) | null; /** From a page with no map in it */ onSee?: (() => void) | null; /** Where a chapter can be read. A page without it doesn't offer any */ onChapter?(slug: string): void; heading: preact.Ref<HTMLHeadingElement> }

/** Their years at the top of a page: "1912 to 2009". */
export const Years = ({ p }: { p: Person }) => { const y = yearsOf(p); return y ? <p class="dw-fact years"><Words text={y} unsure={unsureYears(p)} /></p> : null }

/** Whose page this is: the name, then who they are to Conor, then their years, with their picture at the right. */
export function PersonHead({ f, p, heading, onPicture }: Pick<Props, 'f' | 'p' | 'heading' | 'onPicture'>) {
  const face = faceOf(p), kin = tidy(kinLine(f, p))
  return (
    <header class={`who${face ? ' has-face' : ''}`}>
      <div>
        <h2 ref={heading} tabIndex={-1} class="dw-person" style={{ '--longest': longest(nameFor(f, p)) }}>{tidy(nameFor(f, p))}</h2>
        {kin && <p class="dw-fact">{kin}</p>}
        {p.local && <p class="dw-fact">{[p.local.self && 'You', p.id === 'you' && 'Starting person', p.local.status].filter(Boolean).join(' · ')}</p>}
        <Years p={p} />
      </div>
      {face && <span class="who-face"><button data-pic={face.id} onClick={() => onPicture(picturesOf(p), picturesOf(p).indexOf(face))} aria-label={`See the picture of ${nameFor(f, p)}`}><Round p={p} at="page" /></button><Unsure why={face.unsure} corner /></span>}
    </header>
  )
}

/** How we know, as one thing to press. The sources open right under it. */
function useHow(any = true) {
  const [on, set] = useState(false)
  return { on, press: any ? <button class="how-is dw-small" aria-expanded={on} onClick={() => set(!on)}><span class="dw-link">How We Know</span></button> : null }
}
/** A long record's name runs on to the next line with the words after it, which no browser lets a real button do. So it's a span that answers the same keys. */
const pressIt = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) (e.currentTarget as HTMLElement).click() } }
/** Where something was read. A record this page has a picture of is one to press, and it opens there. The rest is plain words. */
export const Source = ({ text, pics, onPicture }: { text: string; pics: Pic[]; onPicture: Props['onPicture'] }) => <>{papersIn({ pictures: pics }, text).map(({ text: s, paper }, i) => (paper ? <span key={i} role="button" tabIndex={0} class="paper-of dw-link" aria-label={`${tidy(s)}. Record`} onClick={() => onPicture(pics, pics.indexOf(paper))} onKeyDown={pressIt}>{tidy(s)}</span> : tidy(s)))}</>
/** The one word for a paper to press, right after what it says: "Record". */
export const ToRecord = ({ source, pics, onPicture }: { source?: string; pics: Pic[]; onPicture: Props['onPicture'] }) => {
  const paper = source && papersIn({ pictures: pics }, source).find((x) => x.paper)?.paper
  return paper ? <><Gap /><button class="how-is dw-small" data-pic={paper.id} onClick={() => onPicture(pics, pics.indexOf(paper))}><span class="dw-link">Record</span></button></> : null
}
/** Something we say about somebody. A long one stops at a sentence until somebody wants the rest. */
export function Told({ text, source, unsure, pics = [], onPicture = () => {}, class: cls = 'dw-story' }: { text: string; source?: string; /** Why we aren't sure of it */ unsure?: string; /** The pictures on this page, for a source that's one of them */ pics?: Pic[]; onPicture?: Props['onPicture']; class?: string }) {
  const [all, setAll] = useState(false), [start, rest] = opening(tidy(text))
  return <div class="told"><p class={cls}><Words text={rest && all ? `${start} ${rest}` : start} unsure={unsure} />{rest && !all && <> <button class="more-of dw-small dw-link" onClick={() => setAll(true)}>More</button></>}<ToRecord source={source} pics={pics} onPicture={onPicture} /></p></div>
}

/** Where things come from. Dates with the same source share a line. */
const Sources = ({ of, pics, onPicture }: { of: Pick<Moment, 'when' | 'text' | 'source'>[]; pics: Pic[]; onPicture: Props['onPicture'] }) => {
  const groups = new Map<string, typeof of>()
  for (const m of of) if (m.source) groups.set(m.source, [...(groups.get(m.source) ?? []), m])
  return <>{[...groups].map(([source, ms]) => { const what = ms.map((m) => m.when || tidy(m.text).replace(/\.$/, '')).filter((x, i, a) => x && a.indexOf(x) === i).join(', '); return <li key={source}>{what && <b>{cap(what)}</b>}<span><Source text={source} pics={pics} onPicture={onPicture} /></span></li> })}</>
}
/** How we know what a few words say. */
export const Known = ({ of, pics = [], onPicture = () => {} }: { of: Pick<Moment, 'when' | 'text' | 'source'>[]; pics?: Pic[]; onPicture?: Props['onPicture'] }) => { const { on, press } = useHow(of.some((m) => m.source)); return press && <div class="told">{press}{on && <div class="how-says dw-small"><ul><Sources of={of} pics={pics} onPicture={onPicture} /></ul></div>}</div> }

/** Somebody's own line on a page, where a photo would be: their ink, as wide as the panel. */
function Ink({ f, p, onPicture }: { f: Family; p: Person; onPicture: Props['onPicture'] }) {
  const pics = picturesOf(p), x = faceOf(p) ? undefined : inkOf(f, p), small = useSmall()
  if (!x) return null
  return <div class="ink"><Print pic={x} p={p} onPress={() => onPicture(pics, pics.indexOf(x))} says strip={small && leadsLine(p, x)} /></div>
}

/** How wide a picture is for its height, as a panel shows it. */
const wideOf = (x: Pic) => (x.whole || !x.line ? x.width / x.height : x.line.shape ?? 2)

/** A photo or a page in its real shape. A record with a line worth reading shows that line, and the whole page is one press away. */
export function Print({ pic: x, p, onPress, says, whole, strip }: { pic: Pic; p?: Person; onPress(): void; says?: boolean; /** The page itself, when it's wide enough to read at this size */ whole?: boolean; /** Only a few lines of a record, for a phone */ strip?: boolean }) {
  const cut = x.whole || (whole && x.width > x.height * 1.2) ? undefined : (strip && x.line?.strip) || x.line?.wide, long = !!cut && cut === x.line?.strip, shape = long ? 3.9 : cut ? wideOf(x) : x.width / x.height
  const ink = <Picture pic={cut ? { ...x, sizes: cut, width: 1000, height: Math.round(1000 / shape) } : x} width={says || whole ? '430px' : '320px'} alt={altFor(x, p)} />
  // The gold band is on their own row, so a page cut for somebody else has none here.
  const row = cut && p ? x.line?.rows ? x.line.rows[p.id] : x.id.split('-').includes(p.id) ? (long ? x.line?.stripRow : x.line?.row) : undefined : undefined
  const title = picName(x), year = x.year && !title.includes(String(x.year)) ? `${x.about ? 'About ' : ''}${x.year}` : ''
  const print = (
    <button class="print-of" data-pic={x.id} onClick={onPress} style={{ '--shape': shape, '--px': cut ? cut[cut.length - 1].w * 2 /* a line can be as wide as its scan */ : x.width, ...(x.max && !cut ? { '--most': `${x.max}px` } : {}) }}>
      <span class="dw-print">{row ? <span class="print-row">{ink}<i class="dw-mark" style={{ '--top': row[0], '--high': row[1] }} /></span> : ink}</span>
      {says && <span class="print-says"><span class="dw-caption">{/* on their own page the name is already there */ p ? title.replace(/^\S+ in the (\d{4} census)$/, 'In the $1') : title}{year && `, ${lower(year)}`}</span></span>}
    </button>
  )
  return x.unsure ? <span class="print-unsure">{print}<Unsure why={x.unsure} corner /></span> : print
}
/** Whether there are pictures besides the one at the top. */
const hasMore = (f: Family, p: Person) => picturesOf(p).length > (faceOf(p) || inkOf(f, p) ? 1 : 0)
/** How tall the row on a phone is, one height for every picture in it: 148, or what the smallest one reaches at half its own pixels and half again, and never under 112. */
export const rowHigh = (show: Pic[]) => Math.round(Math.max(112, Math.min(148, ...show.map((x) => { const cut = !x.whole && x.line?.wide; return Math.min((cut ? cut[cut.length - 1].w : x.width / 2) * 1.5, x.max ?? 9999) / wideOf(x) }))))
/** The ones that stand side by side across a panel: up to three photos, or two records, so a record's line can be read. */
function abreast(show: Pic[]): Set<Pic> {
  const on = new Set<Pic>(); let wide = 0
  for (const x of show) { const w = wideOf(x); if (on.size < 3 && (!on.size || wide + w <= 4.2)) { on.add(x); wide += w } }
  return on
}
/** A few of their pictures side by side across a panel, or a row that runs off the edge of a phone. All of them, with their words, are one press away. */
function Pictures({ f, p, onPicture }: { f: Family; p: Person; onPicture: Props['onPicture'] }) {
  const [all, setAll] = useState(false), pics = picturesOf(p), face = faceOf(p), lead = face ?? inkOf(f, p)
  const last = (x: Pic) => (x.kind === 'Photo' ? 0 : (x.whole || !x.line) && x.width > x.height * 4 ? 2 : 1), show = pics.filter((x) => x !== lead).sort((a, b) => last(a) - last(b)) // a long thin strip of a page goes last
  if (!show.length) return null
  const wide = all || show.length === 1, on = abreast(show)
  return (
    <section class="pictures">
      <h3 class="sr">Pictures</h3>
      <ul class={`prints${wide ? ' is-all' : ''}`} style={{ '--row': `${rowHigh(show)}px` }} tabIndex={wide ? undefined : -1}>{show.map((x) => <li key={x.id} class={on.has(x) ? undefined : 'is-later'} style={{ '--shape': wideOf(x), '--px': x.whole || !x.line ? x.width : x.line.wide[x.line.wide.length - 1].w * 2, ...(x.max && (x.whole || !x.line) ? { '--most': `${x.max}px` } : {}) }}><Print pic={x} p={p} says={wide} onPress={() => onPicture(pics, pics.indexOf(x))} /></li>)}</ul>
      {!wide && (show.length > 2 || on.size < show.length) && <button class="act dw-fact" onClick={() => setAll(true)}><span class="dw-link">All {show.length} Pictures</span></button>}
    </section>
  )
}

/** Everything we can say about one person. It's one page, the same over every view and at both sizes. */
export function PersonBody({ f, p, onOpen, onPicture, onLand, onSee, onChapter }: Omit<Props, 'heading'>) {
  const life = lifeInOrder(p), short = shortLife(p), pics = picturesOf(p), landing = f.site.landings[p.id], some = life.dated.length + life.undated.length + (p.sections?.length ?? 0) > 0
  // The red line stands right under the family unless a story, pictures or years come between them.
  const next = !f.local && lineShows(f, p) && (!p.story || !some && !hasMore(f, p))
  // With no story the dates are the story, so they come before the family.
  const [open, setOpen] = useState(false), few = fewDates(life.dated), all = open || !!p.sections?.length || !life.dated.length
  const dates = !short && some && <Dates p={p} life={life} called={nameFor(f, p)} few={few} open={open} all={all} onOpen={() => setOpen(true)} onPicture={onPicture} />
  // What's on the page and where it was read. A year that's only at the top is there too.
  const of = [...(p.story ? [{ when: '', text: '', source: p.story.source ?? '' }] : []), ...(short ?? (all ? [...life.dated, ...life.undated] : few)), ...life.quiet]
  return (
    <>
      <Ink f={f} p={p} onPicture={onPicture} />
      {p.story && <Told text={p.story.text} source={p.story.source} unsure={p.story.unsure} pics={pics} onPicture={onPicture} />}
      {short && <div class="tolds">{short.map((m, i) => <Told key={i} text={m.text} source={m.source} unsure={m.unsure} pics={pics} onPicture={onPicture} />)}</div>}
      {onChapter && <ChapterLinks f={f} p={p} onChapter={onChapter} />}
      {!p.story && dates}
      <FamilyOf f={f} p={p} onOpen={onOpen} line={next} />
      {next && <Line f={f} p={p} onOpen={onOpen} />}
      <Pictures f={f} p={p} onPicture={onPicture} />
      {p.story && dates}
      {!f.local && !next && <Line f={f} p={p} onOpen={onOpen} />}
      <AllKnown f={f} p={p} of={of} onPicture={onPicture}>
        {onLand && landing && <button class="act dw-fact" onClick={onLand}><span class="dw-link">Go Down to {landing.place}</span></button>}
        {onSee && <button class="act dw-fact" onClick={onSee}><span class="dw-link">See on the Map</span></button>}
      </AllKnown>
    </>
  )
}

/** The people around them, each one press away: the family they were born into, then the family they had. */
export function FamilyOf({ f, p, onOpen, line = false }: { f: Family; p: Person; onOpen(id: string): void; /** The red line comes right after */ line?: boolean }) {
  const groups = around(f, p, line)
  if (!groups.length) return null
  // Why we aren't sure of a parent. It's about the child, so it's on the child's page and nowhere else: not the parent's, and not the red line.
  const step = (x: Person) => unsureStep(x, p)
  return <section class="family"><h3 class="sr">Family</h3>{groups.map((g, i) => <Rows key={i} rows={g} onOpen={onOpen} unsure={step} />)}</section>
}
/** Names to press, with what each one is right after it. A long run of brothers or children opens in place. */
export function Rows({ rows, onOpen, unsure }: { rows: Kin[]; onOpen(id: string): void; /** Why we aren't sure somebody belongs here */ unsure?(p: Person): string | undefined }) {
  const [open, set] = useState<string[]>([]), list = useRef<HTMLUListElement>(null)
  const more = (say: string, at: number) => { set([...open, say]); setTimeout(() => list.current?.querySelectorAll<HTMLElement>(':scope > li button:first-of-type')[at]?.focus({ preventScroll: true })) }
  return <ul class="rows-of" ref={list}>{rows.flatMap((r, i) => 'more' in r ? open.includes(r.more) ? r.rows.map((n) => <li key={n.person.id}><Row {...n} onOpen={onOpen} unsure={unsure?.(n.person)} /></li>) : <li key={r.more}><button class="act dw-fact" onClick={() => more(r.more, i)}><span class="dw-link">{r.more}</span></button></li> : <li key={r.person.id}><Row {...r} onOpen={onOpen} unsure={unsure?.(r.person)} /></li>)}</ul>
}
const Row = ({ person, name, role, onOpen, unsure }: Near & { onOpen(id: string): void; unsure?: string }) => (unsure
  // The mark is a button of its own, so the name is one too, as large as the row.
  ? <div class="row-of has-mark"><span class="is-who"><button class="dw-name" onClick={() => onOpen(person.id)}>{tidy(name)}</button> <span class="dw-small"><Words text={role} unsure={unsure} /></span></span><Round p={person} /></div>
  : <button class="row-of" onClick={() => onOpen(person.id)}><span class="is-who"><span class="dw-name">{tidy(name)}</span> {role && <span class="dw-small">{role}</span>}</span><Round p={person} /></button>)

/** How we know one step: why, and the record, which opens when the child or the parent has a picture of it. */
function Step({ link, child, parent, onPicture }: { link: Person['parents'][number]; child: Person; parent: Person; onPicture: Props['onPicture'] }) {
  const pics = [child, parent].map(picturesOf).find((x) => link.record && papersIn({ pictures: x }, link.record).some((s) => s.paper)) ?? [], end = (s?: string | null) => s && `${tidy(s).replace(/\.$/, '')}. `
  return <span>{end(link.why)}{link.record && <><Source text={link.record.replace(/\.$/, '')} pics={pics} onPicture={onPicture} />. </>}{end(keptAt(link.held))}</span>
}
/** Close family is close enough to need no line. */
const lineShows = (f: Family, p: Person) => toConor(f, p).length > 3
/** The red line, from their child down to Conor, or from the relative who joins them to it. A long one folds in the middle. It's never broken: a step we aren't sure of has the "?" beside it. Close family is already in the rows above. */
function Line({ f, p, onOpen }: { f: Family; p: Person; onOpen(id: string): void }) {
  const steps = toConor(f, p), down = steps.slice(0, -1).reverse().map((s) => s.person), [all, setAll] = useState(false)
  if (!lineShows(f, p)) return null
  const fold = !all && down.length > 7, at = down.map((_, i) => i), show = fold ? [...at.slice(0, 3), null, ...at.slice(-3)] : at
  const first = around(f, p).flat().flatMap((r) => ('more' in r ? r.rows : [r])).find((r) => r.person === down[0])
  return (
    <section class="line-of">
      <h3 class="dw-fact">{fromTo(f, p)}</h3>
      <ol>{show.map((n) => {
        if (n === null) return <li key="more" class="is-more"><button class="act dw-fact" onClick={() => setAll(true)}><span class="dw-link">{down.length - 6} More</span></button></li>
        const x = down[n], role = (n ? apart(f, x) : first?.role) || ''
        return <li key={x.id}>{x.id === 'you' ? <span class="row-of"><span class="dw-name">{middleName(f)}</span><Round p={x} /></span> : <Row person={x} name={nameFor(f, x)} role={role} onOpen={onOpen} />}</li> })}</ol>
    </section>
  )
}
/** The end of somebody's page: what there is to press, with every source on the page under one of them. First what the page says about them, then each part of their life with a title of its own, then each step of the red line. */
function AllKnown({ f, p, of, onPicture, children }: { f: Family; p: Person; /** Where else to go from here */ children: ComponentChildren; of: Pick<Moment, 'when' | 'text' | 'source'>[]; onPicture: Props['onPicture'] }) {
  const parts = (p.sections ?? []).map((s) => ({ s, whys: [s.why, s.census?.why].filter(Boolean) as string[] })).filter((x) => x.whys.length), up = lineShows(f, p) ? [...toConor(f, p)].reverse() : []
  const steps = up.flatMap((s, i) => { const child = up[i + 1]?.person, link = child?.parents.find((q) => q.id === s.person.id); return child && link && (link.why || link.record || link.says) ? [{ child, parent: s.person, link }] : [] })
  const { on, press } = useHow(of.some((m) => m.source) || parts.length + steps.length > 0)
  return press || toChildArray(children).length ? <div class="told is-known"><div class="acts-of">{press}{children}</div>{on && <div class="how-says dw-small"><ul>
    <Sources of={of} pics={picturesOf(p)} onPicture={onPicture} />
    {parts.map(({ s, whys }) => <li key={s.id}><b>{tidy(s.title)}</b>{whys.map((w) => <span key={w}>{tidy(w)}</span>)}</li>)}
    {steps.map(({ child, parent, link }) => <li key={child.id + parent.id}><b>{nameFor(f, parent)}, {own(child.id === 'you' ? middleName(f) : firstName(child) || nameFor(f, child))} {link.role}</b><Step link={link} child={child} parent={parent} onPicture={onPicture} />{link.says && <span>{link.says.split(' / ').map(tidy).join(' ')}</span>}</li>)}
  </ul></div>}</div> : null
}

/** A few dates, then the whole life. */
function Dates({ p, life, called, few, open, all, onOpen, onPicture }: { p: Person; life: ReturnType<typeof lifeInOrder>; /** The name at the top of the page */ called: string; /** Some of the life's own dates, the same ones and not copies */ few: Moment[]; /** The whole life was asked for */ open: boolean; /** All of it shows, asked for or not */ all: boolean; onOpen(): void; onPicture: Props['onPicture'] }) {
  const { dated, undated } = life, parts = p.sections ?? [], left = dated.length - few.length + undated.length
  // The rest goes in among the lines above the button, which may be off the screen by then. So the first new line comes to where the button was.
  const list = useRef<HTMLOListElement>(null), from = useRef(0)
  const wholeLife = (e: MouseEvent) => { from.current = (e.currentTarget as HTMLElement).getBoundingClientRect().top; onOpen() }
  useLayoutEffect(() => {
    if (!open || !list.current) return
    const rows = [...list.current.children] as HTMLElement[], n = dated.findIndex((m) => !few.includes(m)), first = rows[n < 0 ? dated.length : n], page = first?.closest<HTMLElement>('.sheet-scroll')
    if (!first || !page) return
    const look = () => {
      const box = page.getBoundingClientRect(), pad = getComputedStyle(page), top = box.top + (parseFloat(pad.scrollPaddingTop) || 0), end = box.bottom - (parseFloat(pad.scrollPaddingBottom) || 0), now = first.getBoundingClientRect()
      if (now.top >= top - 1 && now.bottom <= end) return
      page.scrollTop += now.top - Math.max(top, Math.min(from.current, top + (end - top) / 2))
    }
    look(); first.tabIndex = -1; first.focus({ preventScroll: true })
    const seen = new Set(few.map((m) => dated.indexOf(m))), still = isStill()
    rows.forEach((e, i) => { if (!seen.has(i)) e.animate({ opacity: [0, 1] }, { duration: still ? STILL : CALM, easing: ARRIVE }) })
    const t = requestAnimationFrame(look); return () => cancelAnimationFrame(t) // some browsers hold their own place in a page once more after this
  }, [open])
  // A section goes in the order of the life, after everything from its year or earlier.
  const show: (Moment | { year: number; section: Section })[] = all ? [...dated] : [...few]
  for (const section of parts) { const i = show.findIndex((m) => m.year! > section.year); show.splice(i < 0 ? show.length : i, 0, { year: section.year, section }) }
  const row = (m: Moment, k: string) => <li key={k}><span class="dw-fact when">{cap(m.when)}</span><p class="dw-caption"><Words text={tidy(m.text)} unsure={m.unsure} /></p></li>
  return (
    <section class="life"><h3 class="sr">Life</h3>
      <ol class="dates" ref={list}>
        {show.map((m, i) => 'section' in m ? <li key={m.section.id} class="is-part"><Named s={m.section} onPicture={onPicture} /></li> : row(m, `${i} ${m.text}`))}
        {all && undated.map((m, i) => row(m, `no ${i}`))}
      </ol>
      {!all && left > 0 && <div class="acts-of"><button class="act dw-fact" onClick={wholeLife}><span class="dw-link">The Whole Life</span></button></div>}
      {p.name.known && p.id !== 'you' && p.name.full !== called && <p class="dw-fact full-name">Full name: {tidy(p.name.full)}</p>}
    </section>
  )
}

const Page = ({ say, onPress }: { say: string; onPress(): void }) => <button class="act dw-fact" onClick={onPress}><span class="dw-link">{say}</span></button>
/** People named in one person's records: several names, one name, or only the number a census gave. Their names are the headings, and it's plain on purpose. */
function Named({ s, onPicture }: { s: Section; onPicture(l: Pic[], i: number): void }) {
  const c = s.census
  return (
    <section class="named" aria-label={tidy(s.title)}>
      <h4 class="dw-part">{tidy(s.title)}</h4>
      {s.text && <p class="dw-caption"><Words text={tidy(s.text)} unsure={s.unsure} /></p>}
      {s.named.length > 0 && <ul>{s.named.map((n) => <li key={n.name + n.year}>{n.scan ? <button class="dw-story dw-link" onClick={() => onPicture([n.scan!], 0)} aria-label={`${n.name}. Record`}>{n.name}</button> : <b class="dw-story">{n.name}</b>}<span class="dw-fact">{[n.year, tidy(n.age)].filter(Boolean).join('. ')}</span>{n.text && <p class="dw-caption">{tidy(n.text)}</p>}</li>)}</ul>}
      {c && <div class="named-count">
        {c.text && <p class="dw-caption"><Words text={tidy(c.text)} unsure={c.unsure} /></p>}
        {c.pages.length > 0 && <div class="acts-of">{pagesSaid(c).map((say, i) => <Page key={c.pages[i].id} say={say} onPress={() => onPicture(c.pages, i)} />)}</div>}
      </div>}
    </section>
  )
}
