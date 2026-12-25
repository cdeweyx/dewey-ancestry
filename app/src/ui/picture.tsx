import { useEffect, useRef, useState } from 'preact/hooks'
import type { Family } from '../data/family.ts'
import type { Picture } from '../data/types.ts'
import { onceMore, renew } from '../news.ts'

// One way to open a picture, everywhere: the one Artifacts has. Its code is a file of its own that no page waits for.
const fetchIt = async (base: string | null) => { const m = await import('../views/artifacts/over.tsx'); return { Over: m.default, made: base ? await m.fetchMade(base) : m.NONE } }
type Got = Awaited<ReturnType<typeof fetchIt>>
let asked: Promise<Got> | null = null, here: Got | null = null
const baseOf = (f: Family) => (f.site.views?.artifacts ? new URL(f.site.views.artifacts, document.baseURI).href : null)
/** Fetches what opens a picture, once. */
export const askForPictures = (f: Family) => (asked ??= fetchIt(baseOf(f)).then((x) => (here = x), (e) => { asked = null; throw e }))

/** A picture over the page it was pressed on. It's there at once when its code is, and says so when that takes long. */
export function OpenPicture({ f, onClose, onGone, leaving, ...rest }: { f: Family; list: Picture[]; start: number; from: number; button: HTMLElement | null; onTurn(i: number): void; small: boolean; still: boolean; leaving: boolean; onClose(): void; /** It's back in its place */ onGone(): void; openPerson(id: string): void; high: boolean }) {
  const [got, setGot] = useState(here), [slow, setSlow] = useState(false), [bad, setBad] = useState(false), [tryNo, setTry] = useState(0), again = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (got) return
    let gone = false; const t = setTimeout(() => setSlow(true), 400)
    ;(tryNo ? onceMore(() => askForPictures(f)) : askForPictures(f)).then((x) => { if (!gone) setGot(x) }, async (e) => { console.warn('The picture did not open:', e); if (await renew()) return; if (!gone) setBad(true) })
    return () => { gone = true; clearTimeout(t) }
  }, [tryNo])
  useEffect(() => { if (leaving && !got) onGone() }, [leaving])
  useEffect(() => { if (bad) again.current?.focus() }, [bad])
  useEffect(() => { if (got || leaving) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); onClose() } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [got, leaving])
  if (got) return <got.Over f={f} base={baseOf(f)} made={got.made} leaving={leaving} onClose={onClose} onGone={onGone} {...rest} />
  if (leaving) return null
  if (!slow && !bad) return <div class="sr" role="dialog" aria-label="Picture" /> // so Escape is for this and not for the page under it
  return <div class="picture-wait dw" data-cover role="dialog" aria-label="Picture"><div class="dw-over" onClick={onClose} /><div class="view-say" role={bad ? 'alert' : 'status'}><p>{bad ? 'The picture didn’t open.' : 'Opening…'}</p>{bad && <div class="acts"><button ref={again} class="btn main" onClick={() => { setBad(false); setSlow(true); setTry(tryNo + 1) }}>Try Again</button><button class="btn" data-close onClick={onClose}>Close</button></div>}</div></div>
}
