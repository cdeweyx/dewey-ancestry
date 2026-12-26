// The words of the Credits page: site-content/credits.md in the data folder. One paragraph is one credit, with what it's for in bold and its links in the text.
import { existsSync, readFileSync } from 'node:fs'

/** Each credit: what it's for, and its words, where a link is a piece of its own. A file with anything else in it stops the build, so a mark never shows as plain text. */
export function parseCredits(text) {
  return text.split(/\n\s*\n/).map((x) => x.trim().replace(/\s*\n\s*/g, ' ')).filter((x) => x && !/^#+ /.test(x)).map((x) => {
    const m = /^\*\*([^*]+?)\*\*\s*(.+)$/.exec(x); if (!m) throw new Error(`A credit has to start with what it's for, in bold: ${x.slice(0, 60)}`)
    const says = m[2].split(/(\[[^\]]+\]\(https:\/\/[^)\s]+\))/).filter(Boolean).map((t) => { const l = /^\[([^\]]+)\]\((https:.+)\)$/.exec(t); return l ? { name: l[1], url: l[2] } : t })
    if ([m[1], ...says.map((t) => t.name ?? t)].some((t) => /[*[\]|<>]|\u2014|:\/\//.test(t))) throw new Error(`A credit has a mark the page doesn't know: ${x.slice(0, 60)}`)
    return { what: m[1].replace(/:$/, ''), says }
  })
}
export const readCredits = (file) => (existsSync(file) ? parseCredits(readFileSync(file, 'utf8')) : [])
