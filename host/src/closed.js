// What the address runs while the site is offline: no files are attached, so there's nothing to get.
import { DurableObject } from 'cloudflare:workers'
export class Guesses extends DurableObject {}
export default {
  fetch: () => new Response('This site is closed for now.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Retry-After': '3600' } }),
}
