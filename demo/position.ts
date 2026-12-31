import { useLayoutEffect, useRef } from 'preact/hooks'
import { href, type Route } from '../app/src/route.ts'

interface Position {
  hash: string
  control: string
  index: number
  top: number
  panel: number
  diagram: number
  tree: number
  left: number
}

// A short phone stacks the note below the map. Reveal the text while
// keeping as much of the map as fits, even when the list of people is long.
function revealSelection() {
  const note = document.querySelector('.note')
  const story = note?.querySelector('.dw-story')
  if (!note || !story) return
  const reader = document.querySelector('.reader')!
  const room = reader.getBoundingClientRect()
  const top = note.getBoundingClientRect().top - room.top
  const below = story.getBoundingClientRect().bottom - room.bottom + 18
  const pin = document.querySelector('.above .pin[aria-current]')?.getBoundingClientRect()
  const move = Math.min(top, Math.max(0, below))
  // If the selected pin would scroll away, start at the note instead of
  // leaving a strip of unrelated places above it. The full map stays above.
  reader.scrollTop += pin && pin.bottom <= room.top + top && pin.top - move < room.top
    ? top - 8 : move
}

// The same profile can be opened from a list, a drawing, another profile or a
// result. Remember the actual opener, including pointer clicks in Safari.
export function useReadingPosition(route: Route) {
  const positions = useRef(new Map<number, Position>())
  const pending = useRef('')
  const lastPin = useRef<{ hash: string; top: number } | null>(null)
  const previous = useRef<Route>(route)
  useLayoutEffect(() => {
    const capture = (e: Event) => {
      const target = (e.target as Element).closest<HTMLElement>('a, button, select, input')
      if (!target) return
      if (e.type === 'click' && target.matches('.above .pin')) {
        // Back can revisit this map entry repeatedly. Close selection goes
        // to a new entry, so keep the most recent pin for that path too.
        const hash = target.getAttribute('href')!
        lastPin.current = { hash, top: document.querySelector('.reader')!.scrollTop }
        history.replaceState({ ...history.state, returnPin: lastPin.current }, '')
        if (hash === location.hash) {
          document.querySelector('h1')!.focus({ preventScroll: true })
          revealSelection()
        }
      }
      if (target.closest('.eras')) {
        pending.current = target.matches('select') ? '.eras select' : target.matches(':first-child') ? '.eras a:first-child' : '.eras a:last-child'
        return
      }
      pending.current = ''
      const key = target.dataset.key
      const control = target.closest('.lookup') ? '.dw-find' : key ? '[data-key="' + CSS.escape(key) + '"]' :
        target.closest('.timeline') && target.matches('a[href^="#/timeline/"]') ? '.timeline a[href^="#/timeline/"]' :
        target.matches('.row-of') ? '.row-of' : target.matches('a[href^="#/person/"]') ? 'main a[href^="#/person/"]' : ''
      if (!control) return
      const tree = document.querySelector('.v-tree')
      const depth = history.state?.trail?.length ?? 0
      positions.current.set(target.closest('.lookup') ? depth - 1 : depth, {
        hash: location.hash, control, index: Math.max(0, [...document.querySelectorAll(control)].indexOf(target)),
        top: document.querySelector('.reader')!.scrollTop, panel: document.querySelector('.note')?.scrollTop ?? 0,
        diagram: document.querySelector('.diagram')?.scrollTop ?? 0,
        tree: tree?.scrollTop ?? 0, left: tree?.scrollLeft ?? 0,
      })
    }
    document.addEventListener('click', capture, true)
    document.addEventListener('change', capture, true)
    document.addEventListener('keydown', capture, true)
    return () => {
      document.removeEventListener('click', capture, true)
      document.removeEventListener('change', capture, true)
      document.removeEventListener('keydown', capture, true)
    }
  }, [])

  useLayoutEffect(() => {
    const reader = document.querySelector('.reader')!
    const title = document.querySelector('h1')!
    title.tabIndex = -1
    const last = previous.current
    previous.current = route
    const returning = last.at === 'person' || (last.at === 'view' && last.view === 'timeline' && last.path.length)
    const saved = returning && positions.current.get(history.state?.trail?.length ?? 0)
    const next = pending.current && document.querySelector<HTMLElement>(pending.current)
    pending.current = ''
    if (saved && saved.hash === location.hash) {
      const restore = () => {
        reader.scrollTop = saved.top
        document.querySelector('.note')?.scrollTo(0, saved.panel)
        document.querySelector('.diagram')?.scrollTo(0, saved.diagram)
        const opener = document.querySelectorAll<HTMLElement>(saved.control)[saved.index]
        if (opener) opener.focus({ preventScroll: true })
        // Restore the exact pan after focus has revealed the portrait and changed scroll snapping.
        document.querySelector('.v-tree')?.scrollTo(saved.left, saved.tree)
        return !!opener
      }
      if (!restore()) {
        // The shared drawing measures the available space before adding buttons.
        const observer = new MutationObserver(() => { if (restore()) observer.disconnect() })
        observer.observe(reader, { subtree: true, childList: true })
        return () => observer.disconnect()
      }
      return
    }
    if (next) {
      next.focus({ preventScroll: true })
      next.scrollIntoView({ block: 'nearest' })
      if (route.at === 'home') revealSelection()
      return
    }
    const pin = history.state?.returnPin ?? lastPin.current
    if (route.at === 'above' && last.at === 'home' && pin?.hash === href(last)) {
      reader.scrollTop = pin.top
      document.querySelector<HTMLElement>(`.above .pin[href="${CSS.escape(pin.hash)}"]`)?.focus({ preventScroll: true })
      return
    }
    title.focus({ preventScroll: true })
    if (route.at === 'view' && route.view === 'places' && route.path.length) {
      title.scrollIntoView({ block: 'start' })
    } else {
      reader.scrollTop = 0
      if (route.at === 'home') revealSelection()
    }
  }, [href(route)])
}
