import type { Chapter, Person, Site } from './types.ts'

/** What a page says and shows, for everybody, and the showing. The names, dates, places and links came first. */
export interface Rest { show: Site['show']; chapters?: Chapter[]; people: Record<string, Partial<Person>> }

/** Puts it into the people who are already there, so everything that holds one of them has it too. */
export function addRest(site: Site, rest: Rest) {
  for (const p of [...site.people, ...(site.relatives ?? [])]) if (Object.hasOwn(rest.people, p.id)) Object.assign(p, rest.people[p.id])
  site.show = rest.show
  if (rest.chapters) site.chapters = rest.chapters
}

let asked: Promise<void> | null = null, there = false
/** Whether it's all here. A site that came in one piece has it from the start. */
export const isFull = (site: Site) => there || !site.rest
/** Asks for the rest, once. It tries again by itself, and only gives up after the third time. */
export function getRest(site: Site): Promise<void> {
  if (isFull(site)) return Promise.resolve()
  return (asked ??= (async () => {
    for (let n = 0; ; n++) try {
      const r = await fetch(site.rest!); if (!r.ok) throw new Error(String(r.status))
      const rest = (await r.json()) as Rest
      if (typeof rest?.people !== 'object' || !Array.isArray(rest.show)) throw new Error('format')
      addRest(site, rest); there = true; return
    } catch (e) { if (n > 1) { asked = null; throw e } await new Promise((ok) => setTimeout(ok, [500, 2500][n])) }
  })())
}
