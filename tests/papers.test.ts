import assert from 'node:assert/strict'
import test from 'node:test'
import { papersIn } from '../app/src/data/papers.ts'
import type { Picture } from '../app/src/data/types.ts'
import { beside } from '../app/src/data/words.ts'

// Everybody and every place here is made up.
const pic = (id: string, year: number | null, source: string, more: Partial<Picture> = {}) => ({ id, year, source, title: id, kind: 'Record', ...more }) as Picture
const links = (pictures: Picture[], source: string) => { const all = papersIn({ pictures }, source); assert.equal(all.map((x) => x.text).join(''), source, 'the words are all still there'); return all.filter((x) => x.paper).map((x) => `${x.text} > ${x.paper!.id}`) }
const KENT = pic('kent', 1900, 'National Archives, 1900 census, Merrow Township, Kent County, Ohio, district 4, sheet 2B, lines 51 to 58')
const OSLO = pic('norway', 1865, 'National Archives of Norway, 1865 census, Merrowdal, district 8')

test('a record with a picture on the page is one to press, and only its own words are', () => {
  assert.deepEqual(links([KENT], '1900 census, Kent County, Ohio'), ['1900 census > kent'])
  assert.deepEqual(links([KENT], 'The family tree, and age 14 in the 1900 US census'), ['1900 US census > kent'])
  assert.deepEqual(links([KENT, OSLO], '1900 census, Kent County, Ohio, and the 1865 census of Norway'), ['1900 census > kent', '1865 census of Norway > norway'])
  assert.deepEqual(links([], '1900 census'), [])
})
test('the kind, the year and the place all have to agree', () => {
  for (const s of ['1910 census, Kent County, Ohio', '1900 census, Clay County, Ohio', '1900 census, Kent County, Iowa', '1900 census of enslaved people, Kent County, Ohio', '1900 census index, Kent County, Ohio', '1900 Ohio state census', '1900 census of Norway', 'Told in 1900', 'Marriage record, 1900']) assert.deepEqual(links([KENT], s), [], s)
  assert.deepEqual(links([OSLO], '1865 census'), [], 'an American census isn’t the Norwegian one')
})
test('a page, a house or a sheet the words name is one the picture has', () => {
  assert.deepEqual(links([KENT], '1900 census, Kent County, Ohio, sheet 2B, line 51'), ['1900 census > kent'])
  assert.deepEqual(links([KENT], '1900 census, Kent County, Ohio, sheet 9A, line 51'), [])
  assert.deepEqual(links([KENT], '1900 census, Kent County, Ohio, house 169'), [])
})
test('each year in a list is its own record', () => {
  const later = pic('later', 1910, 'National Archives, 1910 census, Kent County, Ohio, sheet 1')
  assert.deepEqual(links([KENT, later], 'Ages in the 1880, 1900 and 1910 censuses'), ['1900 > kent', '1910 > later'])
  const book = [pic('born', 1885, 'Merrowdal parish church book, births 1885, no. 3'), pic('wed', 1899, 'Merrowdal parish church book, marriages 1899, no. 1')]
  assert.deepEqual(links(book, 'Church book, Merrowdal, Norway, 1885 and 1899'), ['1885 > born', '1899 > wed'])
  assert.deepEqual(links(book, 'Church book, Merrowdal, Norway, 1899'), ['Church book, Merrowdal, Norway, 1899 > wed'])
  assert.deepEqual(links(book, 'Church book, Otherdal, Norway, 1899'), [])
})
test('when two different pages fit, nobody can say which one is meant, so neither opens', () => {
  const other = pic('other', 1900, 'National Archives, 1900 census, Merrow Township, Kent County, Ohio, district 4, sheet 9A')
  assert.deepEqual(links([KENT, other], '1900 census, Kent County, Ohio'), [])
  assert.deepEqual(links([KENT, pic('close', 1900, 'National Archives, 1900 census, Merrow Township, Kent County, Ohio, district 4, sheet 2B, line 52')], '1900 census'), ['1900 census > kent'], 'a close look at the same page is the same paper')
})
test('a picture kept for one story, or that isn’t a record, never opens from here', () => {
  assert.deepEqual(links([{ ...KENT, wall: false } as Picture], '1900 census'), [])
  assert.deepEqual(links([{ ...KENT, kind: 'Photo' } as Picture], '1900 census'), [])
  assert.deepEqual(links([{ ...KENT, wall: false } as Picture, OSLO], '1900 census'), [])
})
test('"Probably" is said once, by one rule for every view', () => {
  assert.equal(beside('Probably', 'Probably born in Ohio.'), null)
  assert.equal(beside('Probably', 'The Walter here is probably him.'), null)
  assert.equal(beside('Probably', 'Born in Ohio.'), 'Probably')
  assert.equal(beside('Probably', 'An improbably long name.'), 'Probably')
  assert.equal(beside('Family story', 'Probably born in Ohio.'), 'Family story')
  assert.equal(beside(null, 'Born.'), null)
})
