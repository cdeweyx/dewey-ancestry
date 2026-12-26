import { useEffect, useState } from 'preact/hooks'
import type { Family } from '../../data/family.ts'
import { tidy } from '../../ui/bits.tsx'
import { useBack } from '../../ui/back.ts'
import { Unsure } from '../../ui/unsure.tsx'
import { piecesOf, shapeOf, spotsOf, waitsOf, type Face, type Shot, type Size, type Spot, type Story } from './story.ts'

interface Going { f: Family; /** The step's own address, for a link that's opened in another tab */ at: string; /** Null in Full Screen, where a press goes on */ onPerson: ((id: string) => void) | null; /** Near enough that its pictures are fetched */ near: boolean; /** It's the step on the screen */ now: boolean; onPicture: ((id: string) => (() => void) | null) | null }

const srcset = (all: Size[]) => all.map((s) => `${s.src} ${s.w}w`).join(', '), biggest = (all: Size[]) => all[all.length - 1].src
const letters = (all: string[]) => Math.max(...all.map((t) => [...t].length))
/** How wide a word is, in letters: an i or an l takes about half the room of the others, and an m half as much again. */
const room = (t: string) => [...t].reduce((n, c) => n + (/[iljtfrI ]/.test(c) ? .55 : /[mwMW]/.test(c) ? 1.5 : /\p{Lu}/u.test(c) ? 1.2 : 1), 0)

/** A picture in its frame. One that didn't come says so there, and it's asked for again when the connection is back, or when somebody comes to its step. */
function Pic({ now, ...more }: { now: boolean; alt: string; sizes: string; srcset: string; src: string; width?: number; height?: number }) {
  const [lost, setLost] = useState(false), [turn, setTurn] = useState(0), again = () => setTurn((n) => n + 1)
  useBack(lost, again); useEffect(() => { if (now && lost) again() }, [now])
  return <><img key={turn} {...more} data-lost={lost || undefined} aria-hidden={lost || undefined} onError={() => setLost(true)} onLoad={() => setLost(false)} decoding="async" draggable={false} />{lost && <span class="su-lost">The picture didn’t open.</span>}</>
}

/** A name that opens that person's page, wherever they're in the family file. */
function To({ f, at, onPerson, id, class: cls, children, ...more }: Pick<Going, 'f' | 'at' | 'onPerson'> & { id: string | null; class: string; children: preact.ComponentChildren; [k: `data-${string}`]: unknown; 'aria-label'?: string; 'aria-hidden'?: boolean }) {
  const p = id ? f.get(id) : undefined
  return p && onPerson ? <a class={cls} href={`${at}?person=${encodeURIComponent(p.id)}`} {...more} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); onPerson(p.id) }}>{children}</a> : <span class={cls} {...more}>{children}</span>
}

