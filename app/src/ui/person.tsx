import { type ComponentChildren, Fragment } from 'preact'
import { useState } from 'preact/hooks'
import type { Family } from '../data/family.ts'
import { type Kind, around, callThem, cap, isSolid, lifespan, nameFor, nearestOnMap, saysMarried } from '../data/family.ts'
import { lifeInOrder, type Moment } from '../data/life.ts'
import type { Label, ParentLink, Person, Picture as Pic, Section } from '../data/types.ts'
import { Face, MEANS, Picture, Print, altFor, faceOf, picName, tidy } from './bits.tsx'
import { Years } from './years.tsx'

interface Props { f: Family; p: Person; onOpen(id: string): void; onPicture(list: Pic[], i: number): void; onLand?: (() => void) | null; heading: preact.Ref<HTMLHeadingElement> }

/** Whose page this is. On the map it's a small print beside the name. A page of its own has room for the whole photograph. */
export function PersonHead({ f, p, heading, onPicture, page = false }: Pick<Props, 'f' | 'p' | 'heading' | 'onPicture'> & { page?: boolean }) {
  const face = faceOf(p), H = page ? 'h1' : 'h2'
  const shape = face ? face.width / face.height : 0, whole = page && shape > 0.6 && shape < 1.3
  const name = p.name.known || p.id === 'you' ? tidy(p.id === 'you' ? p.ownName ?? 'You' : p.name.full) : nameFor(f, p)
  return (
    <header class="who">
      <div>
        <H ref={heading} tabIndex={-1} class={`d-title${name.length > 30 ? ' long' : name.length > 17 ? ' mid' : ''}${p.name.known || p.id === 'you' ? '' : ' no-name'}`}>{name}</H>
        {p.id !== 'you' && p.name.known && <p class="who-is">{tidy(f.relation(p))}</p>}
        {(p.born || p.died) && <p class="who-when">{lifespan(p)}</p>}
      </div>
      {face && <button class="who-face" data-pic={face.id} data-whole={face.sizes[Math.min(1, face.sizes.length - 1)].src} onClick={() => onPicture(p.pictures, p.pictures.indexOf(face))} aria-label={`See the picture of ${nameFor(f, p)}${face.label && face.label !== 'On record' ? `. ${face.label}` : ''}`}>{whole ? <Picture pic={face} width="240px" alt="" /> : <Face p={p} big />}{face.label === 'Family story' && <span class="face-says">{tidy(face.label)}</span>}</button>}
    </header>
  )
}

/** A part of the page. Under a name on the map it's one level further down than on a page of its own. */
const Part = ({ say, deep, children }: { say: string; deep: boolean; children: ComponentChildren }) => { const H = deep ? 'h3' : 'h2'; return <section class="part"><H class="part-head">{say}</H>{children}</section> }

/** Prints laid side by side at one height, each as wide as it really is. A long strip gets a row to itself. */
function Pictures({ p, deep, onPicture }: { p: Person; deep: boolean; onPicture(l: Pic[], i: number): void }) {
  const pics = p.pictures, face = faceOf(p)
  // The portrait above already opens the main photo, so it isn't shown twice.
  const show = pics.filter((x) => pics.length < 2 || x !== face)
  if (!show.length) return null
  const has = (k: string) => show.some((x) => (x.kind === 'Record') === (k === 'Record'))
  return (
    <Part deep={deep} say={!has('Record') ? 'Pictures' : has('other') ? 'Pictures and records' : 'Records'}>
      <ul class="prints">{show.map((x) => {
        // A record with a line worth reading shows that line. The whole page is one press away. Some licenses allow no cut at all.
        const cut = x.whole ? undefined : x.line?.wide, real = x.width / x.height, shape = cut ? 2 : x.whole ? real : Math.min(5, Math.max(0.62, real))
        return (
          <li key={x.id} class={`${shape > 2.2 ? 'strip' : ''}${x.whole ? ' as-is' : ''}`} style={{ '--shape': shape, ...(x.max && !cut ? { maxWidth: `${x.max}px` } : {}) }}>
            <button data-pic={x.id} onClick={() => onPicture(pics, pics.indexOf(x))}>
              <Picture pic={cut ? { ...x, sizes: cut, width: 1000, height: 500 } : x} width={shape > 2.2 ? '(max-width: 760px) 92vw, 780px' : '(max-width: 760px) 60vw, 380px'} alt={altFor(x, p)} />
              <span class="print-says">{x.kind}{picName(x) !== x.kind && <>. {picName(x)}</>}{x.year && !picName(x).includes(String(x.year)) ? `, ${x.about ? 'about ' : ''}${x.year}` : ''}{x.label && <span class="d-quiet">{tidy(x.label)}</span>}</span>
            </button>
          </li>
        )
      })}</ul>
    </Part>
  )
}

