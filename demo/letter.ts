import type { Place } from './places.ts'

interface Scene {
  title: string
  caption: string
  place: Place
  people: string[]
  detail: string
}
export const scenes = {
  sansa: {
    title: 'The queen’s letter', place: 'winterfell', people: ['sansa', 'edmure'],
    caption: 'Sansa holds a sealed letter beside a raven on a snowy wall.',
    detail: 'A raven could carry a narrow slip of paper. For the question she wants to ask her uncle, Sansa needs the whole sheet. She sends a rider.',
  },
  winterfell: {
    title: 'The light above the courtyard', place: 'winterfell', people: ['sansa', 'arya', 'ned'],
    caption: 'Snow lies in the courtyard at Winterfell. A light burns high in the keep.',
    detail: 'In this story, the lit window belongs to the old sewing room. Sansa and Arya could watch the boys loose arrows in the yard and still hear the needle knock against a thimble.',
  },
  parents: {
    title: 'The cradle', place: 'winterfell', people: ['ned', 'catelyn', 'sansa'],
    caption: 'Ned and Catelyn beside a wooden cradle.',
    detail: 'Imagine the cradle making its way down the nursery, one child at a time. By the time Rickon sleeps in it, the older children have worn the rail smooth with their chins.',
  },
  seal: {
    title: 'Wax and twine', place: 'riverrun', people: ['sansa', 'edmure'],
    caption: 'A red wax seal holds the folded sheet closed beside river stones.',
    detail: 'The letter asks for a scrap of linen, two spans wide, with a fish above the stitches. Sansa draws the fish at the foot of the page. She gets the tail wrong.',
  },
  riverrun: {
    title: 'Below the water gate', place: 'riverrun', people: ['catelyn', 'hoster', 'edmure', 'lysa'],
    caption: 'Two rivers meet below the walls of Riverrun in the evening light.',
    detail: 'In the story, a ferryman takes the last mile off the courier’s ride. A dry sheet of paper has come all the way from Winterfell. Now the rider has to hold it above his head.',
  },
  sampler: {
    title: 'The practice cloth', place: 'riverrun', people: ['catelyn', 'arya', 'sansa', 'edmure'],
    caption: 'Two blue rows cross the linen below a silver fish. A needle trails rust-colored thread.',
    detail: 'The lower row dips in the middle like a length of slack rope. The upper row keeps level all the way to the last stitch. Whoever taught the lesson left the crooked row alone.',
  },
  siblings: {
    title: 'A visit home', place: 'winterfell', people: ['arya', 'bran', 'sansa'],
    caption: 'Arya, Bran and Sansa together in a winter garden.',
    detail: 'This imagined visit brings Arya home from the west and Bran north from his court. For once the three have a question they’d rather put to their uncle than to the boy who can see the past.',
  },
} satisfies Record<string, Scene>
export type Art = keyof typeof scenes

export const story: { art: Art; title: string; text: string }[] = [
  { art: 'siblings', title: 'A question for Arya', text: 'The first winter Arya comes home from sea, Sansa asks if she remembers the crooked row of stitches. Arya remembers perfectly. Sansa made it.' },
  { art: 'winterfell', title: 'Two rows of blue', text: 'Across the snowy courtyard, a light burns in the old sewing room. The sisters climb the steps and find six sacks of onions and a sleeping dog. Their mother’s practice cloth is gone.' },
  { art: 'sansa', title: 'Dear Uncle Edmure,', text: 'When Mother joined Robb’s army, did she bring a piece of linen with her? A fish at the top, two rows of blue. My sister and I have a small wager on it.' },
  { art: 'riverrun', title: 'An easy find', text: 'At Riverrun, Edmure knows the cloth before he unfolds the drawing. He goes straight to the chest under the window in his sister’s old room.' },
  { art: 'sampler', title: 'The crooked row', text: 'The linen comes back folded around a note. Their mother made both rows, Edmure writes. She was eight when she stitched the first. By nine she could do the second.' },
  { art: 'parents', title: 'One more lesson', text: 'Sansa thinks of all the times her mother turned that cloth over in her hands, waiting for one of the girls to try again. She threads a needle. Arya holds the linen tight.' },
]

