import { Fragment } from 'preact'
import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { type Family, type Kin, type Near, around, doubtOf, breaks, heardDoubt, toConor, wordsFor } from '../data/family.ts'
import { fewDates, lifeInOrder, type Moment, opening, shortLife, whereNot } from '../data/life.ts'
import type { Label, Person, Picture as Pic, Section } from '../data/types.ts'
import { inkOf, leadsLine } from '../data/ink.ts'
import { apart, beside, firstName, fromTo, keptAt, kindWord, kinLine, longest, lower, middleName, nameFor, notThem, own, pagesSaid, yearsOf } from '../data/words.ts'
import { familyKnows, picturesOf } from '../data/chapters.ts'
import { papersIn } from '../data/papers.ts'
import { ARRIVE, CALM, STILL, isStill } from '../motion.ts'
import { useSmall } from '../settings.ts'
import { Gap, MEANS, Picture, Round, altFor, faceOf, picName, tidy } from './bits.tsx'
import { ChapterLinks } from './chapter.tsx'

interface Props { f: Family; p: Person; onOpen(id: string): void; onPicture(list: Pic[], i: number): void; onLand?: (() => void) | null; /** From a page with no map in it */ onSee?: (() => void) | null; /** Where a chapter can be read. A page without it doesn't offer any */ onChapter?(slug: string): void; heading: preact.Ref<HTMLHeadingElement> }



/** Their years at the top of a page: "Probably 1797 to 1862". "Family story" is never beside them, where it read as a link to a story. The line it's about has it, and How We Know says where the years come from. */
export const Years = ({ p }: { p: Person }) => (p.born || p.died ? <p class="dw-fact years"><span>{yearsOf(p).years}</span></p> : null)

/** Whose page this is: the name, then who they are to Conor, then their years, with their picture at the right. */
export function PersonHead({ f, p, heading, onPicture }: Pick<Props, 'f' | 'p' | 'heading' | 'onPicture'>) {
  const face = faceOf(p), kin = tidy(kinLine(f, p))
  return (
    <header class={`who${face ? ' has-face' : ''}`}>
      <div>
        <h2 ref={heading} tabIndex={-1} class="dw-person" style={{ '--longest': longest(nameFor(f, p)) }}>{tidy(nameFor(f, p))}</h2>
        {kin && <p class="dw-fact">{kin}</p>}
        <Years p={p} />
      </div>
      {face && <button class="who-face" data-pic={face.id} onClick={() => onPicture(picturesOf(p), picturesOf(p).indexOf(face))} aria-label={`See the picture of ${nameFor(f, p)}${truth(face.label) ? `. ${probably(face.label, p)}` : ''}`}><Round p={p} at="page" />{truth(face.label) && <span class="dw-small">{truth(face.label) === 'Family story' && firstName(p) && <span class="face-of">{tidy(firstName(p))}</span>}{probably(face.label, p)}</span>}</button>}
    </header>
  )
}

/** What the tree says and nobody has checked is a family story. There are four labels, and "On record" goes without saying until somebody asks. */
export const truth = (l: Label | string | null | undefined) => (l === 'In the family tree' ? 'Family story' : l && l !== 'On record' ? tidy(kindWord(l)) : '')
/** Under a face or a picture on somebody's own page, "Probably" says who: "Probably Walter". */
const probably = (l: Label | string | null | undefined, p?: Person) => { const said = truth(l), name = p && firstName(p); return said === 'Probably' && name ? `Probably ${tidy(name)}` : said }
/** A birth or a wedding the family was there for doesn't need a label that also covers guesses from 1500. Neither does any date of somebody the family knows (`near`). */
const firstHand = (source?: string, near = false, text = '') => near && /^(Born|Baptized|Died|Buried)\b/.test(text) || familyKnows(source)
/** On record needs no words of its own: the record comes right after it. */
const meaning = (l: Label | null) => (l && MEANS[l] ? `${tidy(l === 'In the family tree' ? 'Family story' : l)}. ${tidy(MEANS[l])}` : '')

/** The label on the thing to press, where even "On record" is said. */
const said = (l: Label | null) => (l ? truth(l) || tidy(l) : '')

