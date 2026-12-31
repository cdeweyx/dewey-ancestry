import { useMemo, useRef } from 'preact/hooks'
import { go } from '../app/src/route.ts'
import Tree from '../app/src/views/tree/index.tsx'
import { Round } from '../app/src/ui/bits.tsx'
import { branches, relatives } from './people.ts'

export function Diagram({ path, small }: { path: string[]; small: boolean }) {
  const fan = path[0] === 'fan'
  const root = Object.keys(branches).find(id => path.includes(id)) ?? 'sansa'
  const f = useMemo(() => relatives(root), [root])
  const center = f.get(root)!
  const heading = useRef<HTMLHeadingElement>(null)
  return <div class="view diagram">
    <a href="#/tree/everyone" class="all-kin dw-glass">Everyone</a>
    <div class="view-in v-tree">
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
