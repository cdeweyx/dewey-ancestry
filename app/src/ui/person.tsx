import { Fragment } from 'preact'
import { useRef, useState } from 'preact/hooks'
import { type Family, type Kin, type Near, around, lifespan, toConor } from '../data/family.ts'
import { fewDates, lifeInOrder, type Moment, opening, shortLife } from '../data/life.ts'
import type { Label, Person, Picture as Pic, Section } from '../data/types.ts'
import { apart, firstName, fromTo, kindWord, kinLine, middleName, nameFor, own, sureOfYears, yearsOf } from '../data/words.ts'
import { picturesOf } from '../data/chapters.ts'
import { useSmall } from '../settings.ts'
import { Gap, MEANS, Picture, Round, altFor, faceOf, picName, tidy } from './bits.tsx'
import { ChapterLinks } from './chapter.tsx'

interface Props { f: Family; p: Person; onOpen(id: string): void; onPicture(list: Pic[], i: number): void; onLand?: (() => void) | null; /** From a page with no map in it */ onSee?: (() => void) | null; /** Where a chapter can be read. A page without it doesn't offer any */ onChapter?(slug: string): void; heading: preact.Ref<HTMLHeadingElement> }



/** Their years at the top of a page, with how sure we are when that isn't on record. */
export function Years({ p }: { p: Person }) {
  const first = p.story ? [p.story] : shortLife(p) ?? fewDates(lifeInOrder(p).dated), sure = truth(sureOfYears(p))
  // The lines right under it may say so already.
  const told = !!sure && first.some((l) => !firstHand(l.source) && truth(l.label) === sure), { years, label } = told ? { years: lifespan(p), label: '' } : yearsOf(p)
  return p.born || p.died ? <p class="dw-fact years"><span>{years}</span>{label && <><Gap /><span class="dw-small">{label}</span></>}</p> : null
}

/** Whose page this is: the name, then who they are to Conor, then their years, with their picture at the right. */
export function PersonHead({ f, p, heading, onPicture }: Pick<Props, 'f' | 'p' | 'heading' | 'onPicture'>) {
  const face = faceOf(p), kin = tidy(kinLine(f, p))
  return (
    <header class={`who${face ? ' has-face' : ''}`}>
      <div>
        <h2 ref={heading} tabIndex={-1} class="dw-person">{tidy(nameFor(f, p))}</h2>
        {kin && <p class="dw-fact">{kin}</p>}
        <Years p={p} />
      </div>
      {face && <button class="who-face" data-pic={face.id} data-whole={face.sizes[Math.min(1, face.sizes.length - 1)].src} onClick={() => onPicture(picturesOf(p), picturesOf(p).indexOf(face))} aria-label={`See the picture of ${nameFor(f, p)}${truth(face.label) ? `. ${probably(face.label, p)}` : ''}`}><Round p={p} big />{truth(face.label) && <span class="dw-small">{probably(face.label, p)}</span>}</button>}
    </header>
  )
}

/** What the tree says and nobody has checked is a family story. There are four labels, and "On record" goes without saying until somebody asks. */
export const truth = (l: Label | string | null | undefined) => (l === 'In the family tree' ? 'Family story' : l && l !== 'On record' ? tidy(kindWord(l)) : '')
/** Under a face or a picture on somebody's own page, "Probably" says who: "Probably Walter". */
const probably = (l: Label | string | null | undefined, p?: Person) => { const said = truth(l), name = p && firstName(p); return said === 'Probably' && name ? `Probably ${tidy(name)}` : said }
/** A birth or a wedding the family was there for doesn't need a label that also covers guesses from 1500. Neither does any date of somebody the family knows (`near`). */
const firstHand = (source?: string, near = false, text = '') => near && /^(Born|Baptized|Died|Buried)\b/.test(text) || /family knows this first-?hand/i.test(source ?? '')
const meaning = (l: Label | null) => (l && l in MEANS ? `${tidy(l === 'In the family tree' ? 'Family story' : l)}. ${tidy(MEANS[l])}` : '')

/** The label on the thing to press, where even "On record" is said. */
const said = (l: Label | null) => (l ? truth(l) || tidy(l) : '')