/** Everything we can say about one person, in the same order in the flight, on a phone and in the list. */
export function PersonBody({ f, p, onOpen, onPicture, onLand }: Omit<Props, 'heading'>) {
  const blank = p.living && !p.born && !p.places.length && !p.lines.length
  const life = lifeInOrder(p)
  const pics = p.pictures
  // A section goes in the order of the life, after everything from its year or earlier.
  const dated: (Moment | { year: number; section: Section })[] = [...life.dated]
  for (const section of p.sections ?? []) { const i = dated.findIndex((m) => m.year! > section.year); dated.splice(i < 0 ? dated.length : i, 0, { year: section.year, section }) }
  const record = pics.findIndex((x) => x.kind === 'Record')
  const landing = f.site.landings[p.id]
  // Far back, every line rests on the same thing. Say it once, at the end.
  const lines = [...life.dated, ...life.undated]
  const from = lines.length > 1 && lines[0].source && lines.every((m) => m.source === lines[0].source) ? lines[0].source : ''
  const onMap = onLand !== undefined, spot = onMap && whoseSpot(f, p)
  const story = p.story && <div class="story"><p class="d-read">{tidy(p.story.text)}</p><Sure label={firstHand(p.story.source) ? null : p.story.label} source={p.story.source} /></div>
  const family = <FamilyOf f={f} p={p} onOpen={onOpen} />
  return (
    <>
      {/* On the map people come to go up and down the family. On a page they come to read. */}
      {!onMap && story}
      {family}
      {onLand && landing ? <div class="acts"><button class="d-btn" onClick={onLand}>Go down to {landing.place}</button></div>
        : onMap && record >= 0 && <div class="acts"><button class="d-text" onClick={() => onPicture(pics, record)}><span>See the record</span></button></div>}
      {spot && <p class="d-small">{spot}</p>}
      {onMap && story}
      {lines.length > 0 || p.sections?.length ? <Part deep={onMap} say="Life">
        <ol class="life-of">
          {dated.map((m, i) => 'section' in m ? <li key={i} class="part-of"><People s={m.section} onPicture={onPicture} /></li> : <li key={i}><span class="when d-year">{m.when}</span><Said m={m} once={from} /></li>)}
          {life.undated.map((m, i) => <li key={`no-${i}`}><span class="when d-year d-quiet">{i ? '' : 'No year'}</span><Said m={m} once={from} /></li>)}
        </ol>
        {from && <p class="d-small from">Where this comes from: {tidy(from).charAt(0).toLowerCase() + tidy(from).slice(1).replace(/\.$/, '')}.</p>}
      </Part> : !blank && !p.story && <p class="d-small">We haven’t found anything else yet.</p>}
      <Pictures deep={onMap} p={p} onPicture={onPicture} />
      <Line deep={onMap} f={f} p={p} onOpen={onOpen} />
    </>
  )
}

/** How sure we are and where it comes from, on one quiet line. Press one of the truth labels and it says what it means. */
export function Sure({ label, source }: { label: string | null; source?: string }) {
  const [on, set] = useState(false)
  if (!label && !source) return null
  const means = label && label in MEANS ? MEANS[label as Label] : ''
  return <p class="sure">{label && (!means ? <span class="step-sure">{label}</span> : <button class="sure-is" aria-expanded={on} onClick={() => set(!on)}>{tidy(label)}</button>)}{source && <span class="sure-from">{tidy(source)}</span>}<span class="sure-says" role="status">{on && means}</span></p>
}

