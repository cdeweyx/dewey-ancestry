// The made-up family's Story as a film, for the sample (`npm run build` makes it beside the first sample) and for tests/film.mjs. It has one of every kind of shot.
const near = ([x, y]) => [.25 + (x - .25) * 1.7, .4 + (y - .4) * 1.7], shore = [.27, .43], far = [.78, .37], bend = [.52, .32]
const along = (n = 56) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = (1 - t) ** 2, b = 2 * t * (1 - t), c = t * t; return [0, 1].map((k) => +(a * far[k] + b * bend[k] + c * shore[k]).toFixed(4)) })
const ways = { crossing: along() }, closer = { crossing: along().map(near) }, legs = { 'road-one': [shore, [.17, .47], [.13, .56]], 'road-two': [[.13, .56], [.2, .62], [.24, .7]] }
const map = (file, w, e) => ({ file, map: true, online: 'drawn for the sample', widths: [w], ...e })
const doorstep = [{ to: [.62, .3], names: ['Merrow', 'Hale'] }, { to: [.36, .3], names: ['Voss', 'Lockwood'] }]
export default {
  title: 'How We Got Here',
  pics: {
    hills: { file: 'hills.svg', online: 'drawn for the sample', widths: [900, 1600], alt: 'Drawn hills under an evening sky' },
    far: map('map-far.svg', 1600, { ways: { ...ways, ...legs }, eyes: { near: [.25, .4, 1.7] } }), 'far-small': map('map-far-small.svg', 800, { ways: { ...ways, ...legs }, eyes: { near: [.25, .4, 1.7] } }),
    near: map('map-near.svg', 1600, { ways: closer, eyes: { far: [.5, .5, .6] } }), 'near-small': map('map-near-small.svg', 800, { ways: closer, eyes: { far: [.5, .5, .6] } }),
    list: { find: 'merrow-list', opens: true, widths: [900, 1800], alt: 'A made-up list of passengers' }, porch: { find: 'merrow-porch', widths: [700, 1400], alt: 'A made-up portrait, drawn' },
    doorstep: { find: 'merrow-doorstep', widths: [700, 1400], alt: 'A made-up family on a doorstep, drawn' }, june: { find: 'merrow-june', widths: [600], alt: 'A made-up portrait, drawn' },
  },
  lines: [{ id: 'crossing', way: [[13, 21], [2, 30], [-10, 38]], ends: ['Norway', 'Maine'] }, { id: 'later', way: [[36, 8], [14, 14], [-10, 38]], ends: ['', 'Maine'], off: 'from Crete' },
    { id: 'road-one', way: [[-10, 38], [-13, 33], [-12, 27]], ends: ['Maine', 'Inland, 1870'], over: [.08, .26] }, { id: 'road-two', way: [[-12, 27], [-9, 22], [-8, 16]], ends: ['', 'The lake, 1900'], over: [.4, .56] }],
  shots: [
    { at: 'storm', kind: 'window', tone: 'dark', pic: 'hills', says: [
      { side: '', where: 'Maine, winter 1790', cue: 'day', t: 'A storm came to a small harbor.' }, { cue: 'dusk', t: 'Nine fishermen’s wives waited together that night.' }, { cue: 'inside', t: 'They sat in a net loft with one window.' }, { cue: 'pass', t: 'Something went by outside.' },
      { cue: 'gleam', t: 'There was one long pole in the loft.' }, { cue: 'order', t: '[Keziah Voss](p313) took it down.' }, { cue: 'nobody', big: true, t: 'Nobody spoke.' }, { cue: 'ram', t: 'She ran a rod down it, to look busy.' }, { cue: 'push', long: 1.2, t: 'Then she pushed it out through the window.' }, { cue: 'run', big: true, t: 'It was a goat.' }] },
    { at: 'the-merrows', kind: 'photo', tone: 'dark', pic: 'doorstep', tree: doorstep, homes: { Merrow: ['Norway'], Voss: ['Crete'] }, says: [
      { where: '2008', t: 'This is [Wren](you), at the front door.' }, { cue: 'tree', long: 1.3, t: 'Four families had to meet to make this picture.' }, { lit: ['Merrow'], t: 'First the Merrows, from Norway.' }] },
    { at: 'the-list', kind: 'paper', tone: 'dark', pic: 'list', caption: 'The passenger list, 1852', says: [
      { side: 'The Merrow side', where: 'The Atlantic, 1852', look: [.03, .38, .94, .22], mark: [[.03, .455, .94, .087]], t: 'Anthí Merrow is on the fourth line of the list.' }, { mark: [[.03, .56, .5, .06]], big: true, t: 'She was 6.' }] },
    { at: 'at-sea', kind: 'sea', tone: 'dark', says: [{ cue: 'night', long: 1.4, t: 'The crossing took seven weeks.', unsure: 'Two letters give two lengths.' }, { cue: 'evening', t: 'They sang in the evenings.' }] },
    { at: 'crossing', kind: 'map', tone: 'dark', stills: ['far', 'near'], says: [
      { where: 'The Atlantic', cam: { x: 0, z: 30, d: 50, small: { x: 0, z: 30, d: 80 } }, from: { x: 3, z: 30, d: 40 }, draw: ['crossing'], long: 1.3, t: 'They came by way of the north.' }, { where: 'Maine', cue: 'night', cam: { x: -10, z: 38, d: 16 }, bright: ['crossing'], t: 'They landed in Maine after dark.' }] },
    { at: 'the-line', kind: 'paper', tone: 'dark', pic: 'list', wide: true, press: 'See the List', caption: 'Two lines of the same list', says: [{ where: 'Maine, 1852', look: [.03, .42, .94, .2], near: [.03, .42, .5, .2], mark: [[.03, .455, .94, .087]], t: 'Merrow, Morrow, Murrow: neighbors remembered different spellings. The clerk wrote down everybody’s suggestions, apparently satisfied.' }] },
    { at: 'three-ways', kind: 'type', tone: 'dark', items: ['Merrow', 'Marrow', 'Morrow'], caption: 'From the same list of passengers, in two hands', says: [{ show: 1, t: 'The first was right.' }, { show: 3, t: 'The other two weren’t.' }] },
    { at: 'keziah', kind: 'photo', tone: 'dark', pic: 'porch', caption: 'Keziah Lockwood', says: [{ side: 'The Lockwood side', where: 'Maine, 1912', t: '[Keziah Lockwood](p181) kept the list in a tin.' }] },
    { at: 'june', kind: 'photo', tone: 'light', pic: 'june', cap: 300, whole: true, caption: 'June, about 1980', says: [{ side: '', where: '1980', t: 'June found it.' }] },
    { at: 'her-tin', kind: 'photo', tone: 'dark', pic: 'porch', cap: 300, caption: 'Keziah Lockwood, 1912', says: [{ where: 'Maine, 1912', t: 'It was Keziah’s tin.' }] },
    { at: 'the-road', kind: 'map', tone: 'dark', stills: ['far'], says: [{ where: 'Maine', cam: { x: -8, z: 28, d: 40, small: { x: -8, z: 28, d: 60 } }, draw: ['road-one', 'road-two'], bright: ['crossing', 'road-one', 'road-two'], long: 1.6, t: 'They went inland, and then on to a lake.' }] },
    { at: 'morning', kind: 'map', tone: 'light', stills: ['far'], says: [{ where: 'Maine', cue: 'day', cam: { x: -4, z: 32, d: 40, small: { x: -4, z: 32, d: 60 } }, draw: ['later'], bright: ['crossing'], big: true, t: 'It all came back to Maine.' }] },
    { at: 'one-picture', kind: 'photo', tone: 'dark', pic: 'doorstep', opens: .66, tree: doorstep.map((x) => ({ ...x, to: [x.to[0], x.to[1] / .66] })), homes: { Merrow: ['Norway'], Hale: ['Maine'], Voss: ['Crete'], Lockwood: ['Maine'] }, says: [{ where: '2008', t: 'Here they are again.' }, { big: true, long: 1.9, t: 'Four families. One picture.' }] },
  ],
}