/** How sure we are and how we know, as one thing to press: the label itself, or "How We Know" when no one label covers it. The reasons open right under it. */
function useHow(label: string, any: boolean) {
  const [on, set] = useState(false)
  return { on, press: any ? <button class={`how-is dw-small${label ? ' is-sure' : ''}`} aria-expanded={on} onClick={() => set(!on)}><span class="dw-link">{label || 'How We Know'}</span></button> : label ? <span class="how-is dw-small"><span>{label}</span></span> : null }
}
/** A long record's name runs on to the next line with the words after it, which no browser lets a real button do. So it's a span that answers the same keys. */
const pressIt = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) (e.currentTarget as HTMLElement).click() } }
/** Where something was read. A record this page has a picture of is one to press, and it opens there. The rest is plain words. */
export const Source = ({ text, pics, onPicture }: { text: string; pics: Pic[]; onPicture: Props['onPicture'] }) => <>{papersIn({ pictures: pics }, text).map(({ text: s, paper }, i) => (paper ? <span key={i} role="button" tabIndex={0} class="paper-of dw-link" aria-label={`${tidy(s)}. See the page`} onClick={() => onPicture(pics, pics.indexOf(paper))} onKeyDown={pressIt}>{tidy(s)}</span> : tidy(s)))}</>
/** Something we say about somebody. Its label follows the last word, so it's clear what it's about. A long one stops at a sentence until somebody wants the rest. */
export function Told({ text, label, source = '', near, pics = [], onPicture = () => {}, class: cls = 'dw-story' }: { text: string; /** The pictures on this page, for a record that's one of them */ pics?: Pic[]; onPicture?: Props['onPicture']; /** It's a date of somebody the family knows */ near?: boolean; label: Label | null; source?: string; class?: string }) {
  const l = firstHand(source, near, text) ? null : label, says = [meaning(l), source && <Source text={source} pics={pics} onPicture={onPicture} />].filter(Boolean)
  const [all, setAll] = useState(false), [start, rest] = opening(tidy(text)), { on, press } = useHow(said(beside(l, text)), says.length > 0)
  return (
    <div class="told">
      <p class={cls}>{start}{rest && all && ` ${rest}`}{rest && !all && <> <button class="more-of dw-small dw-link" onClick={() => setAll(true)}>More</button></>}{press && <Gap />}{press}</p>
      {on && <div class="how-says dw-small">{says.map((s, i) => <p key={i}>{s}</p>)}</div>}
    </div>
  )
}

