import { picturesOf } from '../data/chapters.ts'
import type { Family } from '../data/family.ts'
import type { Label, Person, Picture as Pic } from '../data/types.ts'
import { kindWord, underName } from '../data/words.ts'
import { type ComponentChildren, Fragment } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import type { Part } from './fit.ts'

const MARK: Record<Label, string> = { 'On record': 'record', Probably: 'probably', 'Family story': 'story', "We don't know": 'unknown', 'In the family tree': 'tree' }
/** Real quotation marks and apostrophes. A mark opens at the start of a word and closes everywhere else. A month keeps its day on its line. */
export const tidy = (s: string) => s.replace(/(^|[\s([{“‘\u2013/])"(?=\S)/g, '$1“').replace(/"/g, '”').replace(/(^|[\s([{“])'(?=\p{L})(?!(?:tis|twas|em|til|round)\b)/giu, '$1‘').replace(/'/g, '’')
  .replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December) (?=\d{1,2}(?!\d))/g, '$1\u00a0')

/** The four truth labels, always in words. The mark in front is only a second way to see the same thing. */
export const Truth = ({ label }: { label: Label }) => <span class={`truth t-${MARK[label]}`}><i aria-hidden="true" />{tidy(label)}</span>

/** What each label means, for when somebody presses one. */
export const MEANS: Record<Label, string> = { 'On record': 'Somebody has read a record that says so.', Probably: 'The records point that way, but none says so outright.', 'Family story': 'Somebody told it, or it’s only in a family tree.', "We don't know": 'Nobody has found it yet.', 'In the family tree': 'It’s in a family tree, and we haven’t found a record of it.' }
/** Safari starts fetching the moment it's given an address, in the order these are written, so `loading` and `sizes` come before `srcset` and `src`. */
export function Picture({ pic, width, alt, class: cls, part }: { pic: Pic; width: string; alt: string; class?: string; /** It's only this part of the whole picture, so nothing takes it for the whole */ part?: Part }) {
  const [bad, setBad] = useState(false)
  if (bad) return <span class={`no-pic ${cls ?? ''}`} role="img" aria-label={alt}>The picture didn’t load</span>
  return <img loading="lazy" decoding="async" class={cls} data-part={part?.join(' ')} alt={alt} width={pic.width} height={pic.height} draggable={false} onError={() => setBad(true)} sizes={width} srcset={pic.sizes.map((s) => `${s.src} ${s.w}w`).join(', ')} src={pic.sizes[Math.min(1, pic.sizes.length - 1)].src} />
}

/** The space before a label that follows some words. It goes away when the label drops to the next line, so nothing is left indented. */
export const Gap = () => <span class="gap"> </span>
export const faceOf = (p: Person) => picturesOf(p).find((x) => x.face) ?? null
/** What to call a picture: its title, or a short caption, or just what kind of thing it is. */
export const picName = (x: Pic) => tidy(x.title || (x.caption && x.caption.length < 60 ? x.caption.replace(/\.$/, '') : '') || (x.face ? 'Portrait' : kindWord(x.kind)))
export const altFor = (x: Pic, p?: Person) => tidy(x.alt || [x.kind === 'Photo' && p && x.face ? `${p.name.short}` : x.title, x.caption].filter(Boolean).join('. '))

/** A round face, or nothing at all. We never draw a stand-in for somebody with no photo. */
export const Face = ({ p, big }: { p: Person; big?: boolean }) => {
  const f = faceOf(p)
  return f?.face ? <span class={`face${big ? ' big' : ''}`}><img loading="lazy" decoding="async" alt="" draggable={false} sizes={big ? '160px' : '56px'} srcset={f.face.map((s) => `${s.src} ${s.w}w`).join(', ')} src={f.face[0].src} /></span> : null
}

/** How wide each round face is shown, for the browser to pick a file by. The same widths are in panel.css and system.css, so change them together. */
const SIDEWAYS = '(max-height: 480px) and (min-width: 561px)', FACES = {
  row: '34px', list: '40px', child: '80px',
  near: `${SIDEWAYS} 52px, (max-width: 760px) 84px, 66px`,
  page: `${SIDEWAYS} 84px, (max-width: 760px) 92px, 112px`,
}
/** Somebody's picture the way the whole site shows one: round, in a thin gilt edge. Nobody without a picture gets a stand-in. `at` is where it is, which says how wide. */
export const Round = ({ p, at = 'row' }: { p: Person; at?: keyof typeof FACES }) => {
  const f = faceOf(p), big = at === 'page' || at === 'child'
  return f?.face ? <span class={`dw-round${big ? '' : ' is-small'}`}><img loading="lazy" decoding="async" alt="" draggable={false} sizes={FACES[at]} srcset={f.face.map((s) => `${s.src} ${s.w}w`).join(', ')} src={f.face[0].src} /></span> : null
}

/** Words that stay on one line where they fit. */
const Whole = ({ on, children }: { on: boolean; children: ComponentChildren }) => (on ? <span class="one-name">{children}</span> : <>{children}</>)
/** The line under somebody's name in a list. A name in it is never split across two lines, and neither are the years, or "married to Amos Merrow" after them. */
export const Under = ({ f, p }: { f: Family; p: Person }) => <>{underName(f, p).map((x, i) => <Fragment key={i}>{i > 0 && ', '}{x.when ? <span class="when">{tidy(x.text)}</span> : <Whole on={i > 0}>{tidy(x.text).split(/(\p{Lu}[\p{L}.’'-]*(?: \p{Lu}[\p{L}.’'-]*)+)/u).map((t, n) => (n % 2 ? <span class="one-name" key={n}>{t}</span> : t))}</Whole>}</Fragment>)}</>

/** Two letters at most, and none at all when we don't have the name. */
export const initials = (p: Person) => {
  if (!p.name.known) return ''
  const w = (p.id === 'you' ? p.ownName ?? '' : p.name.short).split(/\s+/).filter((x) => /^\p{L}/u.test(x) && !/^(jr|sr|i{1,3}|iv|rev|dr|mrs?|miss|capt|sir)\.?,?$/i.test(x))
  return [...new Set([w[0], w.at(-1)])].map((x) => x?.charAt(0).toUpperCase() ?? '').join('')
}
/** In a list of people, the space where a face goes is always there, so names line up. With no photo it holds initials and never a drawn face. */
export const FaceSlot = ({ p }: { p?: Person }) => p && faceOf(p)?.face ? <Face p={p} /> : <span class={`face initials${p?.name.known ? '' : ' unknown'}`} aria-hidden="true">{p && initials(p)}</span>

// Safari doesn't give the focus to a button that's pressed, so the last one pressed is remembered here.
let pressed: { on: HTMLElement | null; at: number } = { on: null, at: 0 }
addEventListener('click', (e) => { pressed = { on: (e.target as Element | null)?.closest?.<HTMLElement>('button, a[href]') ?? null, at: performance.now() } }, true)

/** The button or link that was pressed last. */
export const lastPressed = () => pressed.on

/** Moves the reading position to what just opened, and hands it back when it closes. */
export function useFocusHere<T extends HTMLElement>(key: unknown, on = true) {
  const ref = useRef<T>(null)
  useEffect(() => {
    if (!on) return
    const now = document.activeElement as HTMLElement | null, was = now && now !== document.body ? now : performance.now() - pressed.at < 1000 ? pressed.on : now
    ref.current?.focus({ preventScroll: true })
    return () => { if (was?.isConnected && (document.activeElement === document.body || !document.activeElement)) was.focus({ preventScroll: true }) }
  }, [key, on])
  return ref
}

/** Keeps Tab inside an open window that covers everything else. */
export function trapTab(e: KeyboardEvent) {
  if (e.key !== 'Tab') return
  const box = e.currentTarget as HTMLElement
  const all = [...box.querySelectorAll<HTMLElement>('a[href],button:not(:disabled),input,select,[tabindex="0"]')].filter((x) => x.offsetParent !== null)
  if (!all.length) return
  const first = all[0], last = all[all.length - 1]
  if (e.shiftKey && (document.activeElement === first || document.activeElement === box)) { e.preventDefault(); last.focus() }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
}
