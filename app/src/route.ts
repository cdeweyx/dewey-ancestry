import { useEffect, useState } from 'preact/hooks'
import type { ViewId } from './views/names.ts'

export type Route =
  | { at: 'above' }
  | { at: 'person'; id: string }
  | { at: 'home'; id: string } // on the ground at somebody's place
  | { at: 'list'; id: string | null }
  | { at: 'everyone'; id: string | null } // every name on one page, and whose page is open over it
  | { at: 'view'; view: ViewId; path: string[]; person: string | null } // a view beside the map, and whose page is open over it

const plain = (x: string) => { try { return decodeURIComponent(x) } catch { return '' } }
/** The views that are open for visiting. The address of any other leads to the map. */
let open: readonly string[] = []
export const openViews = (ids: readonly string[]) => { open = ids }

export function parse(hash: string): Route {
  const [where, more = ''] = hash.replace(/^#\/?/, '').split('?')
  const [a, b, ...rest] = where.split('/').map(plain)
  if (a === 'person' && b) return { at: 'person', id: b }
  if (a === 'home' && b) return { at: 'home', id: b }
  if (a === 'list') return { at: 'list', id: b || null }
  if (a === 'everyone') return { at: 'everyone', id: b || null }
  if (open.includes(a)) return { at: 'view', view: a as ViewId, path: [b, ...rest].filter(Boolean), person: new URLSearchParams(more).get('person') || null }
  return { at: 'above' }
}
export function href(r: Route): string {
  if (r.at === 'above') return '#/'
  if (r.at === 'list' || r.at === 'everyone') return `#/${r.at}${r.id ? `/${encodeURIComponent(r.id)}` : ''}`
  if (r.at === 'view') return `#/${[r.view, ...r.path].map(encodeURIComponent).join('/')}${r.person ? `?person=${encodeURIComponent(r.person)}` : ''}`
  return `#/${r.at}/${encodeURIComponent(r.id)}`
}
/** Whether the last change was a press in the app, and not the browser's Back or Forward. */
export const came = { byPress: false, pressing: false }
/** Goes there as a new step, or in place of the step it's on. */
export const go = (r: Route, replace = false) => { if (location.hash === href(r)) return; came.pressing = true; if (replace) location.replace(href(r)); else location.hash = href(r) }

export function useRoute(): Route {
  const [r, set] = useState(() => parse(location.hash))
  useEffect(() => { const f = () => { came.byPress = came.pressing; came.pressing = false; set(parse(location.hash)) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return r
}