interface Event {
  when: string
  title: string
  text: string
  people: string[]
  place: Place
  present: string[] // Portraits to feature at this location in this moment.
  imagined?: boolean
}
export const events: Event[] = [
  { when: 'Before the rebellion', title: 'Two wards in the Vale', place: 'vale', people: ['arryn', 'ned'],
    present: ['arryn', 'ned'],
    text: 'Ned Stark and Robert Baratheon grow up together under Jon Arryn’s roof. When the Mad King orders Jon to kill them, he chooses his wards over his king.' },
  { when: 'Robert’s Rebellion', title: 'A broken betrothal', place: 'capital', people: ['rickard', 'brandon', 'lyanna', 'catelyn'],
    present: ['rickard', 'brandon'],
    text: 'Lyanna disappears. The Mad King kills her brother Brandon and their father Rickard. Winterfell passes to Ned, along with a marriage his brother had promised.' },
  { when: 'During the war', title: 'Two Tully brides', place: 'riverrun', people: ['hoster', 'catelyn', 'ned', 'lysa', 'arryn'],
    present: ['catelyn', 'lysa'],
    text: 'Catelyn marries Ned Stark. Her sister Lysa marries Jon Arryn. The girls who once passed each other messages in code will raise their children on opposite sides of the Neck.' },
  { when: 'The war’s end', title: 'A promise in Dorne', place: 'tower', people: ['lyanna', 'rhaegar', 'ned', 'jon'],
    present: ['lyanna', 'ned'],
    text: 'Lyanna dies after giving birth to Rhaegar’s son. Ned takes the baby north as Jon Snow. His own son Robb is still an infant.' },
  { when: 'Season 1', title: 'The household divides', place: 'winterfell', people: ['sansa', 'arya', 'ned', 'jon', 'benjen', 'bran', 'robb', 'catelyn', 'rickon'],
    present: ['sansa', 'arya'],
    text: 'Ned takes his daughters south to court. Jon rides north with Benjen. Catelyn keeps watch by Bran’s bed while Robb learns to run the castle.' },
  { when: 'Season 1', title: 'The end of a summer', place: 'capital', people: ['ned', 'sansa', 'arya', 'robb'],
    present: ['ned', 'sansa'],
    text: 'Both daughters are in the crowd when Joffrey orders Ned’s execution. Only Sansa goes back to the Red Keep. In the riverlands, Robb’s men name him king.' },
  { when: 'Season 3', title: 'The last arrow', place: 'riverrun', people: ['hoster', 'edmure', 'brynden', 'catelyn', 'robb'],
    present: ['edmure', 'brynden'],
    text: 'The Tullys send Hoster down the river. His brother Brynden takes the final shot at the funeral boat. Edmure inherits Riverrun.' },
  { when: 'Season 3', title: 'The Red Wedding', place: 'twins', people: ['edmure', 'robb', 'talisa', 'catelyn', 'arya'],
    present: ['robb', 'talisa'],
    text: 'Edmure’s wedding feast becomes an ambush. Catelyn, Robb and Talisa die inside. Arya gets as far as the gates.' },
  { when: 'Season 4', title: 'A cousin in the snow', place: 'vale', people: ['sansa', 'lysa', 'robin'],
    present: ['sansa', 'robin'],
    text: 'Sansa escapes the capital and takes shelter with her aunt. In the courtyard she builds the home she can’t get back to. Robin breaks its towers.' },
  { when: 'Season 6', title: 'A brother at the gate', place: 'wall', people: ['jon', 'sansa'],
    present: ['jon', 'sansa'],
    text: 'Sansa reaches Castle Black. She and Jon share a meal and start to plan the journey home.' },
  { when: 'Season 6', title: 'The gates open', place: 'winterfell', people: ['sansa', 'rickon', 'jon'],
    present: ['sansa', 'jon'],
    text: 'Rickon dies just before the armies meet. The knights of the Vale answer Sansa’s call. By nightfall the Starks hold Winterfell again.' },
  { when: 'Season 7', title: 'The name Jon never knew', place: 'winterfell', people: ['bran', 'lyanna', 'rhaegar', 'jon'],
    present: ['bran'],
    text: 'Samwell Tarly brings news of a marriage. Bran looks back at the ceremony and finally understands what Ned kept secret. Jon is his cousin.' },
  { when: 'Season 8', title: 'A kingdom apart', place: 'capital', people: ['bran', 'sansa', 'arya', 'edmure', 'robin'],
    present: ['bran', 'sansa'],
    text: 'The council chooses Bran to rule six kingdoms. Sansa secures independence for the North. She returns to Winterfell for a coronation of her own.' },
  { when: 'Imagined epilogue', imagined: true, title: 'A letter goes south', place: 'winterfell', people: ['sansa', 'arya', 'bran', 'edmure'],
    present: ['sansa', 'arya'],
    text: 'Years later, the sisters disagree about a sewing lesson. Sansa sends a rider to their mother’s childhood home.' },
]