/** How sure we are and how we know, as one thing to press: the label itself, or "How We Know" when no one label covers it. The reasons open right under it. */
function useHow(label: string, any: boolean) {
  const [on, set] = useState(false)
  return { on, press: any ? <button class="how-is dw-small" aria-expanded={on} onClick={() => set(!on)}><span class="dw-link">{label || 'How We Know'}</span></button> : label ? <span class="how-is dw-small"><span>{label}</span></span> : null }
}
/** Something we say about somebody. Its label follows the last word, so it's clear what it's about. A long one stops at a sentence until somebody wants the rest. */
export function Told({ text, label, source = '', near, class: cls = 'dw-story' }: { text: string; /** It's a date of somebody the family knows */ near?: boolean; label: Label | null; source?: string; class?: string }) {
  const l = firstHand(source, near, text) ? null : label, says = [meaning(l), tidy(source)].filter(Boolean)
  const [all, setAll] = useState(false), [start, rest] = opening(tidy(text)), { on, press } = useHow(said(l), says.length > 0)
  return (
    <div class="told">
      <p class={cls}>{start}{rest && all && ` ${rest}`}{rest && !all && <> <button class="more-of dw-small dw-link" onClick={() => setAll(true)}>More</button></>}{press && <Gap />}{press}</p>
      {on && <div class="how-says dw-small">{says.map((s) => <p key={s}>{s}</p>)}</div>}
    </div>
  )
}

/** The page that stands in for a photo: a census before anything else, since it has the household around them. */
const inkOf = (p: Person) => { const all = faceOf(p) ? [] : picturesOf(p).filter((y) => y.line && !y.whole); return all.find((y) => /\bcensus\b/i.test(y.title)) ?? all[0] }
/** Somebody's own line on a page, where a photo would be: their ink, as wide as the panel. */
function Ink({ p, onPicture }: { p: Person; onPicture: Props['onPicture'] }) {
  const pics = picturesOf(p), x = inkOf(p), small = useSmall()
  if (!x) return null
  return <div class="ink"><Print pic={x} p={p} onPress={() => onPicture(pics, pics.indexOf(x))} says strip={small} /></div>
}

/** How wide a picture is for its height, as a panel shows it. */
const wideOf = (x: Pic) => (x.whole || !x.line ? x.width / x.height : x.line.shape ?? 2)

