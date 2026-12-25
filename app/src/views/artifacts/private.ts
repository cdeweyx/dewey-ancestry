import type { Family } from '../../data/family.ts'
import type { Picture } from '../../data/types.ts'

// What this view never shows. The tool that makes the whole pages goes by the same rules, and so do the tests.

/** The 1950 census and anything since can name somebody who's living, so only the cut strip is ever shown. A page with no year waits for one. */
export const OPEN_BEFORE = 1950
export const wholeIsOpen = (year: number | null | undefined) => typeof year === 'number' && year < OPEN_BEFORE

/** A record about somebody living holds their private details, so it isn't shown or linked at all. Photos are fine. */
export const keepOff = (f: Pick<Family, 'get'>, x: Pick<Picture, 'kind' | 'people'>) => x.kind === 'Record' && x.people.some((id) => f.get(id)?.living)
