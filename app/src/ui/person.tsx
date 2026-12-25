import { useState } from 'preact/hooks'
import type { Family } from '../data/family.ts'
import { callThem, cap, firstName, isSolid, lifespan, nearestOnMap, saysMarried, siblingsOf, siblingWord } from '../data/family.ts'
import { lifeInOrder, type Moment } from '../data/life.ts'
import type { Label, ParentLink, Person, Picture as Pic, Section } from '../data/types.ts'
import { Icon } from './icons.tsx'
import { Face, Picture, Told, altFor, faceOf, picName, tidy } from './bits.tsx'

interface Props { f: Family; p: Person; onOpen(id: string): void; onPicture(list: Pic[], i: number): void; onLand?: (() => void) | null; heading: preact.Ref<HTMLHeadingElement> }

export function PersonHead({ f, p, heading, onPicture }: Pick<Props, 'f' | 'p' | 'heading' | 'onPicture'>) {
  const face = faceOf(p)
  return (
    <header class="who">
      {face && <button class="who-face" data-pic={face.id} data-whole={face.sizes[Math.min(1, face.sizes.length - 1)].src} onClick={() => onPicture(p.pictures, p.pictures.indexOf(face))} aria-label={`See the picture of ${callThem(p)}${face.label && face.label !== 'On record' ? `. ${face.label}` : ''}`}><Face p={p} big />{face.label === 'Family story' && <span class="face-says">{tidy(face.label)}</span>}</button>}
      <div>
        <h2 ref={heading} tabIndex={-1} class={p.name.full.length > 30 ? 'long' : p.name.full.length > 17 ? 'mid' : ''}>{p.id === 'you' ? p.ownName ?? 'You' : p.name.known ? tidy(p.name.full) : callThem(p)}</h2>
        <p class="who-is">{p.id === 'you' ? 'You' : tidy(f.relation(p))}</p>
        {(!p.living || p.born) && <p class="years">{lifespan(p)}</p>}
      </div>
    </header>
  )
}