/** Which dates, how sure we are of them, and where they come from. Dates with the same answer share a line. One the family simply knows, with nothing more to say, has none. */
const Reasons = ({ of, p, onPicture, known = () => false }: { of: Moment[]; p: Person; onPicture: Props['onPicture']; known?(m: Moment): boolean }) => {
  const groups = new Map<string, Moment[]>()
  for (const m of of) if (m.source || !known(m)) { const k = `${known(m)}|${m.label}|${m.source}`; groups.set(k, [...(groups.get(k) ?? []), m]) }
  return <ul>{[...groups].map(([k, ms]) => <li key={k}><b>{ms.map((m) => m.when || tidy(m.text).replace(/\.$/, '')).filter((x, i, a) => a.indexOf(x) === i).join(', ')}</b><span>{known(ms[0]) ? '' : `${meaning(ms[0].label) || (ms[0].source ? '' : 'On record.')} `}{ms[0].source && <Source text={ms[0].source} pics={picturesOf(p)} onPicture={onPicture} />}</span></li>)}</ul>
}
/** How we know a year that's only at the top of the page, when there's no list of dates to say it under. */
const Known = ({ of, p, onPicture }: { of: Moment[]; p: Person; onPicture: Props['onPicture'] }) => { const { on, press } = useHow('', true); return <div class="told">{press}{on && <div class="how-says dw-small"><Reasons of={of} p={p} onPicture={onPicture} /></div>}</div> }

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
  const cut = x.whole || (whole && x.width > x.height * 1.2) ? undefined : (strip && x.line?.strip) || x.line?.wide, long = !!cut && cut === x.line?.strip, shape = long ? 3.9 : cut ? wideOf(x) : x.width / x.height, named = says && picName(x) !== kindWord(x.kind), sure = named ? beside(x.label, picName(x)) : x.label, label = x.kind === 'From the time' || x.kind === 'Drawing' ? kindWord(x.kind) : x.kind === 'Photo' ? (notThem(x) ? '' : probably(sure, p)) : truth(sure)
  const ink = <Picture pic={cut ? { ...x, sizes: cut, width: 1000, height: Math.round(1000 / shape) } : x} width={says || whole ? '430px' : '320px'} alt={altFor(x, p)} />
  // The gold band is on their own row, so a page cut for somebody else has none here.
  const row = cut && p ? x.line?.rows ? x.line.rows[p.id] : x.id.split('-').includes(p.id) ? (long ? x.line?.stripRow : x.line?.row) : undefined : undefined
  const title = picName(x), year = x.year && !title.includes(String(x.year)) ? `${x.about ? 'About ' : ''}${x.year}` : ''
  const when = says && title === kindWord(x.kind) ? [title, year].filter(Boolean).join(', ') : ''
  return (
    <button class="print-of" data-pic={x.id} onClick={onPress} style={{ '--shape': shape, '--px': cut ? cut[cut.length - 1].w * 2 /* a line can be as wide as its scan */ : x.width, ...(x.max && !cut ? { '--most': `${x.max}px` } : {}) }}>
      <span class="dw-print">{row ? <span class="print-row">{ink}<i class="dw-mark" style={{ '--top': row[0], '--high': row[1] }} /></span> : ink}</span>
      {(says || label) && <span class="print-says">{says && title !== kindWord(x.kind) && <span class="dw-caption">{/* on their own page the name is already there */ p ? title.replace(/^\S+ in the (\d{4} census)$/, 'In the $1') : title}{year && `, ${lower(year)}`}</span>}<span class="dw-small">{when}{label && (when || (says && title !== kindWord(x.kind))) && <Gap />}{label}</span></span>}
    </button>
  )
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
  const life = lifeInOrder(p), short = shortLife(p), landing = f.site.landings[p.id], some = life.dated.length + life.undated.length + (p.sections?.length ?? 0) > 0
  const alike = !!short && short.every((m) => m.label === short[0].label && m.source === short[0].source)
  // A year with the same answer as a sentence under it is said there already.
  const top = short || !some ? life.quiet.filter((q) => !short?.some((m) => truth(m.label) === truth(q.label) && (m.source ?? '') === q.source)) : []
  // The red line stands right under the family unless a story, pictures or years come between them.
  const next = lineShows(f, p) && (!p.story || !some && !hasMore(f, p))
  // With no story the dates are the story, so they come before the family.
  const dates = !short && some && <Dates f={f} p={p} called={nameFor(f, p)} onPicture={onPicture} />
  return (
    <>
      <Ink f={f} p={p} onPicture={onPicture} />
      {p.story && <Told text={p.story.text} label={p.story.label} source={p.story.source} pics={picturesOf(p)} onPicture={onPicture} />}
      {short && (alike ? <Told text={short.map((m) => m.text).join(' ')} label={short[0].label} source={short[0].source} near={p.near} pics={picturesOf(p)} onPicture={onPicture} /> : <div class="tolds">{short.map((m, i) => <Told key={i} text={m.text} label={m.label} source={m.source} near={p.near} pics={picturesOf(p)} onPicture={onPicture} />)}</div>)}
      {top.length > 0 && <Known of={top} p={p} onPicture={onPicture} />}
      {short && whereNot(f, p) && <p class="dw-story">{whereNot(f, p)}</p>}
      {onChapter && <ChapterLinks f={f} p={p} onChapter={onChapter} />}
      {!p.story && dates}
      <FamilyOf f={f} p={p} onOpen={onOpen} line={next} />
      {next && <Line f={f} p={p} onOpen={onOpen} onPicture={onPicture} />}
      <Pictures f={f} p={p} onPicture={onPicture} />
      {p.story && dates}
      {!next && <Line f={f} p={p} onOpen={onOpen} onPicture={onPicture} />}
      {!some && !p.story && !p.living && !p.born && !p.died && <p class="dw-fact">We haven’t found anything else yet.</p>}
      {(onLand && landing || onSee) && <div class="acts-of">
        {onLand && landing && <button class="act dw-fact" onClick={onLand}><span class="dw-link">Go Down to {landing.place}</span></button>}
        {onSee && <button class="act dw-fact" onClick={onSee}><span class="dw-link">See on the Map</span></button>}
      </div>}
    </>
  )
}

