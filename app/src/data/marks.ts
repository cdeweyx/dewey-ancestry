/** Real quotation marks and apostrophes. A mark opens at the start of a word and closes everywhere else. */
export const curly = (s: string) => s.replace(/(^|[\s([{“‘\u2013/])"(?=\S)/g, '$1“').replace(/"/g, '”').replace(/(^|[\s([{“])'(?=\p{L})(?!(?:tis|twas|em|til|round)\b)/giu, '$1‘').replace(/'/g, '’')
/** The same, and a month keeps its day on its line. */
export const tidy = (s: string) => curly(s).replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December) (?=\d{1,2}(?!\d))/g, '$1\u00a0')
