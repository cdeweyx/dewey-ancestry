import type { Label, Person, Picture as Pic } from '../data/types.ts'
import { useEffect, useRef, useState } from 'preact/hooks'

const MARK: Record<Label, string> = { 'On record': 'record', Probably: 'probably', 'Family story': 'story', "We don't know": 'unknown', 'In the family tree': 'tree' }
export const tidy = (s: string) => s.replace(/'/g, '’')

/** The four truth labels, always in words. The mark in front is only a second way to see the same thing. */
export const Truth = ({ label }: { label: Label }) => <span class={`truth t-${MARK[label]}`}><i aria-hidden="true" />{tidy(label)}</span>

export function Picture({ pic, width, alt, class: cls }: { pic: Pic; width: string; alt: string; class?: string }) {
  const [bad, setBad] = useState(false)
  if (bad) return <span class={`no-pic ${cls ?? ''}`} role="img" aria-label={alt}>The picture didn’t load</span>
  return <img class={cls} alt={alt} src={pic.sizes[Math.min(1, pic.sizes.length - 1)].src} srcset={pic.sizes.map((s) => `${s.src} ${s.w}w`).join(', ')} sizes={width} width={pic.width} height={pic.height} loading="lazy" decoding="async" draggable={false} onError={() => setBad(true)} />
}

export const faceOf = (p: Person) => p.pictures.find((x) => x.face) ?? null
/** What to call a picture: its title, or a short caption, or just what kind of thing it is. */
export const picName = (x: Pic) => tidy(x.title || (x.caption && x.caption.length < 60 ? x.caption.replace(/\.$/, '') : '') || (x.face ? 'Portrait' : x.kind))
export const altFor = (x: Pic, p?: Person) => [x.kind === 'Photo' && p && x.face ? `${p.name.short}` : x.title, x.caption].filter(Boolean).join('. ')

/** A round face, or nothing at all. We never draw a stand-in for somebody with no photo. */
export const Face = ({ p, big }: { p: Person; big?: boolean }) => {
  const f = faceOf(p)
  return f?.face ? <span class={`face${big ? ' big' : ''}`}><img alt="" src={f.face[0].src} srcset={f.face.map((s) => `${s.src} ${s.w}w`).join(', ')} sizes={big ? '160px' : '56px'} loading="lazy" decoding="async" draggable={false} /></span> : null
}

/** Moves the reading position to what just opened, and hands it back when it closes. */
export function useFocusHere<T extends HTMLElement>(key: unknown, on = true) {
  const ref = useRef<T>(null)
  useEffect(() => {
    if (!on) return
    const was = document.activeElement as HTMLElement | null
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
