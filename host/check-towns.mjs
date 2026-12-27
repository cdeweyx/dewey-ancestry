// The landing's list of towns is a script, so it's run on its own to read it. The builder writes it again without the research's labels, and check-views.mjs looks that it did.
import { runInNewContext } from 'node:vm'
/** The towns in a list, or null when there's no list in it. */
export function townsIn(text) { let list = null; const box = { LANDINGS: (v) => { list = v } }; box.window = box; runInNewContext(text, box, { timeout: 1000 }); return JSON.parse(JSON.stringify(list)) }
/** What's wrong with the labels in a list, or null. Only the words of a town are looked at: `view.label` is where the town's name is drawn, and it stays. A list with no towns, or none with words, isn't a pass, since then nothing was looked at. */
export function labelled(list) {
  let n = 0, words = 0; const go = (x) => { if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) { if (k === 'label') n++; go(v) } }
  for (const x of Object.values(list ?? {})) { if (x?.words && Object.keys(x.words).length) words++; go(x?.words) }
  return !words ? 'has no town with words in it, so nobody can say the labels are gone' : n ? `still has ${n} of the research's labels` : null
}
