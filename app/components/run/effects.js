// Small one-off effects for the walk, made with the Web Animations API so they run off the game
// loop: dust, "+1" over a treat, a treat flying to the counter or falling out of it, a small
// shake, a tumble, and what a stumble costs. Each element made here removes itself when its
// animation ends.

const DUST_PUFFS = [-1, 1, -0.5, 0.5]

// A one pixel paper outline, so "+1" reads on any sky.
const OUTLINE = [
  '0 1px 0 var(--paper)',
  '0 -1px 0 var(--paper)',
  '1px 0 0 var(--paper)',
  '-1px 0 0 var(--paper)'
].join(', ')

const spawn = (layer, className, style) => {
  const element = document.createElement('span')

  element.className = className
  Object.assign(element.style, style)
  layer.appendChild(element)

  return element
}

const removeAfter = (element, animation) => {
  animation.onfinish = () => element.remove()
  animation.oncancel = () => element.remove()
}

/**
 * Puffs of dust at the feet, in the world layer (grid pixels times px, y up).
 * @param {HTMLElement} layer
 * @param {{ x: number, y: number, px: number, strength: number }} spot
 */
export const dustAt = (layer, { x, y, px, strength }) => {
  DUST_PUFFS.forEach((side, index) => {
    const size = px * (index < 2 ? 2 : 1)

    const puff = spawn(layer, 'absolute block', {
      left: `${ x * px }px`,
      top: `${ -y * px - size }px`,
      width: `${ size }px`,
      height: `${ size }px`,
      background: 'color-mix(in srgb, var(--paper) 80%, var(--grass-edge))'
    })

    const reach = side * px * (5 + strength * 5)

    const animation = puff.animate([
      { transform: 'translate(0, 0)', opacity: 0.95 },
      { transform: `translate(${ reach }px, ${ -px * (2 + index % 2) }px)`, opacity: 0 }
    ], { duration: 320, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' })

    removeAfter(puff, animation)
  })
}

/**
 * "+1" rising from a treat, in the world layer.
 * @param {HTMLElement} layer
 * @param {{ x: number, y: number, px: number, golden: boolean }} spot
 */
export const popAt = (layer, { x, y, px, golden }) => {
  const label = spawn(layer, 'absolute block text-lg font-black', {
    left: `${ x * px }px`,
    top: `${ -y * px }px`,
    color: golden ? '#a8741a' : 'var(--accent)',
    textShadow: OUTLINE,
    pointerEvents: 'none'
  })

  label.textContent = '+1'

  const animation = label.animate([
    { transform: 'translate(-50%, -50%) scale(0.6)', opacity: 0 },
    { transform: 'translate(-50%, -110%) scale(1.1)', opacity: 1, offset: 0.25 },
    { transform: 'translate(-50%, -230%) scale(1)', opacity: 0 }
  ], { duration: 650, easing: 'ease-out' })

  removeAfter(label, animation)
}

/**
 * A copy of the treat icon flies from a point on screen to the counter.
 * @param {HTMLElement} layer Covers the whole game
 * @param {HTMLElement} icon The icon to copy
 * @param {{ left: number, top: number }} from In the layer's own pixels
 * @param {HTMLElement} target
 */
export const flyTo = (layer, icon, from, target) => {
  const box = layer.getBoundingClientRect()
  const goal = target.getBoundingClientRect()
  const copy = icon.cloneNode(true)

  copy.removeAttribute('id')
  Object.assign(copy.style, {
    position: 'absolute',
    left: '0px',
    top: '0px',
    display: 'block',
    pointerEvents: 'none'
  })

  layer.appendChild(copy)

  const half = copy.getBoundingClientRect().width / 2
  const toLeft = goal.left - box.left + goal.width / 2 - half
  const toTop = goal.top - box.top + goal.height / 2 - half
  const startAt = `translate(${ from.left - half }px, ${ from.top - half }px)`
  const arcLeft = (from.left + toLeft) / 2 - half
  const arcTop = Math.min(from.top, toTop) - 30
  const middle = `translate(${ arcLeft }px, ${ arcTop }px)`

  const animation = copy.animate([
    { transform: `${ startAt } scale(1.2)` },
    { transform: `${ middle } scale(1)`, offset: 0.45 },
    { transform: `translate(${ toLeft }px, ${ toTop }px) scale(0.7)` }
  ], { duration: 520, easing: 'ease-in' })

  removeAfter(copy, animation)

  return animation
}

/**
 * A thorn took a treat: a copy of the treat icon jumps out of the counter and falls away, under
 * a red "-1".
 * @param {HTMLElement} layer Covers the whole game
 * @param {HTMLElement} icon The icon to copy
 * @param {HTMLElement} counter
 */
export const dropFrom = (layer, icon, counter) => {
  const box = layer.getBoundingClientRect()
  const from = counter.getBoundingClientRect()
  const left = from.left - box.left + from.width / 2
  const top = from.top - box.top + from.height / 2
  const copy = icon.cloneNode(true)

  copy.removeAttribute('id')
  Object.assign(copy.style, {
    position: 'absolute',
    left: `${ left }px`,
    top: `${ top }px`,
    display: 'block',
    pointerEvents: 'none'
  })

  layer.appendChild(copy)

  const fall = copy.animate([
    { transform: 'translate(-50%, -50%) scale(0.7)', opacity: 1 },
    { transform: 'translate(-90%, -160%) scale(1.1) rotate(-30deg)', opacity: 1, offset: 0.3 },
    { transform: 'translate(-140%, 260%) scale(0.9) rotate(-200deg)', opacity: 0 }
  ], { duration: 800, easing: 'ease-in' })

  const label = spawn(layer, 'absolute block text-xl font-black', {
    left: `${ left }px`,
    top: `${ top + from.height }px`,
    color: 'var(--bad)',
    textShadow: OUTLINE,
    pointerEvents: 'none'
  })

  label.textContent = '-1'

  const rise = label.animate([
    { transform: 'translate(-50%, -50%) scale(0.6)', opacity: 0 },
    { transform: 'translate(-50%, -50%) scale(1.2)', opacity: 1, offset: 0.2 },
    { transform: 'translate(-50%, 0%) scale(1)', opacity: 0 }
  ], { duration: 900, easing: 'ease-out' })

  removeAfter(copy, fall)
  removeAfter(label, rise)
}

/**
 * A short bounce of the counter when a treat lands in it.
 * @param {HTMLElement} element
 */
export const bump = (element) => {
  element.animate([
    { transform: 'scale(1)' },
    { transform: 'scale(1.25)' },
    { transform: 'scale(1)' }
  ], { duration: 180, easing: 'ease-out' })
}

/**
 * A small shake, never more than 2 px.
 * @param {HTMLElement} element
 */
export const shake = (element) => {
  element.animate([
    { transform: 'translate(0, 0)' },
    { transform: 'translate(-2px, 1px)' },
    { transform: 'translate(2px, -1px)' },
    { transform: 'translate(-1px, 0)' },
    { transform: 'translate(0, 0)' }
  ], { duration: 220 })
}

/**
 * A treat knocked away by a stumble jumps, tumbles down and fades. Inside the level's SVG one
 * CSS pixel is one grid pixel.
 * @param {Element} element
 */
export const knockAway = (element) => {
  element.animate([
    { transform: 'translate(0, 0)', opacity: 1 },
    { transform: 'translate(2px, -4px)', opacity: 1, offset: 0.2 },
    { transform: 'translate(5px, 14px)', opacity: 0 }
  ], { duration: 420, easing: 'ease-in', fill: 'forwards' })
}

/**
 * A crumb or treat scattered by a stumble: it pops up, spins off to one side and falls out of
 * sight, big enough to see what the stumble cost. In grid pixels, inside the level's SVG.
 * @param {Element} element
 * @param {number} index Which one, so they scatter to both sides
 */
export const scatter = (element, index) => {
  const side = index % 2 === 0 ? 1 : -1
  const reach = side * (8 + (index % 3) * 5)

  element.style.transformBox = 'fill-box'
  element.style.transformOrigin = 'center'
  element.animate([
    { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
    { transform: `translate(${ reach / 2 }px, -12px) rotate(${ side * 90 }deg)`, offset: 0.3 },
    { transform: `translate(${ reach }px, 30px) rotate(${ side * 270 }deg)`, opacity: 0 }
  ], { duration: 650, delay: (index % 4) * 40, easing: 'ease-in', fill: 'forwards' })
}

/**
 * "x13 lost": the broken streak pops up over the pet in red, shakes and falls away.
 * @param {HTMLElement} layer Covers the whole game
 * @param {number} streak The streak that was lost
 * @param {{ left: number, top: number }} spot In the layer's own pixels
 */
export const streakLostAt = (layer, streak, { left, top }) => {
  const label = spawn(layer, 'absolute block whitespace-nowrap text-2xl font-black', {
    left: `${ left }px`,
    top: `${ top }px`,
    color: 'var(--bad)',
    textShadow: OUTLINE,
    pointerEvents: 'none'
  })

  label.textContent = `x${ streak } lost`

  const animation = label.animate([
    { transform: 'translate(-50%, -50%) scale(0.6)', opacity: 0 },
    { transform: 'translate(-50%, -80%) scale(1.3)', opacity: 1, offset: 0.15 },
    { transform: 'translate(-56%, -80%) scale(1.1) rotate(-6deg)', offset: 0.25 },
    { transform: 'translate(-44%, -80%) scale(1.1) rotate(6deg)', offset: 0.35 },
    { transform: 'translate(-50%, -80%) scale(1.1) rotate(0deg)', opacity: 1, offset: 0.7 },
    { transform: 'translate(-50%, 40%) scale(0.9) rotate(12deg)', opacity: 0 }
  ], { duration: 1200, easing: 'ease-out' })

  removeAfter(label, animation)
}

/**
 * A short red flash over the whole game, for a stumble.
 * @param {HTMLElement} layer Covers the whole game
 */
export const flash = (layer) => {
  const cover = spawn(layer, 'absolute inset-0 block', {
    background: 'var(--bad)',
    pointerEvents: 'none'
  })

  const animation = cover.animate([
    { opacity: 0.28 },
    { opacity: 0 }
  ], { duration: 260, easing: 'ease-out' })

  removeAfter(cover, animation)
}

/**
 * The pet flickers while it gets up from a stumble: the tumble for reduced motion.
 * @param {HTMLElement} element
 */
export const flicker = (element) => {
  element.animate([
    { opacity: 1 },
    { opacity: 0.35 },
    { opacity: 1 },
    { opacity: 0.35 },
    { opacity: 1 }
  ], { duration: 360, easing: 'steps(4, end)' })
}

/**
 * A stumble: the pet goes head over heels backwards and lands on its feet. In a hole it flops
 * on its side first.
 * @param {HTMLElement} element Turns around its middle
 * @param {{ px: number, inHole: boolean }} options
 */
export const tumble = (element, { px, inHole }) => {
  const frames = inHole
    ? [
      { transform: 'translateY(0) rotate(0deg)' },
      { transform: `translateY(${ px * 2 }px) rotate(-90deg)`, offset: 0.35 },
      { transform: `translateY(${ px * 2 }px) rotate(-90deg)`, offset: 0.7 },
      { transform: 'translateY(0) rotate(0deg)' }
    ]
    : [
      { transform: 'translateY(0) rotate(0deg)' },
      { transform: `translateY(${ -px * 8 }px) rotate(-200deg)`, offset: 0.5 },
      { transform: 'translateY(0) rotate(-360deg)' }
    ]

  element.animate(frames, { duration: 420, easing: 'cubic-bezier(0.3, 0.6, 0.4, 1)' })
}

/**
 * A small puff of dust kicked up behind the feet while running.
 * @param {HTMLElement} layer The world layer
 * @param {{ x: number, y: number, px: number }} spot
 */
export const kickAt = (layer, { x, y, px }) => {
  const puff = spawn(layer, 'absolute block', {
    left: `${ x * px }px`,
    top: `${ -y * px - px }px`,
    width: `${ px }px`,
    height: `${ px }px`,
    background: 'color-mix(in srgb, var(--paper) 70%, var(--run-dirt))'
  })

  const animation = puff.animate([
    { transform: 'translate(0, 0) scale(1)', opacity: 0.9 },
    { transform: `translate(${ -px * 4 }px, ${ -px * 2 }px) scale(2)`, opacity: 0 }
  ], { duration: 360, easing: 'ease-out' })

  removeAfter(puff, animation)
}

/**
 * The line of a fork that was not taken fades away.
 * @param {Element} element A treat in the level's SVG
 */
export const fadeAway = (element) => {
  element.animate([
    { opacity: 1, transform: 'translate(0, 0)' },
    { opacity: 0, transform: 'translate(0, 3px)' }
  ], { duration: 300, easing: 'ease-in', fill: 'forwards' })
}

/**
 * A spring squashes and springs back when it throws the pet. In grid pixels, inside the SVG.
 * @param {Element} element
 */
export const springBack = (element) => {
  element.animate([
    { transform: 'translate(0, 0)' },
    { transform: 'translate(0, 3px)', offset: 0.2 },
    { transform: 'translate(0, -2px)', offset: 0.55 },
    { transform: 'translate(0, 0)' }
  ], { duration: 360, easing: 'ease-out' })
}

/**
 * Pops a label, like the streak count.
 * @param {HTMLElement} element
 */
export const pop = (element) => {
  element.animate([
    { transform: 'translateX(-50%) scale(1.35)' },
    { transform: 'translateX(-50%) scale(1)' }
  ], { duration: 200, easing: 'ease-out' })
}

const BURST = 14

/**
 * Treats burst out of a point and fall, for a perfect walk.
 * @param {HTMLElement} layer Covers the whole game
 * @param {HTMLElement} icon The treat icon to copy
 * @param {{ left: number, top: number }} from In the layer's own pixels
 */
export const burst = (layer, icon, from) => {
  Array.from({ length: BURST }, (_, index) => index).forEach((index) => {
    const copy = icon.cloneNode(true)
    const turn = (index / BURST) * Math.PI * 2
    const reach = 70 + (index % 3) * 30
    const toLeft = Math.cos(turn) * reach
    const toTop = Math.sin(turn) * reach - 40

    Object.assign(copy.style, {
      position: 'absolute',
      left: `${ from.left }px`,
      top: `${ from.top }px`,
      pointerEvents: 'none'
    })

    layer.appendChild(copy)

    const animation = copy.animate([
      { transform: 'translate(-50%, -50%) scale(0.4)', opacity: 1 },
      { transform: `translate(${ toLeft }px, ${ toTop }px) scale(1.2)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${ toLeft * 1.2 }px, ${ toTop + 120 }px) scale(0.9)`, opacity: 0 }
    ], {
      duration: 1100,
      delay: index * 18,
      fill: 'backwards',
      easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)'
    })

    removeAfter(copy, animation)
  })
}

// A dark outline, so a big label reads on any sky.
const DARK_OUTLINE = [
  '0 2px 0 var(--edge)',
  '0 -2px 0 var(--edge)',
  '2px 0 0 var(--edge)',
  '-2px 0 0 var(--edge)'
].join(', ')

/**
 * A big moment over the game, like "Streak 25! +1": it grows in, stays a moment and fades.
 * @param {HTMLElement} layer Covers the whole game
 * @param {string} text
 * @param {{ top: number }} spot In the layer's own pixels, the label's middle
 */
export const momentAt = (layer, text, { top }) => {
  const label = spawn(layer, 'absolute block whitespace-nowrap font-display text-3xl font-bold', {
    left: '50%',
    top: `${ top }px`,
    color: 'var(--sun)',
    textShadow: DARK_OUTLINE,
    pointerEvents: 'none'
  })

  label.textContent = text

  const animation = label.animate([
    { transform: 'translate(-50%, -50%) scale(0.5)', opacity: 0 },
    { transform: 'translate(-50%, -50%) scale(1.15)', opacity: 1, offset: 0.15 },
    { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: 0.3 },
    { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: 0.8 },
    { transform: 'translate(-50%, -90%) scale(1)', opacity: 0 }
  ], { duration: 1400, easing: 'ease-out' })

  removeAfter(label, animation)
}