/** Why a parent is missing, when there's more to say than that nobody knows. */
const whyNot = (p: Person) => [...new Set(p.parents.filter((q) => !q.id && q.why && q.why.length >= 32).map((q) => tidy(q.why!)))]
/** The people around them, each one press away: the family they were born into, then the family they had. */
export function FamilyOf({ f, p, onOpen, line = false }: { f: Family; p: Person; onOpen(id: string): void; /** The red line comes right after */ line?: boolean }) {
  const groups = around(f, p, line), whys = whyNot(p), { on, press } = useHow('', whys.length > 0 && f.line(p.id).length < 4)
  if (!groups.length) return null
  return (
    <section class="family"><h3 class="sr">Family</h3>
      {groups.map((g, i) => <Fragment key={i}><Rows rows={g} onOpen={onOpen} />{!i && press && <div class="told">{press}{on && <div class="how-says dw-small">{whys.map((w) => <p key={w}>{w}</p>)}</div>}</div>}</Fragment>)}
    </section>
  )
}
/** Names to press, with what each one is right after it. A long run of brothers or children opens in place. */
export function Rows({ rows, onOpen }: { rows: Kin[]; onOpen(id: string): void }) {
  const [open, set] = useState<string[]>([]), list = useRef<HTMLUListElement>(null)
  const more = (say: string, at: number) => { set([...open, say]); setTimeout(() => list.current?.querySelectorAll<HTMLElement>(':scope > li > button')[at]?.focus({ preventScroll: true })) }
  return <ul class="rows-of" ref={list}>{rows.flatMap((r, i) => 'more' in r ? open.includes(r.more) ? r.rows.map((n) => <li key={n.person.id}><Row {...n} onOpen={onOpen} /></li>) : <li key={r.more}><button class="act dw-fact" onClick={() => more(r.more, i)}><span class="dw-link">{r.more}</span></button></li> : <li key={r.person.id}><Row {...r} onOpen={onOpen} /></li>)}</ul>
}
const Row = ({ person, name, role, onOpen }: Near & { onOpen(id: string): void }) => <button class="row-of" onClick={() => onOpen(person.id)}><span class="is-who"><span class="dw-name">{tidy(name)}</span> {role && <span class="dw-small">{role}</span>}</span><Round p={person} /></button>

