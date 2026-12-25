import { nameFor } from '../data/family.ts'
import { labelOf, type ViewId } from './names.ts'
import type { ViewProps } from './view.ts'

/** A page of names and nothing else, so the frame's own tests don't change when a view does. */
export const plain = (id: ViewId) => function Plain({ f, heading, openPerson }: ViewProps) {
  return (
    <div style="padding: var(--dw-page-top) 32px 32px">
      <h1 ref={heading} tabIndex={-1}>{labelOf(id)}</h1>
      <ul>{f.people.slice(0, 40).map((p) => <li key={p.id}><button onClick={() => openPerson(p.id)}>{nameFor(f, p)}</button></li>)}</ul>
    </div>
  )
}
