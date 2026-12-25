import { nameFor } from '../../data/family.ts'
import type { ViewProps } from '../view.ts'

/** Holds the place until the real one is here. */
export default function Artifacts({ f, heading, openPerson }: ViewProps) {
  return (
    <div style="padding: var(--dw-page-top) 32px 32px">
      <h1 ref={heading} tabIndex={-1}>Artifacts</h1>
      <ul>{f.people.slice(0, 40).map((p) => <li key={p.id}><button onClick={() => openPerson(p.id)}>{nameFor(f, p)}</button></li>)}</ul>
    </div>
  )
}
