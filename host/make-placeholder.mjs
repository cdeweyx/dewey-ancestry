// Plain stand-ins until the real artwork is ready: node host/make-placeholder.mjs
import { copyFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
mkdirSync(path.join(import.meta.dirname, 'src/open'), { recursive: true })
const at = (n) => path.join(import.meta.dirname, 'src/open', n), flat = (width, height, background) => sharp({ create: { width, height, channels: 3, background } })
await flat(1200, 630, '#dfe7e3').jpeg({ quality: 82 }).toFile(at('share.jpg'))
await flat(180, 180, '#12313c').png().toFile(at('apple-touch-icon.png'))
// The password page's stand-in is the plain one beside the door, copied.
copyFileSync(path.join(import.meta.dirname, 'src/sign-in.html'), at('sign-in.html'))
