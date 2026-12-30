import { faces } from './assets.ts'
import { buildFamily } from '../app/src/data/family.ts'
import { buildIndex } from '../app/src/data/search.ts'
import type { Person, Picture } from '../app/src/data/types.ts'
import { buildKin } from '../app/src/views/tree/kin.ts'
import { countPlaces } from '../app/src/views/places/count.ts'
import { places, type Place } from './places.ts'

type Entry = [name: string, relation: string, living: boolean, parents: string[], homes: Place[], bio: string, aliases?: string[]]
const siblings = ['ned', 'catelyn']
const starks = ['rickard']
const tullys = ['hoster']
const entries: Record<string, Entry> = {
  sansa: ['Sansa Stark', 'Queen in the North', true, siblings, ['winterfell', 'capital', 'vale', 'wall'],
    'Sansa once wanted to leave Winterfell so badly she begged her father to let her marry a prince. Years later she stood before the lords of Westeros and told her own brother where his kingdom would end. The North would govern itself.'],
  robb: ['Robb Stark', 'Older brother', false, siblings, ['winterfell', 'riverrun', 'twins'],
    'The northern lords raised their swords for Robb while his sisters were missing or captive. He promised to marry a daughter of Walder Frey in exchange for passage across a river. Then he fell in love with Talisa.'],
  arya: ['Arya Stark', 'Younger sister', true, siblings, ['winterfell', 'capital', 'twins'],
    'Arya named her sword Needle. Jon gave it to her before they left home in opposite directions. When she put her old life away in Braavos, she hid Needle under a stone where she could find it again.'],
  bran: ['Brandon Stark', 'Younger brother', true, siblings, ['winterfell', 'capital'],
    'Bran climbed the towers of Winterfell as a boy. After his fall, other people carried him farther north than most riders ever go. He came home with memories of things that happened before he was born, including the birth of Jon Snow.', ['Bran', 'Bran the Broken']],
  rickon: ['Rickon Stark', 'Youngest brother', false, siblings, ['winterfell'],
    'Rickon was small enough to need a hand getting down into the crypts. He and Bran both dreamed their father was there. Years later Ramsay Bolton killed Rickon in sight of the home his family had come to reclaim.'],
  ned: ['Eddard Stark', 'Father', false, starks, ['winterfell', 'vale', 'riverrun', 'tower', 'capital'],
    'Ned left his dying sister with a child in his arms. Back home he let his wife and children believe that Jon was his own son. The lie kept a Targaryen boy alive under Robert Baratheon’s rule.', ['Ned Stark']],
  catelyn: ['Catelyn Stark', 'Mother', false, tullys, ['riverrun', 'winterfell', 'capital', 'vale', 'twins'],
    'Catelyn grew up beside two rivers. She expected to marry Brandon Stark, but after his death she married his brother Ned. When war separated her from her daughters, she traded away Robb’s most valuable prisoner for a chance to bring them home.', ['Catelyn Tully', 'Cat']],
  rickard: ['Rickard Stark', 'Paternal grandfather', false, [], ['winterfell', 'capital'],
    'Rickard arranged a match between his eldest son and the eldest daughter of Riverrun. The Mad King summoned him south to answer for that son. Neither father nor son came back.'],
  brandon: ['Brandon Stark', 'Father’s older brother', false, starks, ['winterfell', 'riverrun', 'capital'],
    'Brandon fought a duel with Petyr Baelish over Catelyn’s hand. She asked him to spare the younger boy. Later, when Lyanna disappeared, Brandon rode straight to the king’s court to demand her return.'],
  lyanna: ['Lyanna Stark', 'Father’s sister', false, starks, ['winterfell', 'tower'],
    'Robert Baratheon called her his lost bride. In secret Lyanna had married Rhaegar Targaryen. The statue in the crypts at Winterfell stood over her bones for years before her son learned who she was.'],
  benjen: ['Benjen Stark', 'Father’s younger brother', false, starks, ['winterfell', 'wall'],
    'Benjen came home dressed in black for the king’s visit. Jon followed him to the Wall. Long after the Watch gave up looking for its missing ranger, Benjen found Jon stranded in the cold and gave him his horse.'],
  jon: ['Jon Snow', 'Cousin raised as a brother', true, ['rhaegar', 'lyanna'], ['tower', 'winterfell', 'wall', 'capital'],
    'Jon ate apart from the royal guests at Winterfell because the household knew him as Ned’s bastard. The boy at the other table had a claim to the Iron Throne. He ended the war riding north with the free folk.', ['Aegon Targaryen']],
  rhaegar: ['Rhaegar Targaryen', 'Husband of Aunt Lyanna', false, [], ['capital'],
    'Rhaegar died at the Trident before he could meet his son by Lyanna. A High Septon put the prince’s second marriage in a private diary. Gilly found the entry while learning to read.'],
  hoster: ['Hoster Tully', 'Maternal grandfather', false, [], ['riverrun'],
    'Hoster married his daughters to two men who fought against the Mad King. When he died, his family sent his body downriver in a boat. His son stood on the bank with a bow and a burning arrow.'],
  brynden: ['Brynden Tully', 'Mother’s uncle', false, [], ['riverrun'],
    'Edmure missed his father’s funeral boat three times. Brynden took the bow from his nephew and set the boat alight with one shot. Later he held Riverrun against a siege until Edmure ordered the gates opened.', ['Blackfish']],
  edmure: ['Edmure Tully', 'Mother’s brother', true, tullys, ['riverrun', 'twins', 'capital'],
    'Edmure married Roslin Frey to mend the promise Robb had broken. His hosts took him prisoner at his own wedding. Years later he stood up to offer himself as king, and his niece Sansa asked him to sit down.'],
  lysa: ['Lysa Arryn', 'Mother’s sister', false, tullys, ['riverrun', 'capital', 'vale'],
    'Lysa sent Catelyn a warning written in a secret language the sisters had used as girls. It blamed the Lannisters for her husband’s death. Lysa had put the poison in his wine herself.', ['Lysa Tully']],
  arryn: ['Jon Arryn', 'Husband of Aunt Lysa', false, [], ['vale', 'riverrun', 'capital'],
    'Jon fostered Ned Stark and Robert Baratheon together in the Vale. When the king demanded their heads, he called his banners instead. His death brought his former ward Ned south to take his place as Hand.'],
  robin: ['Robin Arryn', 'Cousin in the Vale', true, ['arryn', 'lysa'], ['vale', 'capital'],
    'Robin inherited the Vale as a little boy. When Sansa built a replica of Winterfell out of snow, he wanted to give it a Moon Door like the one at his own castle. Their quarrel left a broken doll in the snow.'],
  talisa: ['Talisa Stark', 'Robb’s wife', false, [], ['twins'],
    'Talisa learned to tend the wounded after a man saved her little brother from drowning in Volantis. Robb met her treating an enemy soldier. They planned to name their child Eddard if he was a boy.', ['Talisa Maegyr']],
}

