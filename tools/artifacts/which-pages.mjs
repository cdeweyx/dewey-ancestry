// Which whole pages the Artifacts view may have. They go in the hosted copy, so a page stays out when anything on it stays on this Mac.
import { wholeIsOpen } from '../../app/src/views/artifacts/private.ts'

/** Cloudflare turns away a bigger file. */
export const MOST_BYTES = 25 * 1024 * 1024
/** Only a find that's plainly marked to go online does. No mark, or a mark somebody's still asking about, keeps it here. */
export const goesOnline = (find) => find?.where === 'hosted too' && !find.hosting

/** A page we held back may go up as a copy with something on it covered. That copy is the only file of it that's ever used. */
export const coveredOf = (x) => (x.status === 'cover first' && x.online?.go === true && x.online.file ? x.online.file : null)
/** The page a picture was cut from is the one its first line is on. */
export const pageOf = (x) => { const p = x.pages?.[(x.lines?.[0]?.page ?? 1) - 1], file = coveredOf(x); return p && file ? { ...p, file } : p }

/** `finds` and `whole` are the items in finds.json and whole-pages.json. Gives the ones in `whole` that may be shown whole. */
export function whichPages(finds, whole) {
  const find = new Map(finds.map((x) => [x.id, x]))
  const stays = (x) => !goesOnline(find.get(x.id)) || !!x.hosting || x.online?.go === false || /on this Mac/i.test(x.rights ?? '')
  // Two finds can be cut from one page. If either stays here, the page does.
  const kept = new Set(whole.filter(stays).flatMap((x) => (x.pages ?? []).map((p) => p.file)))
  return whole.filter((x) => (x.status === 'ready' || coveredOf(x)) && !x.alreadyWhole && !stays(x) && wholeIsOpen(find.get(x.id).year) && pageOf(x) && !(x.pages ?? []).some((p) => kept.has(p.file)))
}
/** What was written by hand about each find, without the ones that stay here. */
export const onlyOf = (notes, ids) => Object.fromEntries(Object.entries(notes).filter(([id]) => ids.has(id)))
