import type { Family } from '../data/family.ts'
import type { Picture } from '../data/types.ts'

/** What a step in the browser's history says is open over the page. A picture is only its id there, and none of the family's words. */
export type Step = { is: 'find' } | { is: 'picture'; /** Which opening this was, so Forward gets the very same list */ visit: number; ids: string[]; /** The one that's showing */ i: number; /** The one that was pressed */ from: number }

/** The pictures of a step, found by their ids, for after a reload. Null when the one that was showing isn't here. */
export function picturesOf(f: Pick<Family, 'people' | 'beside'>, step: Extract<Step, { is: 'picture' }>): { list: Picture[]; i: number; from: number } | null {
  const all = new Map<string, Picture>()
  for (const p of [...f.people, ...f.beside]) for (const x of [...p.pictures, ...(p.sections ?? []).flatMap((s) => [...s.named.flatMap((n) => n.scan ?? []), ...(s.census?.pages ?? [])])]) if (!all.has(x.id)) all.set(x.id, x)
  const list = step.ids.flatMap((id) => all.get(id) ?? []), at = (n: number) => list.findIndex((x) => x.id === step.ids[n]), i = at(step.i)
  return i < 0 ? null : { list, i, from: Math.max(0, at(step.from)) }
}

/** The button on the page that shows this picture, but not one on its way off it. */
export const buttonOf = (id: string) => [...document.querySelectorAll<HTMLElement>(`[data-pic="${CSS.escape(id)}"]`)].find((e) => !e.closest('.sheet-was, .leaving, .is-leaving')) ?? null
