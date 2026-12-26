import { useState } from 'preact/hooks'
import { chaptersOf, doubtIn, familyKnows, picturesIn } from '../data/chapters.ts'
import type { Family, Kin } from '../data/family.ts'
import type { Chapter, Person, Picture as Pic } from '../data/types.ts'
import { apart, beside, kinWord, longest, nameFor, oneStop } from '../data/words.ts'
import { Gap, tidy } from './bits.tsx'
import { Icon } from './icons.tsx'
import { Print, Rows, Source, truth } from './person.tsx'

/** The way in, on somebody's page: each chapter they're in, by its title alone, since its years would read as theirs. */
export function ChapterLinks({ f, p, onChapter }: { f: Family; p: Person; onChapter(slug: string): void }) {
  const all = chaptersOf(f, p)
  if (!all.length) return null
  return <div class="chapters-of">{all.map((c) => <button key={c.slug} class="act" onClick={() => onChapter(c.slug)}><span><span class="dw-story dw-link">{tidy(c.title)}</span></span></button>)}</div>
}
export const ChapterHead = ({ c, from, heading, onBack }: { c: Chapter; /** Whose page it was opened from */ from: string; heading: preact.Ref<HTMLHeadingElement>; onBack(): void }) => <header class="who is-chapter"><div><button class="act dw-fact" aria-label={`Back to ${from}`} onClick={onBack}><Icon name="back" /><span class="dw-link">{from}</span></button><h2 ref={heading} tabIndex={-1} class="dw-person" style={{ '--longest': longest(c.title) }}>{tidy(c.title)}</h2>{c.years && <p class="dw-fact">{c.years}</p>}</div></header>

/** Every claim behind some words: what it says, how sure we are, and where that was read. */
const Claims = ({ how, pics, onPicture }: { how: Chapter['paragraphs'][number]['how']; pics: Pic[]; onPicture(list: Pic[], i: number): void }) => <div class="how-says dw-small"><ul>{how.map((x, i) => <li key={i}><b>{oneStop(tidy(x.says))}</b><span>{!familyKnows(x.source) && beside(x.label, x.says) && `${tidy(x.label)}. `}<Source text={x.source.replace(/\.$/, '')} pics={pics} onPicture={onPicture} />.{x.url && <> <a class="dw-link" href={x.url} target="_blank" rel="noreferrer">See It Online</a></>}</span></li>)}</ul></div>

function Paragraph({ q, pics, onPicture }: { q: Chapter['paragraphs'][number]; pics: Pic[]; onPicture(list: Pic[], i: number): void }) {
  const [on, set] = useState(false), doubt = beside(doubtIn(q.how), q.text)
  return <div class="told"><p class="dw-caption">{tidy(q.text)}{doubt && <><Gap /><button class="how-is dw-small is-sure" aria-expanded={on} onClick={() => set(!on)}><span class="dw-link">{truth(doubt)}</span></button></>}</p>{on && <Claims how={q.how} pics={pics} onPicture={onPicture} />}</div>
}

/** One chapter, read in the same panel or sheet as the page it was opened from. */
export function ChapterBody({ f, c, p, onOpen, onPicture }: { f: Family; c: Chapter; p: Person; onOpen(id: string): void; onPicture(list: Pic[], i: number): void }) {
  const [on, set] = useState(false), pics = picturesIn(f, c), list = pics.map((x) => x.pic)
  // A chapter that opens on a long paragraph has its first picture over it.
  const lead = (c.paragraphs[0]?.text.length ?? 0) > 500 && !pics.some((x) => !x.after) ? pics[0] : undefined
  const at = (n: number) => pics.filter((x) => (x === lead ? 0 : x.after) === n).map(({ pic }) => <figure key={pic.id}><Print pic={pic} says={false} whole onPress={() => onPicture(list, list.indexOf(pic))} /><figcaption class="dw-small">{tidy(pic.caption || pic.title)}</figcaption></figure>)
  const rows = c.about.flatMap((id) => f.get(id) ?? []).filter((x) => x !== p).map((x) => ({ person: x, name: nameFor(f, x), role: [kinWord(f, x), apart(f, x)].filter((s, i, a) => s && a.indexOf(s) === i).join(', ') }))
  const people: Kin[] = rows.length > 6 ? [...rows.slice(0, 5), { more: `${rows.length - 5} More`, rows: rows.slice(5) }] : rows
  return (
    <>
      <div class="chapter">
        {at(0)}
        {c.paragraphs.map((q, i) => [<Paragraph key={i} q={q} pics={list} onPicture={onPicture} />, ...at(i + 1)])}
      </div>
      {c.open.length > 0 && <section class="chapter-open"><h3 class="dw-fact">What We Don’t Know</h3><ul>{c.open.map((s) => <li key={s} class="dw-caption">{tidy(s)}</li>)}</ul></section>}
      {people.length > 0 && <section class="family"><h3 class="sr">Who It’s About</h3><Rows rows={people} onOpen={onOpen} /></section>}
      <div class="told"><button class="how-is dw-small" aria-expanded={on} onClick={() => set(!on)}><span class="dw-link">How We Know</span></button>{on && <Claims how={c.paragraphs.flatMap((q) => q.how)} pics={list} onPicture={onPicture} />}</div>
    </>
  )
}