/** A wide photo is shown whole, since a square would cut through the people in it. Two to a row. A long strip takes a whole row, and so does one of any that would be left with an empty space beside it. */
function Pictures({ p, onPicture }: { p: Person; onPicture(l: Pic[], i: number): void }) {
  const pics = p.pictures, face = faceOf(p)
  // The round portrait above already opens the main photo, so it isn't shown twice.
  const show = pics.filter((x) => pics.length < 2 || x !== face)
  if (!show.length) return null
  const isStrip = (x: Pic) => !x.line && x.width > x.height * 2.2
  const alone = new Set<Pic>()
  let run: Pic[] = []
  const end = () => { if (run.length % 2) alone.add(run.find((x) => x.line) ?? run.find((x) => x.width > x.height * 1.2) ?? run[run.length - 1]); run = [] }
  for (const x of show) if (isStrip(x)) end(); else run.push(x)
  end()
  const stone = (x: Pic) => /\b(grave)?stone\b/i.test(`${x.title} ${x.id.replaceAll('-', ' ')}`)
  return (
    <section aria-label="Pictures and records"><h3>Pictures and records</h3>
      <ul class="pics">{show.map((x) => {
        const one = alone.has(x), strip = isStrip(x), cut = x.line ? (one ? x.line.wide : x.line.square) : null
        const how = cut ? 'line' : x.whole ? 'whole as-is' : x.kind !== 'Photo' || stone(x) || x.width > x.height * 1.15 ? 'whole' : x.height > x.width * 1.9 ? 'tall' : x.height > x.width * 1.6 ? 'mid' : ''
        return (
          <li key={x.id} class={strip ? 'strip' : one ? 'lone' : ''} style={x.max && !cut ? { maxWidth: `${x.max}px` } : undefined}>
            <button data-pic={x.id} onClick={() => onPicture(pics, pics.indexOf(x))}>
              <Picture pic={cut ? { ...x, sizes: cut, width: one ? 1000 : 560, height: one ? 500 : 560 } : x} class={how} width={strip || one ? '(max-width: 760px) 92vw, 780px' : '(max-width: 760px) 44vw, 240px'} alt={altFor(x, p)} />
              <span><b>{x.kind}{picName(x) !== x.kind ? '. ' : ''}</b>{picName(x) !== x.kind && picName(x)}{x.year && !picName(x).includes(String(x.year)) ? `, ${x.about ? 'about ' : ''}${x.year}` : ''}{x.label && <em>{tidy(x.label)}</em>}</span>
            </button>
          </li>
        )
      })}</ul>
    </section>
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
  const page = pics.findIndex((x) => x.kind === 'Record')
  const landing = f.site.landings[p.id]
  // Far back, every line rests on the same thing. Say it once, at the end.
  const lines = [...life.dated, ...life.undated]
  const from = lines.length > 1 && lines[0].source && lines.every((m) => m.source === lines[0].source) ? lines[0].source : ''
  return (
    <>
      <Kin f={f} p={p} onOpen={onOpen} />
      {onLand !== undefined && whoseSpot(f, p) && <p class="note spot">{whoseSpot(f, p)}</p>}
      {p.story && <div class="story"><p>{tidy(p.story.text)}</p>{!firstHand(p.story.source) && <Told label={p.story.label} />}{p.story.source && <span class="src">{tidy(p.story.source)}</span>}</div>}
      {(onLand && landing || page >= 0) && <div class="acts">
        {onLand && landing && <button class="btn main" onClick={onLand}><Icon name="down" />Go down to {landing.place}</button>}
        {page >= 0 && !(onLand && landing) && <button class="btn main" onClick={() => onPicture(pics, page)}><Icon name="page" />See the record</button>}
      </div>}
      <Pictures p={p} onPicture={onPicture} />
      {!blank && <section><h3>Life, in order</h3>
        {dated.length > 0 && <ol class="life">{dated.map((m, i) => 'section' in m ? <li key={i}><div class="part-of"><People s={m.section} onPicture={onPicture} /></div></li> : <li key={i}><span class="when">{m.when}</span><Said m={m} once={from} /></li>)}</ol>}
        {life.undated.length > 0 && <><h4>{life.dated.length ? 'No year for these' : 'We have no years'}</h4><ul class="life">{life.undated.map((m, i) => <li key={i}><Said m={m} once={from} /></li>)}</ul></>}
        {!life.dated.length && !life.undated.length && <p class="plain-say">We have a place in the family and nothing else yet.</p>}
        {from && <p class="note">Where this comes from: {tidy(from).charAt(0).toLowerCase() + tidy(from).slice(1).replace(/\.$/, '')}.</p>}
      </section>}
      <Line f={f} p={p} onOpen={onOpen} />
    </>
  )
}

const Why = ({ why, missing }: { why: string; missing: string }) => !why && !missing ? null : <details class="proof-of"><summary>How we know</summary>{why && <p>{tidy(why)}</p>}{missing && <p><b>Still open.</b> {tidy(missing)}</p>}</details>
/** People in one person's records: several names, one name, or only the number a census gave. A name with a page opens it. */
function People({ s, onPicture }: { s: Section; onPicture(l: Pic[], i: number): void }) {
  const c = s.census
  return (
    <section aria-label={tidy(s.title)}>
      <h4 class="named-title">{tidy(s.title)}</h4>
      <Told label={s.label} />
      {s.text && <p class="named-text">{tidy(s.text)}</p>}
      {s.named.length > 0 && <ul class="named">{s.named.map((n) => <li key={n.name + n.year}>{n.scan ? <button onClick={() => onPicture([n.scan!], 0)} aria-label={`${n.name}. See the page`}>{n.name}</button> : <b>{n.name}</b>}<small>{[n.year, tidy(n.age)].filter(Boolean).join('. ')}</small>{n.text && <p>{tidy(n.text)}</p>}</li>)}</ul>}
      <Why why={s.why} missing={s.missing} />
      {c && <div class={s.named.length ? 'named-census' : 'named-count'}>
        {c.text && <p>{tidy(c.text)}</p>}
        {(s.named.length > 0 || c.label !== s.label) && <Told label={c.label} />}
        {c.pages.length > 0 && <div class="acts">{c.pages.map((g, i) => <button key={g.id} class="btn small" onClick={() => onPicture(c.pages, i)}><Icon name="page" />{i === 0 ? `See the ${c.year} page` : c.pages.length > 2 ? `Page ${i + 1}` : 'The next page'}</button>)}</div>}
        <Why why={c.why} missing={c.missing} />
      </div>}
    </section>
  )
}
/** A birth or a wedding the family was there for doesn't need a label that also covers guesses from 1500. */
const firstHand = (source?: string) => /family knows this first-?hand/i.test(source ?? '')
const Said = ({ m, once }: { m: { text: string; label: Label; source: string }; once: string }) => <div><p>{tidy(m.text)}</p>{!firstHand(m.source) && <Told label={m.label} />}{m.source && m.source !== once && <span class="src">{tidy(m.source)}</span>}</div>

/** The line from You up to somebody, one parent at a time. Long lines fold in the middle. */
function Line({ f, p, onOpen }: { f: Family; p: Person; onOpen(id: string): void }) {
  const steps = f.line(p.id)
  const [all, setAll] = useState(false)
  if (steps.length < 2) return null
  const solid = isSolid(p)
  const fold = !all && steps.length > 8
  const show = steps.map((s, i) => ({ s, i })).filter(({ i }) => !fold || i < 3 || i > steps.length - 4)
  return (
    <section><h3>How you’re related</h3>
      {p.proof && <p class="proof"><b>{solid ? (/first-hand/.test(p.proof.weakest) ? '' : 'Every step has a source.') : 'Family story.'}</b> {tidy(p.proof.weakest).replace(/^Every step has a source\. /, '')}</p>}
      <ol class="chain">
        {show.map(({ s, i }) => {
          const prev = steps[i - 1]?.person
          const link = prev?.parents.find((q) => q.id === s.person.id)
          const role = i === 0 ? '' : `${prev!.id === 'you' ? 'Your' : prev!.name.known && prev!.name.short ? `${callThem(prev!).split(' ')[0]}’s` : 'Their'} ${s.role ?? 'parent'}`
          return (
            <>
              {fold && i === steps.length - 3 && <li class="fold"><button class="btn small" onClick={() => setAll(true)}>Show all {steps.length - 1} steps</button></li>}
              <li key={s.person.id} class={`${s.person.id === p.id ? 'here' : ''} ${isSolid(s.person) ? '' : 'faint'}`}>
                {s.person.id === p.id ? <span class="step"><b>{callThem(s.person)}</b><small>{role}{s.person.living ? '' : `, ${lower(lifespan(s.person))}`}</small></span>
                  : <button class="step" onClick={() => onOpen(s.person.id)}><b>{callThem(s.person)}</b><small>{role}{role && !s.person.living ? ', ' : ''}{s.person.living ? '' : lower(lifespan(s.person))}</small></button>}
                {link?.label && <Told label={link.label} />}
                {link && (link.record || link.why) && <Proof link={link} who={callThem(s.person)} />}
              </li>
            </>
          )
        })}
      </ol>
      {[...new Set(p.parents.filter((q) => !q.id && q.why && q.why.length >= 32).map((q) => q.why!))].map((why) => <p class="note" key={why}>{p.parents.filter((q) => !q.id && q.why === why).length > 1 ? 'Father and mother' : cap(p.parents.find((q) => q.why === why)!.role)}: {tidy(why)}</p>)}
    </section>
  )
}
/** How we know one step: what we conclude, then the record and its own words, kept apart so nobody mixes them up. */
const Proof = ({ link, who }: { link: ParentLink; who: string }) => (
  <details class="proof-of step-proof"><summary aria-label={`How we know: ${who}`} title="How we know"><Icon name="next" /></summary>
    {link.why && <p>{tidy(link.why)}</p>}
    {link.record && <p><b>{link.says ? 'The record' : 'Record'}</b> {tidy(link.record)}{link.held ? `. Held by: ${tidy(link.held)}` : ''}</p>}
    {link.says && <><p><b>What it says</b></p><ul>{link.says.split(' / ').map((s, i) => <li key={i}>{tidy(s)}</li>)}</ul></>}
  </details>
)
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)