/** A photo or a page in its real shape. A record with a line worth reading shows that line, and the whole page is one press away. */
export function Print({ pic: x, p, onPress, says, whole, strip }: { pic: Pic; p?: Person; onPress(): void; says?: boolean; /** The page itself, when it's wide enough to read at this size */ whole?: boolean; /** Only a few lines of a record, for a phone */ strip?: boolean }) {
  const cut = x.whole || (whole && x.width > x.height * 1.2) ? undefined : (strip && x.line?.strip) || x.line?.wide, long = !!cut && cut === x.line?.strip, shape = long ? 3.9 : cut ? wideOf(x) : x.width / x.height, label = x.kind === 'From the time' || x.kind === 'Drawing' ? kindWord(x.kind) : x.kind === 'Photo' ? probably(x.label, p) : truth(x.label)
  const ink = <Picture pic={cut ? { ...x, sizes: cut, width: 1000, height: Math.round(1000 / shape) } : x} width={says || whole ? '430px' : '320px'} alt={altFor(x, p)} />
  // The gold band is on their own row, so a page cut for somebody else has none here.
  const row = cut && p && x.id.split('-').includes(p.id) ? (long ? x.line?.stripRow : x.line?.rows ? x.line.rows[p.id] : x.line?.row) : undefined
  const title = picName(x), year = x.year && !title.includes(String(x.year)) ? `${x.about ? 'About ' : ''}${x.year}` : ''
  return (
    <button class="print-of" data-pic={x.id} onClick={onPress} style={{ '--shape': shape, '--px': cut ? cut[cut.length - 1].w * 2 /* a line can be as wide as its scan */ : x.width, ...(x.max && !cut ? { '--most': `${x.max}px` } : {}) }}>
      <span class="dw-print">{row ? <span class="print-row">{ink}<i class="dw-mark" style={{ '--top': row[0], '--high': row[1] }} /></span> : ink}</span>
      {(says || label) && <span class="print-says">{says && title !== kindWord(x.kind) && <span class="dw-caption">{/* on their own page the name is already there */ p ? title.replace(/^\S+ in the (\d{4} census)$/, 'In the $1') : title}</span>}<span class="dw-small">{[says && (title === kindWord(x.kind) ? [title, year].filter(Boolean).join(', ') : year), label].filter(Boolean).join('. ')}</span></span>}
    </button>
  )
}
/** Whether there are pictures besides the one at the top. */
const hasMore = (p: Person) => picturesOf(p).length > (faceOf(p) || inkOf(p) ? 1 : 0)
/** The ones that stand side by side across a panel: up to three photos, or two records, so a record's line can be read. */
function abreast(show: Pic[]): Set<Pic> {
  const on = new Set<Pic>(); let wide = 0
  for (const x of show) { const w = wideOf(x); if (on.size < 3 && (!on.size || wide + w <= 4.2)) { on.add(x); wide += w } }
  return on
}
/** A few of their pictures side by side across a panel, or a row that runs off the edge of a phone. All of them, with their words, are one press away. */
function Pictures({ p, onPicture }: { p: Person; onPicture: Props['onPicture'] }) {
  const [all, setAll] = useState(false), pics = picturesOf(p), face = faceOf(p), lead = face ?? inkOf(p)
  const last = (x: Pic) => (x.kind === 'Photo' ? 0 : (x.whole || !x.line) && x.width > x.height * 4 ? 2 : 1), show = pics.filter((x) => x !== lead).sort((a, b) => last(a) - last(b)) // a long thin strip of a page goes last
  if (!show.length) return null
  const wide = all || show.length === 1, on = abreast(show)
  return (
    <section class="pictures">
      <h3 class="sr">Pictures</h3>
      <ul class={`prints${wide ? ' is-all' : ''}`} tabIndex={wide ? undefined : -1}>{show.map((x) => <li key={x.id} class={on.has(x) ? undefined : 'is-later'} style={{ '--shape': wideOf(x), '--px': x.whole || !x.line ? x.width : x.line.wide[x.line.wide.length - 1].w * 2 }}><Print pic={x} p={p} says={wide} onPress={() => onPicture(pics, pics.indexOf(x))} /></li>)}</ul>
      {!wide && (show.length > 2 || on.size < show.length) && <button class="act dw-fact" onClick={() => setAll(true)}><span class="dw-link">All {show.length} Pictures</span></button>}
    </section>
  )
}

