import { useMemo, useRef } from 'preact/hooks'
import { go } from '../app/src/route.ts'
import Tree from '../app/src/views/tree/index.tsx'
import { branches, family, relatives } from './people.ts'

export function Diagram({ path, small }: { path: string[]; small: boolean }) {
  const fan = path[0] === 'fan'
  const root = Object.keys(branches).find(id => path.includes(id)) ?? 'sansa'
  const f = useMemo(() => relatives(root), [root])
  const heading = useRef<HTMLHeadingElement>(null)
  const select = (id: string) => go({ at: 'view', view: 'tree', path: [...(fan ? ['fan'] : []), id], person: null })
  return <div class="view diagram">
    <a href="#/tree/everyone" class="all-kin dw-glass">Everyone</a>
    <label class="branch dw-glass">
      <select aria-label="Family branch" value={root} onChange={e => select(e.currentTarget.value)}>
        {Object.keys(branches).map(id => <option key={id} value={id}>{family.get(id)!.name.short}</option>)}
      </select>
    </label>
    <div class="view-in v-tree">
      <Tree key={root + fan} f={f} path={path.filter(id => id !== root)} small={small} still heading={heading}
        start={0} inset={{ right: 0, bottom: 0 }} lit={null} person={null} last={null} base={null}
        setPath={next => go({ at: 'view', view: 'tree', path: [...next, root], person: null })}
        openPerson={id => go({ at: 'person', id })}
        openPicture={() => {}} showOnMap={() => {}} setSheet={() => {}} offer={() => {}}
        map={{ hold() {}, now: () => null }} />
    </div>
  </div>
}