const Why = ({ why, missing }: { why: string; missing: string }) => !why && !missing ? null : <details class="how"><summary>How we know</summary>{why && <p>{tidy(why)}</p>}{missing && <p>Still open. {tidy(missing)}</p>}</details>
/** People in one person's records: several names, one name, or only the number a census gave. A name with a page opens it. */
function People({ s, onPicture }: { s: Section; onPicture(l: Pic[], i: number): void }) {
  const c = s.census
  return (
    <section aria-label={tidy(s.title)}>
      <h4 class="named-title">{tidy(s.title)}</h4>
      {s.text && <p class="named-text">{tidy(s.text)}</p>}
      <Sure label={s.label} />
      {s.named.length > 0 && <ul class="named">{s.named.map((n) => <li key={n.name + n.year}>{n.scan ? <button class="d-link" onClick={() => onPicture([n.scan!], 0)} aria-label={`${n.name}. See the page`}>{n.name}</button> : <b>{n.name}</b>}<small class="d-small">{[n.year, tidy(n.age)].filter(Boolean).join('. ')}</small>{n.text && <p>{tidy(n.text)}</p>}</li>)}</ul>}
      <Why why={s.why} missing={s.missing} />
      {c && <div class={s.named.length ? 'named-census' : 'named-count'}>
        {c.text && <p>{tidy(c.text)}</p>}
        {(s.named.length > 0 || c.label !== s.label) && <Sure label={c.label} />}
        {c.pages.length > 0 && <div class="acts">{c.pages.map((g, i) => <button key={g.id} class="d-text" onClick={() => onPicture(c.pages, i)}><span>{i === 0 ? `See the ${c.year} page` : c.pages.length > 2 ? `Page ${i + 1}` : 'The next page'}</span></button>)}</div>}
        <Why why={c.why} missing={c.missing} />
      </div>}
    </section>
  )
}
/** A birth or a wedding the family was there for doesn't need a label that also covers guesses from 1500. */
const firstHand = (source?: string) => /family knows this first-?hand/i.test(source ?? '')
const Said = ({ m, once }: { m: { text: string; label: Label; source: string }; once: string }) => <div><p class="said">{tidy(m.text)}</p><Sure label={firstHand(m.source) ? null : m.label} source={m.source === once ? '' : m.source} /></div>

/** The line from You up to somebody, one parent at a time. Long lines fold in the middle. */
function Line({ f, p, deep, onOpen }: { f: Family; p: Person; deep: boolean; onOpen(id: string): void }) {
  const steps = f.line(p.id)
  const [all, setAll] = useState(false)
  if (steps.length < 2) return null
  const solid = isSolid(p)
  const fold = !all && steps.length > 8
  const show = steps.map((s, i) => ({ s, i })).filter(({ i }) => !fold || i < 3 || i > steps.length - 4)
  const whys = [...new Set(p.parents.filter((q) => !q.id && q.why && q.why.length >= 32).map((q) => q.why!))]
  return (
    <Part deep={deep} say="How you’re related">
      {p.proof && <p class="said">{solid ? (/first-hand/.test(p.proof.weakest) ? '' : 'Every step has a source. ') : 'Family story. '}{tidy(p.proof.weakest).replace(/^Every step has a source\. /, '')}</p>}
      <ol class="line-to">
        {show.map(({ s, i }) => {
          const prev = steps[i - 1]?.person
          const link = prev?.parents.find((q) => q.id === s.person.id)
          const role = i === 0 ? '' : `${prev!.id === 'you' ? 'Your' : prev!.name.known && prev!.name.short ? `${callThem(prev!).split(' ')[0]}’s` : 'Their'} ${s.role ?? 'parent'}`
          return (
            <Fragment key={s.person.id}>
              {fold && i === steps.length - 3 && <li class="fold"><button class="d-text" onClick={() => setAll(true)}><span>Show all {steps.length - 1} steps</span></button></li>}
              <Step who={s.person} name={i === 0 ? 'You' : nameFor(f, s.person)} role={role} link={link} here={s.person.id === p.id} faint={!isSolid(s.person)} onOpen={onOpen} />
            </Fragment>
          )
        })}
      </ol>
      {whys.map((why) => { const who = p.parents.filter((q) => !q.id && q.why === why); return <p class="d-small" key={why}>{who.length > 1 ? 'Father and mother' : cap(who[0].role)}: {tidy(why)}</p> })}
    </Part>
  )
}
/** One step of the line. The name goes to the person, and how sure we are opens how we know: what we conclude, then the record and its
 *  own words, kept apart so nobody mixes them up. */
