import { useEffect, useState } from 'preact/hooks'

export type Route =
  | { at: 'above' }
  | { at: 'person'; id: string }
  | { at: 'home'; id: string } // on the ground at somebody's place
  | { at: 'list'; id: string | null }

export function parse(hash: string): Route {
  const [a, b] = hash.replace(/^#\/?/, '').split('/').map((x) => { try { return decodeURIComponent(x) } catch { return '' } })
  if (a === 'person' && b) return { at: 'person', id: b }
  if (a === 'home' && b) return { at: 'home', id: b }
  if (a === 'list') return { at: 'list', id: b || null }
  return { at: 'above' }
}
export const href = (r: Route) => (r.at === 'above' ? '#/' : r.at === 'list' ? `#/list${r.id ? `/${encodeURIComponent(r.id)}` : ''}` : `#/${r.at}/${encodeURIComponent(r.id)}`)
export const go = (r: Route) => { if (location.hash !== href(r)) location.hash = href(r) }

export function useRoute(): Route {
  const [r, set] = useState(() => parse(location.hash))
  useEffect(() => { const f = () => set(parse(location.hash)); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return r
}