/** Everything we can say about one person. It's one page, the same over every view and at both sizes. */
export function PersonBody({ f, p, onOpen, onPicture, onLand, onSee, onChapter }: Omit<Props, 'heading'>) {
  const life = lifeInOrder(p), short = shortLife(p), landing = f.site.landings[p.id], some = life.dated.length + life.undated.length + (p.sections?.length ?? 0) > 0
  const alike = !!short && short.every((m) => m.label === short[0].label && m.source === short[0].source)
  // The red line stands right under the family unless a story, pictures or years come between them.
  const next = lineShows(f, p) && (!p.story || !some && !hasMore(p))
  // With no story the dates are the story, so they come before the family.
  const dates = !short && some && <Dates p={p} called={nameFor(f, p)} onPicture={onPicture} />
  return (
    <>
      <Ink p={p} onPicture={onPicture} />
      {p.story && <Told text={p.story.text} label={p.story.label} source={p.story.source} />}
      {short && (alike ? <Told text={short.map((m) => m.text).join(' ')} label={short[0].label} source={short[0].source} near={p.near} /> : <div class="tolds">{short.map((m, i) => <Told key={i} text={m.text} label={m.label} source={m.source} near={p.near} />)}</div>)}
      {onChapter && <ChapterLinks f={f} p={p} onChapter={onChapter} />}
      {!p.story && dates}
      <FamilyOf f={f} p={p} onOpen={onOpen} line={next} />
      {next && <Line f={f} p={p} onOpen={onOpen} />}
      <Pictures p={p} onPicture={onPicture} />
      {p.story && dates}
      {!next && <Line f={f} p={p} onOpen={onOpen} />}
      {!some && !p.story && !p.living && <p class="dw-fact">We haven’t found anything else yet.</p>}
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

/** Close family is close enough to need no line. */
const lineShows = (f: Family, p: Person) => toConor(f, p).length > 3
/** The red line, from their child down to Conor, or from the relative who joins them to it. A long one folds in the middle, and it's broken where a step is only a family story. Close family is already in the rows above. */
function Line({ f, p, onOpen }: { f: Family; p: Person; onOpen(id: string): void }) {
  const steps = toConor(f, p), down = steps.slice(0, -1).reverse().map((s) => s.person), [all, setAll] = useState(false)
  const told = (from: Person, to: Person) => truth(to.parents.find((q) => q.id === from.id)?.label) === 'Family story'
  const { on, press } = useHow(told(p, down[0] ?? p) || down.some((x, i) => i > 0 && told(down[i - 1], x)) ? 'Family story' : '', true)
  if (!lineShows(f, p)) return null
  const fold = !all && down.length > 7, at = down.map((_, i) => i), show = fold ? [...at.slice(0, 3), null, ...at.slice(-3)] : at
  /** Whether any step between two rows is only a story. The fold stands for everybody in it. */
  const broken = (from: number, to: number) => at.slice(from + 1, to + 1).some((i) => told(down[i - 1], down[i]))
  const ends = show.map((x, n) => { const up = show[n - 1], next = show[n + 1]; return `${n && broken(up ?? down.length - 4, x ?? down.length - 4) ? ' up-told' : ''}${n < show.length - 1 && broken(x ?? down.length - 4, next ?? down.length - 4) ? ' down-told' : ''}` })
  const first = around(f, p).flat().flatMap((r) => ('more' in r ? r.rows : [r])).find((r) => r.person === down[0])
  const whys = [...steps].reverse().flatMap((s, i, up) => { const child = up[i + 1]?.person, link = child?.parents.find((q) => q.id === s.person.id); return child && link ? [{ child, parent: s.person, link }] : [] })
  // And the step before it, to their own parents, when that isn't certain.
  for (const link of p.parents) { const parent = f.get(link.id); if (parent && link.why && truth(link.label)) whys.push({ child: p, parent, link }) }
  return (
    <section class="line-of">
      <h3 class="dw-fact">{fromTo(f, p)}</h3>
      <ol>{show.map((n, i) => { if (n === null) return <li key="more" class={`is-more${ends[i]}`}><button class="act dw-fact" onClick={() => setAll(true)}><span class="dw-link">{down.length - 6} More</span></button></li>
        const x = down[n]; return <li key={x.id} class={ends[i].trim() || undefined}>{x.id === 'you' ? <span class="row-of"><span class="dw-name">{middleName(f)}</span><Round p={x} /></span> : <Row person={x} name={nameFor(f, x)} role={(n ? apart(f, x) : first?.role) ?? ''} onOpen={onOpen} />}</li> })}</ol>
      <div class="told">{press}{on && <div class="how-says dw-small">
        {p.proof?.weakest && <p>{tidy(p.proof.weakest)}</p>}{whyNot(p).map((w) => <p key={w}>{w}</p>)}
        <ul>{whys.map(({ child, parent, link }) => <li key={child.id + parent.id}><b>{nameFor(f, parent)}, {own(child.id === 'you' ? middleName(f) : firstName(child) || nameFor(f, child))} {link.role}</b><span>{[link.label && tidy(link.label), link.why && tidy(link.why), link.record && `${tidy(link.record)}${link.held ? `. Held by: ${tidy(link.held)}` : ''}`].filter(Boolean).map((s) => String(s).replace(/\.$/, '')).join('. ')}.</span>{link.says && <span>{link.says.split(' / ').map(tidy).join(' ')}</span>}</li>)}</ul>
      </div>}</div>
    </section>
  )
}

/** A few dates, then the whole life. A label that's the same for all of them is said once, on the thing to press. */
function Dates({ p, called, onPicture }: { p: Person; /** The name at the top of the page */ called: string; onPicture: Props['onPicture'] }) {
  const { dated, undated } = lifeInOrder(p), few = fewDates(dated), parts = p.sections ?? []
  const [open, setAll] = useState(false), all = open || parts.length > 0 || !dated.length, left = dated.length - few.length + undated.length
  // A section goes in the order of the life, after everything from its year or earlier.
  const show: (Moment | { year: number; section: Section })[] = all ? [...dated] : [...few]
  for (const section of parts) { const i = show.findIndex((m) => m.year! > section.year); show.splice(i < 0 ? show.length : i, 0, { year: section.year, section }) }
  const rows = [...show.filter((m): m is Moment => !('section' in m)), ...(all ? undated : [])], known = (m?: Moment) => firstHand(m?.source, p.near, m?.text), sure = (m: Moment) => (known(m) ? '' : truth(m.label))
  const same = rows.length > 0 && rows.every((m) => sure(m) === sure(rows[0])), { on, press } = useHow(same && !known(rows[0]) ? said(rows[0]?.label ?? null) : '', rows.some((m) => m.source || m.label))
  const row = (m: Moment, k: string) => <li key={k}><span class="dw-fact when">{m.when}</span><p class="dw-caption">{tidy(m.text)}{!same && sure(m) && <><Gap /><span class="dw-small sure-of">{sure(m)}</span></>}</p></li>
  const reasons = [...new Map(rows.map((m) => [`${m.label}|${m.source}`, rows.filter((x) => x.label === m.label && x.source === m.source)])).values()]
  return (
    <section class="life"><h3 class="sr">Life</h3>
      <ol class="dates">
        {show.map((m, i) => 'section' in m ? <li key={m.section.id} class="is-part"><Named s={m.section} onPicture={onPicture} /></li> : row(m, `${i} ${m.text}`))}
        {all && undated.map((m, i) => row(m, `no ${i}`))}
      </ol>
      <div class="told">
        <div class="acts-of">{press}{!all && left > 0 && <button class="act dw-fact" onClick={() => setAll(true)}><span class="dw-link">The Whole Life</span></button>}</div>
        {on && <div class="how-says dw-small"><ul>{reasons.map((ms) => <li key={ms[0].label + ms[0].source}><b>{ms.map((m) => m.when || tidy(m.text).replace(/\.$/, '')).filter((x, i, a) => a.indexOf(x) === i).join(', ')}</b><span>{[known(ms[0]) ? '' : meaning(ms[0].label), tidy(ms[0].source)].filter(Boolean).join(' ')}</span></li>)}</ul></div>}
      </div>
      {p.name.known && p.id !== 'you' && p.name.full !== called && <p class="dw-fact full-name">Full name: {tidy(p.name.full)}</p>}
    </section>
  )
}

const Why = ({ why, missing }: { why: string; missing: string }) => { const { on, press } = useHow('', !!(why || missing)); return press && <div class="told">{press}{on && <div class="how-says dw-small">{why && <p>{tidy(why)}</p>}{missing && <p>We don’t know yet. {tidy(missing)}</p>}</div>}</div> }
const Page = ({ say, onPress }: { say: string; onPress(): void }) => <button class="act dw-fact" onClick={onPress}><span class="dw-link">{say}</span></button>
/** People named in one person's records: several names, one name, or only the number a census gave. Their names are the headings, and it's plain on purpose. */
function Named({ s, onPicture }: { s: Section; onPicture(l: Pic[], i: number): void }) {
  const c = s.census, sure = (l: Label) => truth(l) && <><Gap /><span class="dw-small sure-of">{truth(l)}</span></>
  return (
    <section class="named" aria-label={tidy(s.title)}>
      <h4 class="dw-part">{tidy(s.title)}</h4>
      {s.text && <p class="dw-caption">{tidy(s.text)}{sure(s.label)}</p>}
      {s.named.length > 0 && <ul>{s.named.map((n) => <li key={n.name + n.year}>{n.scan ? <button class="dw-story dw-link" onClick={() => onPicture([n.scan!], 0)} aria-label={`${n.name}. See the page`}>{n.name}</button> : <b class="dw-story">{n.name}</b>}<span class="dw-fact">{[n.year, tidy(n.age)].filter(Boolean).join('. ')}</span>{n.text && <p class="dw-caption">{tidy(n.text)}</p>}</li>)}</ul>}
      <Why why={s.why} missing={s.missing} />
      {c && <div class="named-count">
        {c.text && <p class="dw-caption">{tidy(c.text)}{(s.named.length > 0 || c.label !== s.label) && sure(c.label)}</p>}
        {c.pages.length > 0 && <div class="acts-of">{c.pages.map((g, i) => <Page key={g.id} say={i === 0 ? `See the ${c.year} Page` : c.pages.length > 2 ? `Page ${i + 1}` : 'The Next Page'} onPress={() => onPicture(c.pages, i)} />)}</div>}
        <Why why={c.why} missing={c.missing} />
      </div>}
    </section>
  )
}