/** How we know one step: how sure, why, and the record, which opens when the child or the parent has a picture of it. */
function Step({ link, child, parent, onPicture }: { link: Person['parents'][number]; child: Person; parent: Person; onPicture: Props['onPicture'] }) {
  const pics = [child, parent].map(picturesOf).find((x) => link.record && papersIn({ pictures: x }, link.record).some((s) => s.paper)) ?? [], end = (s?: string | null) => s && `${tidy(s).replace(/\.$/, '')}. `
  return <span>{end(beside(link.label, link.why))}{end(link.why)}{link.record && <><Source text={link.record.replace(/\.$/, '')} pics={pics} onPicture={onPicture} />. </>}{end(keptAt(link.held))}</span>
}
/** Close family is close enough to need no line. */
const lineShows = (f: Family, p: Person) => toConor(f, p).length > 3
/** The red line, from their child down to Conor, or from the relative who joins them to it. A long one folds in the middle, and it's broken at every step that's only Family story. The first step of each kind that isn't on record has its word beside it. Close family is already in the rows above. */
function Line({ f, p, onOpen, onPicture }: { f: Family; p: Person; onOpen(id: string): void; onPicture: Props['onPicture'] }) {
  const steps = toConor(f, p), down = steps.slice(0, -1).reverse().map((s) => s.person), [all, setAll] = useState(false)
  const { on, press } = useHow('', true)
  if (!lineShows(f, p)) return null
  const fold = !all && down.length > 7, at = down.map((_, i) => i), show = fold ? [...at.slice(0, 3), null, ...at.slice(-3)] : at
  /** What isn't certain on the way into each row. The first row's step is from the person whose page it is, and the fold stands for everybody in it. */
  const doubt = (i: number) => doubtOf({ person: i ? down[i - 1] : p }, { person: down[i] }), doubts = show.map((x) => (x === null ? at.slice(3, -3) : [x]).flatMap((i) => doubt(i) || []))
  const words = wordsFor(doubts)
  const ends = show.map((_, n) => [doubts[n].some(breaks) && 'up-told', doubts[n + 1]?.some(breaks) && 'down-told', words[n] && 'has-word'].filter(Boolean).join(' '))
  const word = (n: number) => words[n] && <span class="step-says dw-small" aria-hidden="true">{tidy(words[n]!)}</span>
  const heard = (i: number) => { const l = doubt(i), from = i ? down[i - 1] : p; return l && <span class="sr">, {heardDoubt(l, firstName(from) || nameFor(f, from))}</span> }
  const first = around(f, p).flat().flatMap((r) => ('more' in r ? r.rows : [r])).find((r) => r.person === down[0])
  const whys = [...steps].reverse().flatMap((s, i, up) => { const child = up[i + 1]?.person, link = child?.parents.find((q) => q.id === s.person.id); return child && link ? [{ child, parent: s.person, link }] : [] })
  // And the step before it, to their own parents, when that isn't certain.
  for (const link of p.parents) { const parent = f.get(link.id); if (parent && link.why && truth(link.label)) whys.push({ child: p, parent, link }) }
  return (
    <section class="line-of">
      <h3 class="dw-fact">{fromTo(f, p)}</h3>
      <ol>{show.map((n, i) => { if (n === null) return <li key="more" class={`is-more ${ends[i]}`}>{word(i)}<button class="act dw-fact" onClick={() => setAll(true)}><span class="dw-link">{down.length - 6} More</span></button>{doubts[i].length > 0 && <span class="sr">, {doubts[i].length === 1 ? 'one unsure step' : `${doubts[i].length} unsure steps`}</span>}</li>
        const x = down[n]; return <li key={x.id} class={ends[i] || undefined}>{word(i)}{x.id === 'you' ? <span class="row-of"><span class="dw-name">{middleName(f)}</span><Round p={x} /></span> : <Row person={x} name={nameFor(f, x)} role={(n ? apart(f, x) : first?.role) ?? ''} onOpen={onOpen} />}{heard(n)}</li> })}</ol>
      <div class="told">{press}{on && <div class="how-says dw-small">
        {p.proof?.weakest && <p>{tidy(p.proof.weakest)}</p>}{whyNot(p).map((w) => <p key={w}>{w}</p>)}
        <ul>{whys.map(({ child, parent, link }) => <li key={child.id + parent.id}><b>{nameFor(f, parent)}, {own(child.id === 'you' ? middleName(f) : firstName(child) || nameFor(f, child))} {link.role}</b><Step link={link} child={child} parent={parent} onPicture={onPicture} />{link.says && <span>{link.says.split(' / ').map(tidy).join(' ')}</span>}</li>)}</ul>
      </div>}</div>
    </section>
  )
}

