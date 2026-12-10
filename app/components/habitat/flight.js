// Things that fly across the screen: a treat to a pet, "+3" to the treat counter, "+1" to the
// bond bar. Plain DOM on top of everything, so a flight can leave a sheet and land in the header.
// With reduced motion nothing travels: the landing still happens, a moment later.

const FLIGHT_MS = 620
const QUIET_LAND_MS = 120

// How high the arc rises over the straight line between the two points, in pixels.
const ARC_LIFT = 70

const prefersLessMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const centreOf = (place) => {
  const box = place.getBoundingClientRect?.() ?? place

  return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}

const SHIP_STYLE = {
  position: 'fixed',
  left: '0px',
  top: '0px',
  zIndex: '90',
  pointerEvents: 'none'
}

// Words ride in a small pill, so they read on any background in both themes.
const WORDS_STYLE = {
  padding: '3px 8px',
  borderRadius: '999px',
  whiteSpace: 'nowrap',
  fontWeight: '800',
  fontSize: '14px',
  lineHeight: '1',
  background: 'var(--accent)',
  color: 'var(--on-accent)'
}

const ICON_WORDS_STYLE = { display: 'inline-flex', alignItems: 'center', gap: '4px' }

// Words with an icon in front, like the treat before "+3", so a gain always shows what it is.
const wordsOf = ({ text, icon }) => {
  const words = document.createElement('span')
  if (icon) words.appendChild(icon.cloneNode(true))
  words.appendChild(document.createTextNode(text))

  return words
}

const shipOf = ({ node, text, icon = null }) => {
  const ship = node ? node.cloneNode(true) : wordsOf({ text, icon })

  ship.removeAttribute?.('id')
  ship.setAttribute('aria-hidden', 'true')
  Object.assign(ship.style, SHIP_STYLE, node ? {} : WORDS_STYLE, icon ? ICON_WORDS_STYLE : {})

  return ship
}

const keyframesOf = (from, to) => {
  const middle = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - ARC_LIFT }
  const at = (point, scale) => `translate(${ point.x }px, ${ point.y }px) ` +
    `translate(-50%, -50%) scale(${ scale })`

  return [
    { transform: at(from, 0.7), opacity: 0 },
    { transform: at(from, 1.15), opacity: 1, offset: 0.15 },
    { transform: at(middle, 1), opacity: 1, offset: 0.55 },
    { transform: at(to, 0.8), opacity: 0.9 }
  ]
}

/**
 * Flies a copy of `node` (or the text) from one place to another along a small arc, then calls
 * `onLand`. A place is an element or a DOMRect. Missing places land right away.
 * @param {{ from: Element|DOMRect|null, to: Element|DOMRect|null, node?: Element|null,
 *   text?: string, delay?: number, onLand?: () => void }} flight
 */
export const fly = ({ from, to, node = null, text = '', delay = 0, onLand }) => {
  const land = () => onLand?.()
  if (typeof window === 'undefined') return land()

  if (!from || !to || prefersLessMotion()) {
    setTimeout(land, delay + QUIET_LAND_MS)
    return
  }

  const ship = shipOf({ node, text })
  document.body.appendChild(ship)

  const animation = ship.animate(keyframesOf(centreOf(from), centreOf(to)), {
    duration: FLIGHT_MS,
    delay,
    easing: 'cubic-bezier(0.4, 0, 0.6, 1)',
    fill: 'both'
  })

  animation.onfinish = () => {
    ship.remove()
    land()
  }
}

// How many copies fly for a gain, so a big gain looks big without filling the screen.
const MAX_SHIPS = 6
const SHIP_GAP_MS = 70

/**
 * A gain of `amount`: up to six copies of `node` fly one after another. `onEach(share)` runs as
 * each lands with the treats it carries, and `onLand` once, when the last one lands.
 */
export const flyMany = ({ amount, from, to, node, onLand, onEach }) => {
  const ships = Math.max(1, Math.min(MAX_SHIPS, amount))

  // What each ship carries, so a counter can count them in as they land: 10 treats in 6 ships
  // land as 2, 2, 2, 2, 1, 1.
  const shareOf = (index) => Math.floor(amount / ships) + (index < amount % ships ? 1 : 0)

  Array.from({ length: ships }, (_, index) => index).forEach((index) => {
    const last = index === ships - 1

    const land = () => {
      onEach?.(shareOf(index))
      if (last) onLand?.()
    }

    fly({ from, to, node, delay: index * SHIP_GAP_MS, onLand: land })
  })
}

/**
 * "+N" that rises from a place and fades. `icon` is an element whose copy goes in front.
 * @param {{ at: Element|DOMRect|null, text: string, icon?: Element|null }} pop
 */
export const popText = ({ at, text, icon = null }) => {
  if (typeof window === 'undefined' || !at) return

  const point = centreOf(at)
  const ship = shipOf({ text, icon })
  document.body.appendChild(ship)

  const place = (dy, scale) => `translate(${ point.x }px, ${ point.y + dy }px) ` +
    `translate(-50%, -50%) scale(${ scale })`

  const frames = prefersLessMotion()
    ? [{ transform: place(0, 1), opacity: 1 }, { transform: place(0, 1), opacity: 0 }]
    : [
      { transform: place(0, 0.7), opacity: 0 },
      { transform: place(-10, 1.1), opacity: 1, offset: 0.2 },
      { transform: place(-40, 1), opacity: 0 }
    ]

  const animation = ship.animate(frames, { duration: 900, easing: 'ease-out', fill: 'both' })
  animation.onfinish = () => ship.remove()
}
