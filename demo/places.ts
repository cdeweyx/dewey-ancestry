// Approximate positions for a route diagram, never geographic coordinates.
export const places = {
  wall: { name: 'Castle Black', region: 'The Wall', x: 54, y: 9,
    text: 'Men who took the black gave up their claims to land and titles. Here Sansa found the one brother she’d barely known at home. Jon was packing to leave.' },
  winterfell: { name: 'Winterfell', region: 'The North', x: 48, y: 24,
    text: 'Hot springs run through the castle walls. Under the ground, stone kings sit with swords across their knees. Ned gave his sister Lyanna a place among them.' },
  twins: { name: 'The Twins', region: 'Riverlands', x: 44, y: 44,
    text: 'A castle at each end of a bridge let one family set the price of crossing the Green Fork. Robb paid with a promise. Edmure tried to settle the debt.' },
  vale: { name: 'The Eyrie', region: 'The Vale', x: 68, y: 50,
    text: 'The Arryns kept prisoners in cells with one side open to the sky. Sansa came here under an assumed name. Her aunt Lysa knew her on sight.' },
  riverrun: { name: 'Riverrun', region: 'Riverlands', x: 35, y: 55,
    text: 'The Tumblestone meets the Red Fork below the walls. Catelyn knew the sound of the water from her childhood. Her son Robb came back here as a king to bury her father.' },
  capital: { name: 'King’s Landing', region: 'Crownlands', x: 59, y: 68,
    text: 'Two generations of Starks came south to answer to a king and lost their lives here. A third arrived in a wooden chair and left the council as king himself.' },
  tower: { name: 'Tower of Joy', region: 'Dorne', x: 42, y: 86,
    text: 'Ned rode into the mountains looking for his sister. He found Lyanna in a room at the top of a tower. The infant he carried away grew up a continent from his birthplace.' },
}
export type Place = keyof typeof places
