import { useState } from 'preact/hooks'
import type { Family } from '../data/family.ts'
import { callThem, isSolid, lifespan } from '../data/family.ts'
import { lifeInOrder } from '../data/life.ts'
import type { Label, ParentLink, Person, Picture as Pic } from '../data/types.ts'
import { Icon } from './icons.tsx'
import { Face, Picture, Truth, altFor, faceOf, picName, tidy } from './bits.tsx'

interface Props { f: Family; p: Person; onOpen(id: string): void; onPicture(list: Pic[], i: number): void; onLand?: (() => void) | null; heading: preact.Ref<HTMLHeadingElement> }

export function PersonHead({ f, p, heading, onPicture }: Pick<Props, 'f' | 'p' | 'heading' | 'onPicture'>) {
  const face = faceOf(p)
  return (
    <header class="who">
      {face && <button class="who-face" onClick={() => onPicture(p.pictures, p.pictures.indexOf(face))} aria-label={`See the picture of ${callThem(p)}${face.label && face.label !== 'On record' ? `. ${face.label}` : ''}`}><Face p={p} big />{face.label === 'Not confirmed' && <span class="face-says">{tidy(face.label)}</span>}</button>}
      <div>
        <h2 ref={heading} tabIndex={-1} class={p.name.full.length > 30 ? 'long' : p.name.full.length > 17 ? 'mid' : ''}>{p.id === 'you' ? p.ownName ?? 'You' : p.name.known ? p.name.full : callThem(p)}</h2>
        <p class="who-is">{p.id === 'you' ? 'You' : f.relation(p)}</p>
        {(!p.living || p.born) && <p class="years">{lifespan(p)}</p>}
      </div>
    </header>
  )
}

/** Everything we can say about one person, in the same order in the flight, on a phone and in the list. */
export function PersonBody({ f, p, onOpen, onPicture, onLand }: Omit<Props, 'heading'>) {
  const blank = p.living && !p.born && !p.places.length && !p.lines.length
  const life = lifeInOrder(p)
  const page = p.pictures.findIndex((x) => x.kind === 'Record')
  const landing = f.site.landings[p.id]
  // Far back, every line rests on the same thing. Say it once, at the end.
  const lines = [...life.dated, ...life.undated]
  const from = lines.length > 1 && lines[0].source && lines.every((m) => m.source === lines[0].source) ? lines[0].source : ''
  const tree = [...life.dated, ...life.undated].some((m) => m.label === 'In the family tree')
  return (
    <>
      {p.story && <div class="story"><p>{tidy(p.story.text)}</p><Truth label={p.story.label} />{p.story.source && <span class="src">{tidy(p.story.source)}</span>}</div>}
      {(onLand && landing || page >= 0) && <div class="acts">
        {onLand && landing && <button class="btn main" onClick={onLand}><Icon name="down" />Go down to {landing.place}</button>}
        {page >= 0 && !(onLand && landing) && <button class="btn main" onClick={() => onPicture(p.pictures, page)}><Icon name="page" />See the record</button>}
      </div>}
      {p.pictures.length > 0 && <section aria-label="Pictures and records"><h3>Pictures and records</h3>
        <ul class="pics">{p.pictures.map((x, i) => <li key={x.id}><button onClick={() => onPicture(p.pictures, i)}><Picture pic={x} class={x.kind === 'From the time' ? 'whole' : x.kind === 'Photo' && x.height > x.width * 2.2 ? 'tall' : ''} width="(max-width: 760px) 44vw, 200px" alt={altFor(x, p)} /><span><b>{x.kind}{picName(x) !== x.kind ? '. ' : ''}</b>{picName(x) !== x.kind && picName(x)}{x.year ? `, ${x.about ? 'about ' : ''}${x.year}` : ''}{x.label && <em>{tidy(x.label)}</em>}</span></button></li>)}</ul>
      </section>}
      {!blank && <section><h3>Life, in order</h3>
        {life.dated.length > 0 && <ol class="life">{life.dated.map((m, i) => <li key={i}><span class="when">{m.when}</span><Said m={m} once={from} /></li>)}</ol>}
        {life.undated.length > 0 && <><h4>{life.dated.length ? 'No year for these' : 'We have no years'}</h4><ul class="life">{life.undated.map((m, i) => <li key={i}><Said m={m} once={from} /></li>)}</ul></>}
        {!life.dated.length && !life.undated.length && <p class="plain-say">We have a place in the family and nothing else yet.</p>}
        {from && <p class="note">Where this comes from: {tidy(from).charAt(0).toLowerCase() + tidy(from).slice(1).replace(/\.$/, '')}.</p>}
        {tree && <p class="note">“In the family tree” means somebody entered it in the tree. We haven’t checked it against a record.</p>}
      </section>}
      <Line f={f} p={p} onOpen={onOpen} />
      <Kin f={f} p={p} onOpen={onOpen} />
    </>
  )
}

