// Which whole pages the Artifacts view may have. They go in the hosted copy, so a page stays out when anything on it stays on this Mac.
import { wholeIsOpen } from '../../app/src/views/artifacts/private.ts'

/** Cloudflare turns away a bigger file. */
export const MOST_BYTES = 25 * 1024 * 1024
/** Only a find that's plainly marked to go online does. No mark, or a mark somebody's still asking about, keeps it here. */
export const goesOnline = (find) => find?.where === 'hosted too' && !find.hosting

/** The page a picture was cut from is the one its first line is on. */
export const pageOf = (x) => x.pages?.[(x.lines?.[0]?.page ?? 1) - 1]

/** `finds` and `whole` are the items in finds.json and whole-pages.json. Gives the ones in `whole` that may be shown whole. */
export function whichPages(finds, whole) {
  const find = new Map(finds.map((x) => [x.id, x]))
  const stays = (x) => !goesOnline(find.get(x.id)) || !!x.hosting || /on this Mac/i.test(x.rights ?? '')
  // Two finds can be cut from one page. If either stays here, the page does.
  const kept = new Set(whole.filter(stays).flatMap((x) => (x.pages ?? []).map((p) => p.file)))
  return whole.filter((x) => x.status === 'ready' && !x.alreadyWhole && !stays(x) && wholeIsOpen(find.get(x.id).year) && pageOf(x) && !kept.has(pageOf(x).file))
}
/** What was written by hand about each find, without the ones that stay here. */
export const onlyOf = (notes, ids) => Object.fromEntries(Object.entries(notes).filter(([id]) => ids.has(id)))
