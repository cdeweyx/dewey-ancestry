import { useEffect, useRef, useState } from 'preact/hooks'
import type { ViewId } from './views/names.ts'

export type Route =
  | { at: 'above' }
  | { at: 'person'; id: string; chapter?: string; map?: true } // `map`: on a phone it's the map with them in the middle, and their page stays closed
  | { at: 'home'; id: string } // on the ground at somebody's place
  | { at: 'list'; id: string | null }
  | { at: 'everyone'; id: string | null; chapter?: string } // every name on one page, and whose page is open over it
  | { at: 'credits' }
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
  if (a === 'credits') return { at: 'credits' }
  if (open.includes(a)) return { at: 'view', view: a as ViewId, path: [b, ...rest].filter(Boolean), person: asked.get('person') || null, ...(asked.get('person') ? chapter : {}) }
  return { at: 'above' }
}
export function href(r: Route): string {
  if (r.at === 'above') return '#/'
  if (r.at === 'credits') return '#/credits'
  const ask = [r.at === 'view' && r.person ? `person=${encodeURIComponent(r.person)}` : '', 'chapter' in r && r.chapter ? `chapter=${encodeURIComponent(r.chapter)}` : r.at === 'person' && r.map ? 'on=map' : ''].filter(Boolean).join('&'), more = ask ? `?${ask}` : ''
  if (r.at === 'view') return `#/${[r.view, ...r.path].map(encodeURIComponent).join('/')}${more}`
  return `#/${r.at}${r.id ? `/${encodeURIComponent(r.id)}` : ''}${more}`
}
/** Whether the last change was a press in the app, and not the browser's Back or Forward. */
export const came = { byPress: false, pressing: false }
/** Goes there as a new step, or in place of the step it's on. */
export const go = (r: Route, replace = false) => {
  const to = href(r); if (location.hash === to) return
  coming = replace ? trail() : next(); came.pressing = true
  if (replace) location.replace(to); else location.hash = to
  if (location.hash === to) stamp()
}

// ---- what's under what
// Every step in the browser's history carries the addresses of the steps before it. So whatever closes can find what was under it, however many
// people were opened in between, and after a reload too. A step that only has something over its page, like an open picture, starts with a ~.
const OVER = '~', MOST = 80
const trail = (): string[] => history.state?.trail ?? now.trail
const mark = () => (history.state?.over || history.state?.deep ? OVER : '') + (location.hash || '#/')
const next = () => [...trail(), mark()].slice(-MOST)
let now: { trail: string[]; mark: string } = { trail: [], mark: '' }, coming: string[] | null = null, closing = 0
const note = () => { now = { trail: trail(), mark: mark() } }
/** Gives the step it's on its trail. One that came by a link, or was typed, came after the step before it. A browser may refuse when it's asked too often, and then the last trail stays. */
function stamp() {
  if (!history.state?.trail) try { history.replaceState({ ...history.state, trail: coming ?? [...now.trail, now.mark].slice(-MOST) }, '') } catch { /* the next one */ }
  coming = null; note()
}
/** A step for something over the page it's on: a picture, or the way down to a record. */
export const pushOver = (state: object) => { history.pushState({ ...state, trail: next() }, ''); note() }
/** Changes what this step says is over its page. */
export const putOver = (state: object) => { history.replaceState({ ...state, trail: trail() }, ''); note() }
/** Starts keeping the trail. Called once, before anything is drawn. */
export function keepTrail() {
  if (!history.state?.trail) history.replaceState({ ...history.state, trail: [] }, '')
  note()
  addEventListener('popstate', () => { clearTimeout(closing); closing = 0; if (history.state?.trail) note() })
  addEventListener('hashchange', stamp)
}

/** Whether a step was on top of this page: the same page with more open on it. */
function onTopOf(step: string, page: Route): boolean {
  const s = parse(step.replace(OVER, ''))
  if (page.at === 'above') return s.at === 'above' || s.at === 'person' || s.at === 'home'
  if (page.at === 'view') return s.at === 'view' && s.view === page.view && page.path.every((x, i) => s.path[i] === x) && (!page.person || s.person === page.person)
  if (page.at === 'credits' || s.at === 'credits') return s.at === page.at
  return s.at === page.at && (!page.id || 'id' in s && s.id === page.id)
}
/** How many steps back this page is, or 0 when it isn't under what's open now. */
export function stepsTo(page: Route, before: string[]): number {
  const to = href(page)
  for (let i = before.length - 1; i >= 0; i--) { if (!before[i].startsWith(OVER) && href(parse(before[i])) === to) return before.length - i; if (!onTopOf(before[i], page)) return 0 }
  return 0
}
/**
 * The one way anything closes. `page` is what's under it. When it's among the steps before this one, it goes back to it, past everybody who was
 * opened on top of it since, so an X never opens anything and Back never finds a closed page again. When it isn't, as with an address
 * that was typed, the page takes the place of what's closed. `then` goes on from there.
 */
export function closeTo(page: Route, then?: () => void) {
  if (closing || location.hash === href(page)) return
  const n = stepsTo(page, trail())
  if (!n) return then ? then() : go(page, true)
  closing = window.setTimeout(() => { closing = 0 }, 1500) // pressed twice, it closes once
  // A step from before the site was updated has no trail, so it looks where it landed.
  addEventListener('hashchange', () => { if (then) then(); else if (href(parse(location.hash)) !== href(page)) go(page, true) }, { once: true })
  history.go(-n)
}

export function useRoute(): Route {
  const [r, set] = useState(() => parse(location.hash)), drawn = useRef(location.hash)
  // Somebody can press a face on the still after this was first drawn and before it listens, so it looks once more as it starts to.
  useEffect(() => { const f = () => { came.byPress = came.pressing; came.pressing = false; set(parse(location.hash)) }; addEventListener('hashchange', f); if (location.hash !== drawn.current) f(); return () => removeEventListener('hashchange', f) }, [])
  return r
}
