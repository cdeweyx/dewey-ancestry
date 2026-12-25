// How far inside the coast a spot on the map is, read from the flight's own coastline. Null when there's no map, like in the sample.
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

export async function coast(flight) {
  if (!flight || !existsSync(path.join(flight, 'sd.webp')) || !existsSync(path.join(flight, 'ground.json'))) return null
  const G = JSON.parse(readFileSync(path.join(flight, 'ground.json'), 'utf8')), w = (G.x1 - G.x0) * 8, h = (G.z1 - G.z0) * 8
  const sd = await sharp(readFileSync(path.join(flight, 'sd.webp'))).resize(w, h, { fit: 'fill' }).extractChannel(0).raw().toBuffer()
  return (x, z) => { const i = Math.floor((x - G.x0) * 8), j = Math.floor((z - G.z0) * 8); return i < 0 || j < 0 || i >= w || j >= h ? -1 : (sd[j * w + i] / 255 - 0.5) * 0.7 }
}