/** One step, with everything on it in its place. It reads by itself, so it's whole with less motion and in a screen reader. */
export function One({ story, i, head, ...go }: Going & { story: Story; i: number; /** what the first step has over its names */ head?: preact.ComponentChildren }) {
  const { f, at, onPerson, near, now, onPicture } = go, to = { f, at, onPerson }, s = story.steps[i], spots = spotsOf(f, story, i), shape = shapeOf(s), away = waitsOf(story.steps, i), id = `summary-${i + 1}`
  const three = (spot: Spot) => story.names.flatMap((x, n) => (spots[n] === spot ? [{ ...x, n }] : []))
  // These are called, not mounted: a component made here would be a new one on every draw, and replace what's on the page.
  /** One of the three, where the story is about them. */
  const name = (x: { name: string; id: string; n: number }) => <To key={x.n} {...to} id={x.id} class="su-name" data-name={x.n}>{x.name}</To>
  /** One of the three waiting at the edge. It's there to be seen getting closer, so nobody hears it on every step. */
  const wait = (spot: Spot) => { const all = three(spot); return all.length ? <p class={`su-wait is-${spot.split(' ').at(-1)}`} aria-hidden="true">{all.map((x) => <span key={x.n} class="su-name" data-name={x.n}>{x.name}</span>)}</p> : null }
  /** A place that waits, like a name does. */
  const far = (spot: Spot) => { const all = away.filter((x) => x.spot === spot); return all.length ? <p class={`su-wait is-${spot.split(' ').at(-1)}`} aria-hidden="true">{all.map((x) => <span key={x.text} class="su-name" data-place={x.text} style={{ '--letters': room(x.text) }}>{tidy(x.text)}</span>)}</p> : null }
  const other = ({ text, id }: { text: string; id: string | null }) => <To key={text} {...to} id={id} class="su-name is-other">{tidy(text)}</To>
  const big = three('big'), others = s.big.filter((b) => !big.some((x) => x.id === b.id)), said = [...big.map((x) => x.name), ...others.map((x) => x.text)]
  const picture = (x: Shot, cls: string, sizes: string) => {
    const press = onPicture?.(x.id), inside = near && <Pic now={now} alt={press ? '' : tidy(x.alt)} sizes={sizes} srcset={srcset(x.sizes)} src={biggest(x.sizes)} width={x.w} height={x.h} />
    return press ? <button key={x.alt} class={`${cls} dw-print`} style={{ '--ratio': x.w / x.h }} data-pic={x.id} aria-label={`Open the Picture: ${tidy(x.alt)}`} onClick={press}>{inside}</button> : <span key={x.alt} class={`${cls} dw-print`} style={{ '--ratio': x.w / x.h }}>{inside}</span>
  }
  const round = (x: Face) => <span class="su-round dw-round">{near && <Pic now={now} alt="" sizes="(max-width: 760px) 46vw, 32vh" srcset={srcset(x.sizes)} src={x.sizes[Math.min(2, x.sizes.length - 1)].src} />}</span>

  return (
    <section class={`su-step is-${s.kind.replaceAll(' ', '-')}${s.places ? ' is-open' : ''}${shape ? ` is-${shape}` : ''}`} data-step={i + 1} aria-labelledby={id} style={shape ? { '--waits': away.filter((x) => x.spot === 'right').length } : undefined}>
      {head}
      {(spots.includes('top left') || spots.includes('top right') || away.some((x) => x.spot === 'top left')) && <div class="su-top">{far('top left')}{wait('top left')}{wait('top right')}</div>}
      <div class="su-main" style={{ '--letters': Math.max(4, letters(said.length ? said : ['']) ), '--both': Math.max(9, said.join(' ').length) }}>
        {shape && s.big.map((b, k) => <p key={b.text} class={`su-town${k === s.big.length - 1 ? ' is-last' : ''}`} style={{ '--k': k, '--more': s.big.length - 1 - k, '--letters': Math.max(4, room(b.text)) }}><span class="su-name" data-place={b.text}>{tidy(b.text)}</span>{b.year && <>{' '}<span class="su-year">{b.year}</span></>}</p>)}
        {s.places && story.names.map((x, n) => <p key={n} class={`su-start is-${n}`}>{name({ ...x, n })}<span class="su-where dw-story" data-where={n}>{tidy(s.places![n])}</span></p>)}
        {!s.places && s.kind === 'names' && <><p class="su-two">{big.map((x) => name(x))}{others.map((b) => other(b))}</p>{s.lines && <div class="su-lines">{s.lines.map((x) => picture(x, 'su-line', '(max-width: 760px) 88vw, 44vw'))}</div>}</>}
        {s.kind === 'name and face' && <div class="su-two is-faced">{big.map((x) => name(x))}{s.faces!.map((x) => <To key={x.id} {...to} id={x.person} class="su-one">{round(x)}<span class="su-name is-other">{tidy(x.name)}</span></To>)}</div>}
        {s.kind === 'quote' && <>{s.faces?.map((x) => <figure key={x.id} class="su-who"><To {...to} id={x.person} class="su-one" aria-label={x.name}>{round(x)}</To>{x.words && <figcaption class="dw-story">{tidy(x.words)}</figcaption>}</figure>)}<blockquote class="su-quote">{s.big.map((b) => `“${tidy(b.text)}”`)}</blockquote></>}
        {s.kind === 'plain' && <p class="su-list" aria-hidden="true" style={{ '--rows': s.big.length }}>{s.big.map((b) => <span key={b.text}>{tidy(b.text)}</span>)}</p>}
        {s.kind === 'faces' && <div class="su-pair">{s.faces!.map((x, k) => <div key={x.id} class="su-side"><p class="su-over">{three(k ? 'over 1' : 'over 0').map((y) => name(y))}</p><To {...to} id={x.person} class="su-one">{round(x)}<span class="su-name is-other">{tidy(x.name)}</span></To></div>)}</div>}
        {s.kind === 'photo' && s.photo && <><figure class="su-photo" style={{ '--own': s.photo.own.join(' '), '--ratio': s.photo.w / s.photo.h }}>{picture(s.photo, 'su-whole', '(max-width: 760px) 60vw, 48vh')}<figcaption class="dw-story">{tidy(s.photo.caption)}</figcaption></figure><p class="su-three">{three('beside').map((x) => name(x))}</p></>}
      </div>
      <div class="su-said">
        <h2 id={id} tabIndex={-1} class={s.quiet ? 'sr' : 'su-bold'}>{tidy(s.bold).replace(/\b(was) (?=\d)/g, '$1\u00a0')}</h2>
        <p class="su-small">{piecesOf(tidy(s.words).replace(/(\d)-(?=\w)/g, '$1-\u2060')).map((x, n) => (typeof x === 'string' ? x : <To key={n} {...to} id={x.id} class="su-link dw-link">{x.name}</To>))}<Unsure why={s.unsure} /></p>
        {s.note && <p class="su-note">{tidy(s.note)}</p>}
      </div>
      <div class="su-foot">{wait('left')}{far('left')}{far('right')}{wait('right')}</div>
    </section>
  )
}