/** For somebody who isn't on the map: who the map is showing, and how the two belong together. */
function whoseSpot(f: Family, p: Person): string {
  const at = nearestOnMap(f, p)
  if (!at || at.id === p.id) return ''
  const link = p.parents.find((q) => q.id === at.id), first = p.name.known ? firstName(p) || callThem(p) : 'them'
  const how = link ? `${first}’s ${link.role}` : at.parents.some((q) => q.id === p.id) ? `${first}’s child` : p.spouses.includes(at.id) ? (/^Married/.test(p.relation) || saysMarried(p, at) || saysMarried(at, p) ? `who married ${first}` : `who had a family with ${first}`) : lower(f.relation(at))
  return `The map shows ${callThem(at)}, ${how}.`
}
/** The way up and down the family, right under the name: parents, who they married, children. */
function Kin({ f, p, onOpen }: { f: Family; p: Person; onOpen(id: string): void }) {
  const [all, setAll] = useState(false)
  const kids = f.children(p.id)
  const wed = p.spouses.flatMap((id) => f.get(id) ?? [])
  const parents = f.people.includes(p) || p.parents.some((q) => q.id)
  // The tree mostly follows one child in each family, so a lone child far back doesn't mean an only child.
  const one = kids.length === 1 && (p.back ?? 0) > 2 ? 'On your line' : 'Child'
  const show = all || kids.length <= 4 ? kids : kids.slice(0, 3)
  const sibs = siblingsOf(f, p), [allSibs, setAllSibs] = useState(false), beside = allSibs || sibs.length <= 4 ? sibs : sibs.slice(0, 3)
  if (!parents && !wed.length && !kids.length && !sibs.length) return null
  return (
    <section class="near" aria-label="Parents, brothers and sisters, marriage and children">
      <ul class="kin even">
        {/* An empty box draws the eye, so somebody living has none. */}
        {parents && p.parents.filter((q) => f.get(q.id) || !p.living).map((q) => {
          const who = f.get(q.id)
          const role = q.role === 'parent' ? 'Parent' : q.role === 'father' ? 'Father' : 'Mother'
          return who ? <li key={role + who.id}><Go who={who} role={role} onOpen={onOpen} /></li>
            : <li key={role}><span class="kin-none"><b>{role}</b></span></li>
        })}
        {beside.map((k) => <li key={k.id}><Go who={k} role={siblingWord(f, k)} onOpen={onOpen} /></li>)}
        {beside.length < sibs.length && <li><button class="kin-more" aria-expanded={false} onClick={() => setAllSibs(true)}><b>All {sibs.length} brothers and sisters</b></button></li>}
        {wed.map((k) => <li key={k.id}><Go who={k} role={saysMarried(p, k) || saysMarried(k, p) ? 'Married' : 'With'} onOpen={onOpen} /></li>)}
        {show.map((k) => <li key={k.id}><Go who={k} role={one} onOpen={onOpen} /></li>)}
        {show.length < kids.length && <li><button class="kin-more" aria-expanded={false} onClick={() => setAll(true)}><b>All {kids.length} children</b></button></li>}
      </ul>
    </section>
  )
}
const Go = ({ who, role, onOpen }: { who: Person; role: string; onOpen(id: string): void }) => (
  <button onClick={() => onOpen(who.id)}><Face p={who} /><span>{role && <small>{role}</small>}<b>{callThem(who)}</b>{(!who.living || who.born) && <small>{lifespan(who)}</small>}</span></button>
)
