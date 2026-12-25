import type { Family } from './family.ts'
import type { Chapter, Label, Person, Picture } from './types.ts'

/** The chapters somebody is in, in the order they happened. */
export const chaptersOf = (f: Pick<Family, 'site'>, p: Person): Chapter[] => (f.site.chapters ?? []).filter((c) => c.about.includes(p.id))
export const chapterAt = (f: Pick<Family, 'site'>, slug: string | null | undefined): Chapter | null => (slug && f.site.chapters?.find((c) => c.slug === slug)) || null

/** A chapter's pictures, with its own words under them. */
export function picturesIn(f: Pick<Family, 'site'>, c: Chapter): { pic: Picture; after: number }[] {
  const all = [...f.site.people, ...f.site.relatives].flatMap((p) => p.pictures)
  return c.pictures.flatMap((x) => { const pic = all.find((y) => y.id === x.id); return pic ? [{ pic: x.caption ? { ...pic, caption: x.caption } : pic, after: x.after }] : [] })
}
/** What to say after a paragraph that isn't all on record. It's the kind of doubt that counts for most of it, and pressing it shows each claim with its own. */
export function doubtIn(how: { label: Label }[]): Label | null {
  const n = new Map<Label, number>()
  for (const { label } of how) if (label !== 'On record') n.set(label, (n.get(label) ?? 0) + 1)
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}

/** What hangs on their page. A picture meant for one story (`wall: false`) stays in that story. */
export const picturesOf = (p: Person) => p.pictures.filter((x) => x.wall !== false)
