import type { View } from './view.ts'
import { VIEWS, type Spot, type ViewId } from './names.ts'

// Each view is a folder here, found by its name, so a new one arrives without anybody editing a list. Its code and styles are a
// file of their own that's fetched the first time somebody opens it.
const files = import.meta.glob<View>('./*/index.tsx', { import: 'default' })
const flags = import.meta.glob<{ default: boolean; parts?: string[] }>('./*/ready.ts', { eager: true })
// Only on this Mac, ?views in the address shows the ones that aren't ready, and &plain=timeline puts a plain page in that one's place.
const asked = new URLSearchParams(['localhost', '127.0.0.1'].includes(location.hostname) ? location.search : ''), all = asked.has('views'), bare = asked.get('plain')

/** The views there are to switch to. With none ready there's no switcher, and their addresses lead to the map. */
export const shown: ViewId[] = VIEWS.map((v) => v.id).filter((id) => files[`./${id}/index.tsx`] && (all || flags[`./${id}/ready.ts`]?.default === true))
export const isOn = (s: Spot) => s.view === 'map' || (shown.includes(s.view) && (!s.part || all || !!flags[`./${s.view}/ready.ts`]?.parts?.includes(s.part)))

const had = new Map<ViewId, Promise<View>>()
export function loadView(id: ViewId): Promise<View> {
  let p = had.get(id)
  if (!p) { p = id === bare ? import('./plain.tsx').then((m) => m.plain(id)) : files[`./${id}/index.tsx`](); had.set(id, p); p.catch(() => had.delete(id)) }
  return p
}
/** Whether the site has been published again since this page was opened, which takes away the files it would ask for. */
export async function isOld(): Promise<boolean> {
  const mine = document.querySelector<HTMLScriptElement>('script[type=module][src]')?.getAttribute('src')
  const now = await fetch(location.pathname, { cache: 'no-store' }).then((r) => (r.ok ? r.text() : ''), () => '')
  return !!mine && !!now && !now.includes(mine)
}