/** A few dates, then the whole life. A label that's the same for all of them is said once, after the last one. */
function Dates({ f, p, called, onPicture }: { f: Family; p: Person; /** The name at the top of the page */ called: string; onPicture: Props['onPicture'] }) {
  const { dated, undated, quiet } = lifeInOrder(p), few = fewDates(dated), parts = p.sections ?? []
  const [open, setAll] = useState(false), all = open || parts.length > 0 || !dated.length, left = dated.length - few.length + undated.length, not = all || !left ? whereNot(f, p) : ''
  // The rest goes in among the lines above the button, which may be off the screen by then. So the first new line comes to where the button was.
  const list = useRef<HTMLOListElement>(null), from = useRef(0)
  const wholeLife = (e: MouseEvent) => { from.current = (e.currentTarget as HTMLElement).getBoundingClientRect().top; setAll(true) }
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
  const rows = [...show.filter((m): m is Moment => !('section' in m)), ...(all ? undated : [])], known = (m?: Moment) => firstHand(m?.source, p.near, m?.text), sure = (m: Moment) => (known(m) ? '' : truth(beside(m.label, m.text)))
  const same = rows.length > 0 && rows.every((m) => sure(m) === sure(rows[0])), { on, press } = useHow('', [...rows, ...quiet].some((m) => m.source || !known(m) && m.label))
  const row = (m: Moment, k: string) => <li key={k}><span class="dw-fact when">{m.when}</span><p class="dw-caption">{tidy(m.text)}{sure(m) && (!same || m === rows.at(-1)) && <><Gap /><span class="dw-small sure-of">{sure(m)}</span></>}</p></li>
  // A year that's only at the top of the page still says how we know it.
  const whole = [...rows, ...quiet]
  return (
    <section class="life"><h3 class="sr">Life</h3>
      <ol class="dates" ref={list}>
        {show.map((m, i) => 'section' in m ? <li key={m.section.id} class="is-part"><Named s={m.section} onPicture={onPicture} /></li> : row(m, `${i} ${m.text}`))}
        {all && undated.map((m, i) => row(m, `no ${i}`))}
        {not && <li key="where"><span class="dw-fact when" /><p class="dw-caption">{not}</p></li>}
      </ol>
      <div class="told">
        <div class="acts-of">{press}{!all && left > 0 && <button class="act dw-fact" onClick={wholeLife}><span class="dw-link">The Whole Life</span></button>}</div>
        {on && <div class="how-says dw-small"><Reasons of={whole} p={p} onPicture={onPicture} known={known} /></div>}
      </div>
      {p.name.known && p.id !== 'you' && p.name.full !== called && <p class="dw-fact full-name">Full name: {tidy(p.name.full)}</p>}
    </section>
  )
}

const Why = ({ why, missing }: { why: string; missing: string }) => { const { on, press } = useHow('', !!(why || missing)); return press && <div class="told">{press}{on && <div class="how-says dw-small">{why && <p>{tidy(why)}</p>}{missing && <p>{tidy(missing)}</p>}</div>}</div> }
const Page = ({ say, onPress }: { say: string; onPress(): void }) => <button class="act dw-fact" onClick={onPress}><span class="dw-link">{say}</span></button>
/** People named in one person's records: several names, one name, or only the number a census gave. Their names are the headings, and it's plain on purpose. */
function Named({ s, onPicture }: { s: Section; onPicture(l: Pic[], i: number): void }) {
  const c = s.census, sure = (l: Label, words: string) => truth(beside(l, words)) && <><Gap /><span class="dw-small sure-of">{truth(l)}</span></>
  return (
    <section class="named" aria-label={tidy(s.title)}>
      <h4 class="dw-part">{tidy(s.title)}</h4>
      {s.text && <p class="dw-caption">{tidy(s.text)}{sure(s.label, s.text)}</p>}
      {s.named.length > 0 && <ul>{s.named.map((n) => <li key={n.name + n.year}>{n.scan ? <button class="dw-story dw-link" onClick={() => onPicture([n.scan!], 0)} aria-label={`${n.name}. See the page`}>{n.name}</button> : <b class="dw-story">{n.name}</b>}<span class="dw-fact">{[n.year, tidy(n.age)].filter(Boolean).join('. ')}</span>{n.text && <p class="dw-caption">{tidy(n.text)}</p>}</li>)}</ul>}
      <Why why={s.why} missing={s.missing} />
      {c && <div class="named-count">
        {c.text && <p class="dw-caption">{tidy(c.text)}{(s.named.length > 0 || c.label !== s.label) && sure(c.label, c.text)}</p>}
        {c.pages.length > 0 && <div class="acts-of">{pagesSaid(c).map((say, i) => <Page key={c.pages[i].id} say={say} onPress={() => onPicture(c.pages, i)} />)}</div>}
        <Why why={c.why} missing={c.missing} />
      </div>}
    </section>
  )
}
