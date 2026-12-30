import '../../app/src/ui/twice.ts'
import { render } from 'preact'
import { useState } from 'preact/hooks'
import { App } from '../../app/src/app.tsx'
import { keepTrail, openViews } from '../../app/src/route.ts'
import { shown } from '../../app/src/views/load.ts'
import { runOn } from '../../app/src/under.ts'
import { InputError } from './errors.ts'
import { maxBytes, prepare, readTree, type Row, type Tree } from './tree.ts'
import '../../app/src/styles/base.css'
import '../../app/src/styles/site.css'
import '../../app/src/styles/motion.css'
import '../../app/src/styles/page.css'
import '../../app/src/styles/cover.css'
import '../../app/src/styles/design.css'
import '../../app/src/styles/system.css'
import '../../app/src/styles/panel.css'
import '../../app/src/styles/under.css'
import './start.css'

declare const __DEMO__: string | null
const root = document.getElementById('root')!
const restart = () => location.reload()
const demo = __DEMO__

function Choose({ tree }: { tree: Tree }) {
  const [who, identify] = useState(''), [focus, start] = useState('')
  const people = [...tree.rows.values()]
  const label = (p: Row) => p.name + ' (' + p.id + ')' + (p.born ? ', born ' + p.born : '')
  const select = (title: string, value: string, set: (id: string) => void, self: boolean) => {
    const p = tree.rows.get(value)
    const kin = (ids: string[]) => ids.map(id => label(tree.rows.get(id)!)).join(', ')
    return <label>{title}
      <select value={value} onChange={e => set(e.currentTarget.value)} autoComplete="off">
        <option value="">Choose a person</option>
        {self && <option value="!">I’m not in this file</option>}
        {people.map(x => <option key={x.id} value={x.id} disabled={self && !!(x.died || x.diedPlace || x.living === false)}>{label(x)}</option>)}
      </select>
      {p && <small>{[p.parents.length && 'Parents · ' + kin(p.parents), tree.children.get(p.id)!.length && 'Children · ' + kin(tree.children.get(p.id)!),
        ...tree.pairs.filter(pair => pair.includes(p.id)).map(pair => 'Family link · ' + kin(pair.filter(id => id !== p.id)))].filter(Boolean).join(' / ') || 'No links in the file.'}</small>}
    </label>
  }
  const open = () => {
    const family = prepare(tree, who === '!' ? null : who, focus)
    history.replaceState(null, '', '#/tree')
    openViews(shown)
    keepTrail()
    runOn()
    render(<App f={family} />, root)
  }
  return <>
    <p>Check the IDs and relatives. Choosing yourself marks you as living here. The tree shows relationships from the person you start with.</p>
    {!!tree.omissions.size && <p role="status">This preview leaves out {[...tree.omissions].join(' and ')}.</p>}
    {select('You', who, identify, true)}
    {select('Start with', focus, start, false)}
    <button class="primary" disabled={!who || !focus} onClick={open}>Open tree</button>
    {!demo && <button onClick={restart}>Choose another file</button>}
  </>
}

function Start() {
  const [tree, setTree] = useState(() => demo ? readTree(new TextEncoder().encode(demo), 'json') : null)
  const [consent, allow] = useState(false), [busy, wait] = useState(false), [error, say] = useState('')
  async function read(file: File) {
    wait(true)
    say('')
    try {
      if (!/\.(json|ged)$/i.test(file.name) || file.size > maxBytes) throw new InputError('Choose a .json or .ged file up to 2 MiB.')
      setTree(readTree(new Uint8Array(await file.arrayBuffer()), /\.ged$/i.test(file.name) ? 'ged' : 'json'))
    } catch (e) { say(e instanceof InputError ? e.message : 'Couldn’t read the file. Check your local copy.') }
    finally { wait(false) }
  }
  return <main class="setup dw dw-wall"><section>
    <h1 class="dw-person">{demo ? 'The made-up Merrows' : 'Open a local tree'}</h1>
    {tree ? <Choose tree={tree} /> : <>
      <p>Use a private window on your computer. Keep the file outside the project and away from shared folders. Don’t give your agent the file, its path or access to this window.</p>
      <p>This tab reads one JSON or GEDCOM file. Anyone looking at the screen can see everyone in it. Reload to clear the preview and reopen an edited copy. Your file stays on this device. The preview never uploads or saves it.</p>
      <label><input type="checkbox" checked={consent} disabled={busy} onChange={e => allow(e.currentTarget.checked)} /> I have permission to show everyone here, including living people.</label>
      <input type="file" aria-label="Choose a local tree" accept=".ged,.json" disabled={!consent || busy} onChange={e => {
        const input = e.currentTarget, file = input.files?.[0]
        input.value = ''
        if (consent && file) void read(file)
      }} />
      {error && <p role="alert">{error}</p>}
    </>}
  </section></main>
}

history.replaceState(null, '', location.pathname)
addEventListener('pageshow', event => { if (event.persisted) location.reload() })
render(<Start />, root)