const marriages = [['ned', 'catelyn'], ['lyanna', 'rhaegar'], ['robb', 'talisa'], ['lysa', 'arryn']]
const generations = new Map<string, number>([['sansa', 0], ['ned', 1], ['catelyn', 1], ['rickard', 2], ['hoster', 2]] as const)
const people = Object.entries(entries).map(([id, [full, relation, living, parents, homes, text, spelled]]): Person => {
  const [first, last] = full.split(' ')
  const src = faces[id]
  const sizes = [{ src, w: 384 }]
  const portrait: Picture = {
    id: 'face-' + id, title: full, kind: 'Drawing', people: [id], caption: full, why: '', source: 'Original illustration',
    url: null, year: null, about: false, width: 384, height: 384, sizes, face: sizes, zoom: null, reads: '', calm: true,
  }
  return {
    id, name: { full, first, last, short: id === 'bran' ? 'Bran Stark' : id === 'ned' ? 'Ned Stark' : full, known: true },
    relation, spelled, living, birthNameOnly: true, back: generations.get(id) ?? null,
    parents: parents.map((id, i) => ({ id, role: i ? 'mother' : 'father' })),
    children: [], spouses: marriages.filter(pair => pair.includes(id)).flat().filter(other => other !== id),
    places: homes.map(name => ({ name: places[name].name, kind: 'journey', year: null, until: null, about: false, lat: null, lon: null, close: null })),
    born: null, died: null, proof: null, lines: [], story: { text }, pictures: src ? [portrait] : [],
  }
})

export const family = buildFamily({
  format: 1, title: 'A Letter from Winterfell', madeUp: true, hosted: false, made: '',
  people: people.filter(p => p.back !== null), relatives: people.filter(p => p.back === null),
  landings: {}, parts: { flight: null, landing: null },
})
export const kin = buildKin(family)
export const index = buildIndex(family)
export const atlas = countPlaces(family, {
  areas: Object.entries(places).map(([id, { name, region }]) => ({ id, name, country: region, is: [name] })),
  parts: [], voyages: [],
})

// Each diagram starts with a cousin. Only their own direct ancestors go on the fan.
// These labels are relative to the selected cousin. The profiles always use Sansa.
export const branches: Record<string, Record<string, string>> = {
  sansa: {},
  jon: { lyanna: 'Mother', rhaegar: 'Father', rickard: 'Grandfather', ned: 'Uncle', benjen: 'Uncle', brandon: 'Uncle' },
  robin: { lysa: 'Mother', arryn: 'Father', hoster: 'Grandfather', catelyn: 'Aunt', edmure: 'Uncle' },
}
export const branchFor = (id: string) => ['jon', 'rhaegar', 'lyanna'].includes(id) ? 'jon' : ['robin', 'arryn', 'lysa'].includes(id) ? 'robin' : 'sansa'

export function relatives(root: string) {
  if (root === 'sansa') return family
  const roles = branches[root]
  const page = family.shown.filter(p => p.id === root || roles[p.id]).map(p => ({
    ...p, relation: roles[p.id] ?? '', back: p.id === root ? 0 : roles[p.id] === 'Grandfather' ? 2 :
      ['Mother', 'Father'].includes(roles[p.id]) ? 1 : null,
  }))
  return buildFamily({ ...family.site, people: page.filter(p => p.back !== null).sort((a,b) => a.back! - b.back!), relatives: page.filter(p => p.back === null) })
}
