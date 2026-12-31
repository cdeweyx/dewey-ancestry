import { useMemo, useRef } from 'preact/hooks'
import { go } from '../app/src/route.ts'
import Tree from '../app/src/views/tree/index.tsx'
import { Round } from '../app/src/ui/bits.tsx'
import { branches, relatives } from './people.ts'

// A browser can leave a partly visible button clipped on Tab or an arrow key.
// Move only the scrolling drawing, leaving taps and the fan alone.
function revealPortrait(tree: HTMLElement, target: EventTarget | null) {
  if (!(target instanceof HTMLElement) || !target.matches('.is-tall .tree-p:focus-visible')) return
  const box = tree.getBoundingClientRect(), portrait = target.getBoundingClientRect()
  const ring = 6 // outline and its white halo
  if (tree.scrollWidth > tree.clientWidth && (portrait.left < box.left + ring || portrait.right > box.right - ring))
    tree.scrollLeft += portrait.left + portrait.width / 2 - box.left - box.width / 2
  if (tree.scrollHeight <= tree.clientHeight) return
  const top = Math.max(box.top, document.querySelector('nav.pair')!.getBoundingClientRect().bottom)
  const back = tree.querySelector<HTMLElement>('.tree-back')!.offsetHeight
  // Leave room for the controls' shadow while keeping the row below in view.
  // The short phone layout scales the drawing, including its scroll offsets.
  if (portrait.top < top + ring)
    tree.scrollTop += (portrait.top - top - ring - 12) * tree.clientHeight / box.height
  else if (portrait.bottom > box.bottom - ring - back)
    tree.scrollTop += portrait.top + portrait.height / 2 - box.top - box.height / 2
}

export function Diagram({ path, small }: { path: string[]; small: boolean }) {
  const fan = path[0] === 'fan'
  const root = Object.keys(branches).find(id => path.includes(id)) ?? 'sansa'
  const f = useMemo(() => relatives(root), [root])
  const center = f.get(root)!
  const heading = useRef<HTMLHeadingElement>(null)
  return <div class="view diagram">
    <a href="#/tree/everyone" class="all-kin dw-glass">Everyone</a>
    <div class="view-in v-tree" onFocusIn={e => revealPortrait(e.currentTarget, e.target)}>
      <Tree key={root + fan} f={f} path={path.filter(id => id !== root)} small={small} still heading={heading}
        start={0} inset={{ right: 0, bottom: 0 }} lit={null} person={null} last={null} base={null}
        setPath={next => go({ at: 'view', view: 'tree', path: [...next, root], person: null })}
        openPerson={id => go({ at: 'person', id })}
        openPicture={() => {}} showOnMap={() => {}} setSheet={() => {}} offer={() => {}}
        map={{ hold() {}, now: () => null }} />
    </div>
    {small && fan && <div class="fan-parents" role="group" aria-labelledby="parents-title">
      <small id="parents-title">{center.name.short.split(' ')[0]}’s parents</small>
      {center.parents.map(({ id }) => {
        const parent = f.get(id)!
        return <a key={id} href={'#/person/' + id}>
          <Round p={parent} at="page" /><span>{parent.name.short}</span>
        </a>
      })}
    </div>}
  </div>
}