const Said = ({ m, once }: { m: { text: string; label: Label; source: string }; once: string }) => <div><p>{tidy(m.text)}</p><Truth label={m.label} />{m.source && m.source !== once && <span class="src">{tidy(m.source)}</span>}</div>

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
          const role = i === 0 ? '' : `${prev!.id === 'you' ? 'Your' : 'Their'} ${s.role ?? 'parent'}`
          return (
            <>
              {fold && i === steps.length - 3 && <li class="fold"><button class="btn small" onClick={() => setAll(true)}>Show all {steps.length - 1} steps</button></li>}
              <li key={s.person.id} class={`${s.person.id === p.id ? 'here' : ''} ${isSolid(s.person) ? '' : 'faint'}`}>
                {s.person.id === p.id ? <span class="step"><b>{callThem(s.person)}</b><small>{role}{s.person.living ? '' : `, ${lower(lifespan(s.person))}`}</small></span>
                  : <button class="step" onClick={() => onOpen(s.person.id)}><b>{callThem(s.person)}</b><small>{role}{role && !s.person.living ? ', ' : ''}{s.person.living ? '' : lower(lifespan(s.person))}</small></button>}
                {link?.label && <Truth label={link.label} />}
                {link && (link.record || link.why) && <Proof link={link} />}
              </li>
            </>
          )
        })}
      </ol>
    </section>
  )
}
/** How we know one step: what we conclude, then the record and its own words, kept apart so nobody mixes them up. */
const Proof = ({ link }: { link: ParentLink }) => (
  <details class="proof-of"><summary>How we know</summary>
    {link.why && <p>{tidy(link.why)}</p>}
    {link.record && <p><b>{link.says ? 'The record' : 'Record'}</b> {tidy(link.record)}{link.held ? `. Held by: ${tidy(link.held)}` : ''}</p>}
    {link.says && <><p><b>What it says</b></p><ul>{link.says.split(' / ').map((s, i) => <li key={i}>{tidy(s)}</li>)}</ul></>}
  </details>
)
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)

function Kin({ f, p, onOpen }: { f: Family; p: Person; onOpen(id: string): void }) {
  const kids = f.children(p.id)
  const wed = p.spouses.flatMap((id) => f.get(id) ?? [])
  const parents = f.site.people.includes(p) || p.parents.some((q) => q.id)
  // Brothers and sisters, only when the tree has them. Somebody who shares one parent counts, and we don't say which.
  const sibs = [...new Set(p.parents.flatMap((q) => (q.id ? f.children(q.id) : [])))].filter((x) => x.id !== p.id)
  return (
    <section><h3>Family</h3>
      <ul class="kin">
        {parents && p.parents.map((q, i) => {
          const who = f.get(q.id)
          const role = q.role === 'parent' ? 'Parent' : q.role === 'father' ? 'Father' : 'Mother'
          return who ? <li key={i}><Go who={who} role={role} onOpen={onOpen} /></li>
            : <li key={i}><span class="kin-none"><small>{role}</small><b>{tidy(q.why ?? "We don't know.")}</b></span></li>
        })}
        {wed.map((k) => <li key={k.id}><Go who={k} role="Married" onOpen={onOpen} /></li>)}
        {kids.map((k) => <li key={k.id}><Go who={k} role="Child" onOpen={onOpen} /></li>)}
        {sibs.map((k) => <li key={k.id}><Go who={k} role="Brother or sister" onOpen={onOpen} /></li>)}
      </ul>
    </section>
  )
}
const Go = ({ who, role, onOpen }: { who: Person; role: string; onOpen(id: string): void }) => (
  <button onClick={() => onOpen(who.id)}><Face p={who} /><span><small>{role}</small><b>{callThem(who)}</b>{(!who.living || who.born) && <small>{lifespan(who)}</small>}</span></button>
)
