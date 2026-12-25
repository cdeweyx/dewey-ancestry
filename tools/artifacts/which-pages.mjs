// Which whole pages the Artifacts view may have. They go in the hosted copy, so a page stays out when anything on it stays on this Mac.
import { wholeIsOpen } from '../../app/src/views/artifacts/private.ts'

/** Cloudflare turns away a bigger file. */
export const MOST_BYTES = 25 * 1024 * 1024
/** Only a find that's plainly marked to go online does. No mark, or a mark somebody's still asking about, keeps it here. */
export const goesOnline = (find) => find?.where === 'hosted too' && !find.hosting

/** A find only one story uses isn't in Artifacts, so nothing about it is made for Artifacts. */
export const hangs = (find) => find.wall !== false

/** A page may go up as a copy with something on it covered, when somebody said yes to that copy. It's the only file of it that's ever used. */
export const coveredOf = (x) => (x.online?.go === true && x.online.file ? x.online.file : null)
/** Whether a whole page may go online. Only these two ways are a yes: it's ready and its find goes online too, or its covered copy was cleared. Any other mark is a no, and so is a new one or none. */
export const mayGo = (find, x) => (x.status === 'ready' && x.online?.go !== false && goesOnline(find)) || !!coveredOf(x)
/** The page a picture was cut from is the one its first line is on. */
export const pageOf = (x) => { const p = x.pages?.[(x.lines?.[0]?.page ?? 1) - 1], file = coveredOf(x); return p && file ? { ...p, file } : p }

/** `finds` and `whole` are the items in finds.json and whole-pages.json. Gives the ones in `whole` that get a Whole Page: they may go, and nothing else about them says to stay. */
export function whichPages(finds, whole) {
  const find = new Map(finds.map((x) => [x.id, x]))
  const stays = (x) => !goesOnline(find.get(x.id)) || !!x.hosting || x.online?.go === false || /on this Mac/i.test(x.rights ?? '')
  // Two finds can be cut from one page. If either stays here, the page does.
  const kept = new Set(whole.filter(stays).flatMap((x) => (x.pages ?? []).map((p) => p.file)))
  return whole.filter((x) => mayGo(find.get(x.id), x) && hangs(find.get(x.id)) && !x.alreadyWhole && !stays(x) && wholeIsOpen(find.get(x.id).year) && pageOf(x) && !(x.pages ?? []).some((p) => kept.has(p.file)))
}
/** What was written by hand about each find, without the ones that stay here. */
export const onlyOf = (notes, ids) => Object.fromEntries(Object.entries(notes).filter(([id]) => ids.has(id)))
/** The finds with a rule in picture-rules.json, whatever it says. A list that can't be read stops the build, since guessing could mark a face. */
export const ruled = (file) => { if (!Array.isArray(file?.rules) || !file.rules.every((x) => x.id)) throw new Error('picture-rules.json has no list of rules'); return file.rules.map((x) => x.id) }
/** The ones whose rule is that only somebody's own cut-out may be shown. That cut-out is a portrait, so it can be their round face. No other picture with a rule can. */
export const cutOuts = (file) => { ruled(file); return file.rules.filter((x) => /\bonly the cut-out of \S+ may be shown\b/i.test(x.rule ?? '')).map((x) => x.id) }
