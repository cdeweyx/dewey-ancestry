import type { ComponentChildren } from 'preact'
import { useRef } from 'preact/hooks'
import { chapterAt } from '../data/chapters.ts'
import type { Family } from '../data/family.ts'
import type { Person, Picture } from '../data/types.ts'
import { nameFor } from '../data/words.ts'
import type { Inset } from '../flight/types.ts'
import { useFocusHere } from './bits.tsx'
import { ChapterBody, ChapterHead } from './chapter.tsx'
import { PersonBody, PersonHead } from './person.tsx'
import { Sheet } from './sheet.tsx'

/** Somebody's page, or a chapter they're in, on the one panel every view shares. Closing a chapter goes back to them. */
export function Page({ f, p, chapter, small, leaving = false, swap, wait, closeText, onClose, onChapter, onInset, onOpen, onPicture, onLand, onSee }: {
  f: Family; p: Person; /** What the address of the view under it ends in: a picture's id when one is open there, so the page can leave that one out */ from?: string; /** The chapter in the address, if it's one we have */ chapter?: string; small: boolean; leaving?: boolean; swap?: boolean; /** Stands in for the words until they arrive */ wait?: ComponentChildren; closeText: string
  onClose(): void; /** Opens a chapter, or closes the one that's open */ onChapter(slug: string | null): void
  onInset(i: Partial<Inset>): void; onOpen(id: string): void; onPicture(l: Picture[], i: number): void; onLand?: (() => void) | null; onSee?: (() => void) | null
}) {
  // On its way out it keeps what was on it.
  const kept = useRef(chapter); if (!leaving) kept.current = chapter
  const c = chapterAt(f, kept.current), id = c ? `${p.id} ${c.slug}` : p.id
  const heading = useFocusHere<HTMLHeadingElement>(id, !leaving, 'person')
  return (
    <Sheet id={id} leaving={leaving} small={small} swap={swap} label={c ? c.title : nameFor(f, p)} closeText={c ? `Back to ${nameFor(f, p)}` : closeText} onClose={c ? () => onChapter(null) : onClose} onInset={onInset}
      head={c ? <ChapterHead c={c} from={nameFor(f, p)} heading={heading} onBack={() => onChapter(null)} /> : <PersonHead f={f} p={p} heading={heading} onPicture={onPicture} />}>
      {wait ?? (c ? <ChapterBody f={f} c={c} p={p} onOpen={onOpen} onPicture={onPicture} /> : <PersonBody f={f} p={p} onOpen={onOpen} onPicture={onPicture} onLand={onLand} onSee={onSee} onChapter={onChapter} />)}
    </Sheet>
  )
}
