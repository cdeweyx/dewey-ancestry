// The first moment, before the app is here. The name is already where the opening keeps it, so the picture grows around it and nothing moves.
(() => {
  const root = document.documentElement, first = document.querySelector('.first'), title = first?.querySelector('.op-title'), to = location.hash.replace(/^#\/?/, '').split(/[/?]/)[0]
  // The map's files, asked for all at once, but only where the map is: a link straight to the Tree doesn't need them.
  const map = document.querySelector('template[data-map]')
  if (map && (!to || to === 'person' || to === 'home')) document.head.append(map.content)
  if (!first) return
  first.dataset.shape = innerWidth / innerHeight < 1 ? 'tall' : 'wide' // the same sum as the opening's
  // A link to a person has the name in its corner. Any other place, or a phone in large text, where the name's spot depends on words that
  // aren't here yet, starts on the plain blue.
  const large = innerWidth <= 760 && parseFloat(getComputedStyle(root).fontSize) > 17.5
  if (title && to === 'person') { const name = title.querySelector('.dw-case'); title.className = 'name'; title.replaceChildren(name); first.after(title) } else if (title && (to || large)) title.remove()
  if (to && innerWidth > 760) first.querySelector('.op-haze').remove() // on a computer only the opening has light at the top
  root.dataset.first = ''
})()
