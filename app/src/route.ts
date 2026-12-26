import { useEffect, useRef, useState } from 'preact/hooks'
import type { ViewId } from './views/names.ts'

export type Route =
  | { at: 'above' }
  | { at: 'person'; id: string; chapter?: string; map?: true } // `map`: on a phone it's the map with them in the middle, and their page stays closed
  | { at: 'home'; id: string } // on the ground at somebody's place
  | { at: 'list'; id: string | null }
  | { at: 'everyone'; id: string | null; chapter?: string } // every name on one page, and whose page is open over it
  | { at: 'view'; view: ViewId; path: string[]; person: string | null; chapter?: string } // a view beside the map, and whose page is open over it. A chapter is read in that same page

const plain = (x: string) => { try { return decodeURIComponent(x) } catch { return '' } }
/** The views that are open for visiting. The address of any other leads to the map. */
let open: readonly string[] = []
export const openViews = (ids: readonly string[]) => { open = ids }

export function parse(hash: string): Route {
  const [where, more = ''] = hash.replace(/^#\/?/, '').split('?')
  const [a, b, ...rest] = where.split('/').map(plain), asked = new URLSearchParams(more), slug = asked.get('chapter'), chapter = slug ? { chapter: slug } : {}
  if (a === 'person' && b) return { at: 'person', id: b, ...chapter, ...(!slug && asked.get('on') === 'map' ? { map: true as const } : {}) }
  if (a === 'home' && b) return { at: 'home', id: b }
  if (a === 'list') return { at: 'list', id: b || null }
  if (a === 'everyone') return { at: 'everyone', id: b || null, ...(b ? chapter : {}) }
  if (open.includes(a)) return { at: 'view', view: a as ViewId, path: [b, ...rest].filter(Boolean), person: asked.get('person') || null, ...(asked.get('person') ? chapter : {}) }
  return { at: 'above' }
}
export function href(r: Route): string {
  if (r.at === 'above') return '#/'
  const ask = [r.at === 'view' && r.person ? `person=${encodeURIComponent(r.person)}` : '', 'chapter' in r && r.chapter ? `chapter=${encodeURIComponent(r.chapter)}` : r.at === 'person' && r.map ? 'on=map' : ''].filter(Boolean).join('&'), more = ask ? `?${ask}` : ''
  if (r.at === 'view') return `#/${[r.view, ...r.path].map(encodeURIComponent).join('/')}${more}`
  return `#/${r.at}${r.id ? `/${encodeURIComponent(r.id)}` : ''}${more}`
}
/** Whether the last change was a press in the app, and not the browser's Back or Forward. */
export const came = { byPress: false, pressing: false }
/** Goes there as a new step, or in place of the step it's on. */
export const go = (r: Route, replace = false) => { if (location.hash === href(r)) return; came.pressing = true; if (replace) location.replace(href(r)); else location.hash = href(r) }

/** Closes a chapter back to the page it was opened from: a step back when that's the step before this one, so Back never returns to it by surprise. */
export function shutChapter(r: Extract<Route, { at: 'person' | 'everyone' | 'view' }>, under: Route | null) {
  const page = { ...r, chapter: undefined }
  if (came.byPress && under && href(under) === href(page)) history.back(); else go(page, true)
}

export function useRoute(): Route {
  const [r, set] = useState(() => parse(location.hash)), drawn = useRef(location.hash)
  // Somebody can press a face on the still after this was first drawn and before it listens, so it looks once more as it starts to.
  useEffect(() => { const f = () => { came.byPress = came.pressing; came.pressing = false; set(parse(location.hash)) }; addEventListener('hashchange', f); if (location.hash !== drawn.current) f(); return () => removeEventListener('hashchange', f) }, [])
  return r
}