function Step({ who, name, role, link, here, faint, onOpen }: { who: Person; name: string; role: string; link?: ParentLink; here: boolean; faint: boolean; onOpen(id: string): void }) {
  const [on, set] = useState(false)
  const words = <><span class={`d-name${who.name.known || who.id === 'you' ? '' : ' no-name'}`}>{name}</span>{role && <span class="d-small">{role}{who.born || who.died ? `, ${lower(lifespan(who))}` : ''}</span>}</>
  const more = !!link && !!(link.record || link.why)
  return (
    <li class={`${here ? 'here' : ''}${faint ? ' faint' : ''}`}>
      {here ? <span class="step-to">{words}</span> : <button class="step-to d-row" onClick={() => onOpen(who.id)}>{words}</button>}
      {link && (more ? <button class="sure-is" aria-expanded={on} onClick={() => set(!on)} aria-label={`${link.label ? `${tidy(link.label)}. ` : ''}How we know: ${name}`}>{link.label ? tidy(link.label) : 'How we know'}</button> : link.label && <span class="step-sure">{tidy(link.label)}</span>)}
      {on && link && <div class="step-how">
        {link.why && <p>{tidy(link.why)}</p>}
        {link.record && <p>{tidy(link.record)}{link.held ? `. Held by: ${tidy(link.held)}` : ''}</p>}
        {link.says && <ul>{link.says.split(' / ').map((s, i) => <li key={i}>{tidy(s)}</li>)}</ul>}
      </div>}
    </li>
  )
}
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)

/** For somebody who isn't on the map: who the map is showing, and how the two belong together. */
function whoseSpot(f: Family, p: Person): string {
  const at = nearestOnMap(f, p)
  if (!at || at.id === p.id) return ''
  const link = p.parents.find((q) => q.id === at.id), first = p.name.known ? p.name.first || callThem(p) : 'them'
  const how = link ? `${first}’s ${link.role}` : at.parents.some((q) => q.id === p.id) ? `${first}’s child` : p.spouses.includes(at.id) ? (/^Married/.test(p.relation) || saysMarried(p, at) || saysMarried(at, p) ? `who married ${first}` : `who had a family with ${first}`) : lower(f.relation(at))
  return `The map shows ${callThem(at)}, ${how}.`
}
/** How many children or brothers and sisters show before the rest are behind a press. */
const FEW = 6
/** The family around one person: parents, brothers and sisters, who they married, children. Everybody is one press away. */
export function FamilyOf({ f, p, onOpen }: { f: Family; p: Person; onOpen(id: string): void }) {
  const kinds = around(f, p)
  return kinds.length ? <section class="family" aria-label="Family">{kinds.map((k, i) => <Kin key={`${p.id} ${i}`} {...k} onOpen={onOpen} />)}</section> : null
}
function Kin({ say, who, onOpen }: Kind & { onOpen(id: string): void }) {
  const [all, setAll] = useState(false)
  const show = all || who.length <= FEW ? who : who.slice(0, FEW - 1)
  return (
    <div class="kin-of"><p class="kin-is" aria-hidden="true">{say}</p>
      <ul aria-label={say}>
        {show.map(({ person, name }, i) => <li key={person?.id ?? i}>{person
          ? <button class="d-row" onClick={() => onOpen(person.id)}><Print p={person} /><span class={`d-name${person.name.known || person.id === 'you' ? '' : ' no-name'}`}>{name}</span><Years p={person} /></button>
          : <span class="d-row nobody-known"><span class="print none" /><span class="d-name no-name">{name}</span></span>}</li>)}
        {show.length < who.length && <li><button class="d-text" onClick={() => setAll(true)}><span>{who.length - show.length} more</span></button></li>}
      </ul>
    </div>
  )
}
