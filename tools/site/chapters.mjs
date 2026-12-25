// The finished chapters of the family's story, one file each, for the page of everybody they're about.
// A chapter names its pictures by their id in the finds list. A picture that isn't in this copy of the site is left out, so a hosted
// copy never gets one that was held back. Where a claim was read is a place on this Mac or a link, and only a link goes in.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

const str = (v) => (typeof v === 'string' ? v.trim() : '')
/** Every finished chapter in a folder. Other files in it, like moments for the Timeline, aren't chapters. */
export const readChapters = (dir) => (existsSync(dir) ? readdirSync(dir).filter((n) => n.endsWith('.json')).sort().map((n) => JSON.parse(readFileSync(path.join(dir, n), 'utf8'))).filter((c) => c && Array.isArray(c.paragraphs) && str(c.slug) && str(c.title)) : [])

const linkOf = (where) => { const m = [where].flat().map((w) => /https?:\/\/[^\s"<>]+/.exec(str(w))?.[0]).find(Boolean); return m ? { url: m } : {} }
const LITTLE = new Set('a an and as at but by for from in of on or the to with'.split(' '))
/** Somebody's own words, which stay as they said them. */
const QUOTED = ['I was born and raised here']
/** Whether a title is in title case, as every title on the site is. The story's file has to have it that way: nothing here changes its words. */
export const isTitled = (s) => QUOTED.includes(s.replace(/["“”.]/g, '')) || s.split(/\s+/).every((w, i, all) => { const x = /\p{L}/u.exec(w)?.[0]; return !x || x !== x.toLowerCase() || (i > 0 && i < all.length - 1 && LITTLE.has(w.toLowerCase())) })
/** Whose page it's on: whoever the file names, or everybody at least two of its claims are about. One mention isn't being in the story. */
function aboutWhom(c) {
  if (Array.isArray(c.about)) return c.about
  const n = new Map()
  for (const q of c.paragraphs) for (const x of q.claims ?? []) for (const id of new Set(x.people ?? [])) n.set(id, (n.get(id) ?? 0) + 1)
  return [...n].filter(([id, k]) => k > 1 && id !== 'you').map(([id]) => id)
}

/** `ids` is everybody in the family, `pictures` the ids of the pictures in this copy, and `label` checks a truth label. */
export function packChapters(list, { ids, pictures, label, warn = console.warn }) {
  const slugs = new Set()
  return list.map((c) => {
    const slug = str(c.slug)
    if (!/^[a-z0-9-]+$/.test(slug) || slugs.has(slug)) throw new Error(`A chapter's short name is missing, repeated or not plain letters (${slug})`)
    slugs.add(slug)
    const words = (t) => {
      const s = str(t)
      if (/[\u2014\u2015]/.test(s)) throw new Error(`The chapter ${slug} has an em dash`)
      if (/politis/i.test(s)) throw new Error(`The chapter ${slug} has a name we don't use`)
      if (/\b\d{3}-\d{2}-\d{4}\b/.test(s)) throw new Error(`The chapter ${slug} has something like a Social Security number`)
      if (/(^|[\s(])(\/Users\/|~\/)/.test(s)) throw new Error(`The chapter ${slug} has the name of a folder on this Mac in its words`)
      return s
    }
    if (!isTitled(words(c.title))) throw new Error(`The chapter ${slug} has a title that isn't in title case (${str(c.title)}). If it's somebody's own words, add it to QUOTED in tools/site/chapters.mjs`)
    const about = aboutWhom(c), here = about.filter((id) => ids.has(id))
    if (here.length < about.length) warn(`The chapter ${slug} is about somebody who isn't in the family file (${about.filter((id) => !ids.has(id)).join(', ')})`)
    const shown = (c.pictures ?? []).filter((x) => pictures.has(x.find) || void warn(`Left a picture out of the chapter ${slug}: ${x.find ?? 'one with no id'} isn't in this copy`))
    return {
      slug, title: words(c.title), years: words(c.years), teaser: words(c.teaser), about: here,
      paragraphs: c.paragraphs.filter((q) => str(q.text)).map((q) => ({ text: words(q.text), how: (q.claims ?? []).map((x) => ({ says: words(x.says), label: label(x.label), source: words(x.source), ...linkOf(x.where) })) })),
      pictures: shown.map((x) => ({ id: x.find, caption: words(x.caption), after: Math.max(0, Math.min(c.paragraphs.length, x.after_paragraph ?? c.paragraphs.length)) })),
      open: (c.we_dont_know ?? []).map(words).filter(Boolean),
    }
  }).sort((a, b) => (parseInt(a.years, 10) || 9999) - (parseInt(b.years, 10) || 9999))
}
