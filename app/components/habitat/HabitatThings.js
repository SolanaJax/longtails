'use client'

import { Children, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { HabitatThing } from '@/app/components/pet/HabitatThing'
import { HABITAT_THINGS } from '@/app/components/pet/habitatThings'
import { tightSizeOf } from '@/app/components/world/pixels'
import { play } from '@/app/lib/sound'

// The things bought in the shop, in the habitat. The ground things stand in strips of their own
// between the rows of pets, so they never cover a pet, a bubble or a name tag, and the rainbow
// gets a taller sky of its own. A bought thing drops in with a bounce and the nearest pet hops,
// then walks over and uses it. A thing bought today shows "New" with a few stars for a moment.
// Now and then a pet walks over to a thing and uses it for a few seconds. All of it is plain DOM
// animation, and none of it plays with reduced motion.

// How much bigger than the pets' grid each thing is drawn, so a ball is about half a pet (it is
// the first thing bought and has to read on a small phone) and a tree or a tent is as big as a
// pet. Rounded to whole screen pixels per grid pixel.
const GROW = {
  ball: 2,
  flowers: 1.4,
  puddle: 1.6,
  mushrooms: 1.6,
  campfire: 1.6,
  tree: 1.3,
  swing: 1.4,
  tent: 1.4,
  slide: 1.3,
  treehouse: 1.3,
  fountain: 1.3,
  balloon: 1.3,
  sundial: 1.3,
  mailbox: 1.3
}

const scaleOf = (thing, px) => Math.max(px, Math.round(px * (GROW[thing] ?? 1)))

const sizeOf = (thing, px) => {
  const { width, height } = HABITAT_THINGS[thing]
  const scale = scaleOf(thing, px)

  return { scale, width: width * scale, height: height * scale }
}

// How the free width of a strip is shared out before each thing: even gaps, and a thing on its
// own a little off centre. Every other strip is mirrored, so the things don't line up down the
// habitat.
const ALONE = 0.3

const spreadOf = (count) => (count === 1
  ? [ALONE]
  : Array.from({ length: count }, (_, index) => (index + 1) / (count + 1)))

// Where each thing's middle goes, as a CSS length: its share of the free width, plus the things
// before it.
const leftsOf = (widths, mirror) => {
  const spread = spreadOf(widths.length)
  const shares = mirror ? spread.map((share) => 1 - share).reverse() : spread
  const total = widths.reduce((sum, width) => sum + width, 0)

  return widths.map((width, index) => {
    const before = widths.slice(0, index).reduce((sum, each) => sum + each, 0)

    return `calc((100% - ${ total }px) * ${ shares[index] } + ${ before + width / 2 }px)`
  })
}

// Grid pixels: back things stand a little higher than front ones, front things keep off the
// bubbles of the row below, and each strip has some air.
const BACK_LIFT = 3
const FRONT_LIFT = 1
const STRIP_AIR = 2

const quietMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// The pets' grid has 3 columns on a phone, 4 from sm and 5 from lg (FIELD_CLASS in Habitat).
const COLUMN_QUERIES = [
  ['(min-width: 1024px)', 5],
  ['(min-width: 640px)', 4]
]

const columnsNow = () => {
  const match = COLUMN_QUERIES.find(([query]) => window.matchMedia(query).matches)

  return match?.[1] ?? 3
}

const subscribeColumns = (listener) => {
  const queries = COLUMN_QUERIES.map(([query]) => window.matchMedia(query))
  queries.forEach((query) => query.addEventListener('change', listener))

  return () => queries.forEach((query) => query.removeEventListener('change', listener))
}

const useColumns = () => useSyncExternalStore(subscribeColumns, columnsNow, () => 3)

const centreOf = (node) => {
  const box = node.getBoundingClientRect()

  return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

// The pet drawn closest to a thing, from the pet spots on the page.
const nearestPetOf = (node) => {
  const here = centreOf(node)
  const pets = [...document.querySelectorAll('.pet-spot .pet-art')]
  if (pets.length === 0) return null

  return pets.reduce((best, pet) => {
    const near = distance(centreOf(pet), here) < distance(centreOf(best), here)

    return near ? pet : best
  })
}

const HEART_STYLE = {
  position: 'fixed',
  zIndex: '40',
  pointerEvents: 'none',
  color: 'var(--heart)',
  fontSize: '22px',
  fontWeight: '900',
  lineHeight: '1'
}

const HEART_FRAMES = [
  { transform: 'translate(-50%, 0) scale(0.6)', opacity: 0 },
  { transform: 'translate(-50%, -10px) scale(1.15)', opacity: 1, offset: 0.25 },
  { transform: 'translate(-50%, -34px) scale(1)', opacity: 0 }
]

// A small heart rises from a pet's head.
const popHeart = (pet) => {
  const box = pet.getBoundingClientRect()
  const heart = document.createElement('span')
  heart.textContent = '♥'
  heart.setAttribute('aria-hidden', 'true')
  Object.assign(heart.style, HEART_STYLE, {
    left: `${ box.left + box.width / 2 }px`,
    top: `${ box.top + box.height * 0.15 }px`
  })

  document.body.appendChild(heart)

  const animation = heart.animate(HEART_FRAMES, { duration: 1100, easing: 'ease-out' })
  animation.onfinish = () => heart.remove()
}

const HOP = [
  { transform: 'translateY(0)' },
  { transform: 'translateY(-16px)', offset: 0.3 },
  { transform: 'translateY(0)', offset: 0.55 },
  { transform: 'translateY(-6px)', offset: 0.75 },
  { transform: 'translateY(0)' }
]

const LOOK = [
  { transform: 'scaleX(1)' },
  { transform: 'scaleX(-1)', offset: 0.15 },
  { transform: 'scaleX(-1)', offset: 0.85 },
  { transform: 'scaleX(1)' }
]

// Toward the thing and back, by `side` (1 is to the right).
const leanOf = (side) => [
  { transform: 'translateX(0)' },
  { transform: `translateX(${ side * 12 }px) rotate(${ side * 6 }deg)`, offset: 0.4 },
  { transform: 'translateX(0)' }
]

// The ball rolls away from the pet that nudged it, then rolls back to its place.
const rollOf = (side) => [
  { transform: 'translateX(0) rotate(0)' },
  { transform: `translateX(${ side * 30 }px) rotate(${ side * 300 }deg)`, offset: 0.35 },
  { transform: `translateX(${ side * 30 }px) rotate(${ side * 300 }deg)`, offset: 0.7 },
  { transform: 'translateX(0) rotate(0)' }
]

const RIPPLE = [
  { transform: 'scaleX(1)' },
  { transform: 'scaleX(1.14) scaleY(0.9)', offset: 0.3 },
  { transform: 'scaleX(0.96)', offset: 0.6 },
  { transform: 'scaleX(1)' }
]

const BOB = [
  { transform: 'translateY(0)' },
  { transform: 'translateY(-5px)', offset: 0.3 },
  { transform: 'translateY(0)', offset: 0.6 },
  { transform: 'translateY(0)' }
]

const SWAY = [
  { transform: 'rotate(0)' },
  { transform: 'rotate(2.5deg)', offset: 0.3 },
  { transform: 'rotate(-2deg)', offset: 0.65 },
  { transform: 'rotate(0)' }
]

const isOnScreen = (node) => {
  const box = node.getBoundingClientRect()

  return box.bottom > 0 && box.top < window.innerHeight
}

// A pet sits down: it sinks a little, holds, and gets up.
const SIT = [
  { transform: 'translateY(0) scaleY(1)' },
  { transform: 'translateY(4px) scaleY(0.9)', offset: 0.15 },
  { transform: 'translateY(4px) scaleY(0.9)', offset: 0.85 },
  { transform: 'translateY(0) scaleY(1)' }
]

// Sat by the fire, swaying in its warmth.
const WARM_SIT = [
  { transform: 'translateY(4px) scaleY(0.9) rotate(0)' },
  { transform: 'translateY(4px) scaleY(0.9) rotate(-4deg)', offset: 0.25 },
  { transform: 'translateY(4px) scaleY(0.9) rotate(4deg)', offset: 0.75 },
  { transform: 'translateY(4px) scaleY(0.9) rotate(0)' }
]

// Little hops in the puddle.
const SPLASH = [
  { transform: 'translateY(0)' },
  { transform: 'translateY(-12px)', offset: 0.35 },
  { transform: 'translateY(0) scaleY(0.9)', offset: 0.6 },
  { transform: 'translateY(0)' }
]

const RIDE = [
  { transform: 'rotate(0)' },
  { transform: 'translateX(8px) rotate(6deg)', offset: 0.3 },
  { transform: 'translateX(-8px) rotate(-6deg)', offset: 0.75 },
  { transform: 'rotate(0)' }
]

// Into the tent and out again.
const HIDE = [
  { transform: 'scale(1)', opacity: 1 },
  { transform: 'scale(0.4) translateY(-10px)', opacity: 0, offset: 0.25 },
  { transform: 'scale(0.4) translateY(-10px)', opacity: 0, offset: 0.75 },
  { transform: 'scale(1)', opacity: 1 }
]

// Looks out of a window: up a little, a look each way, and down.
const PEEK = [
  { transform: 'translateY(0) scaleX(1)' },
  { transform: 'translateY(-6px) scaleX(1)', offset: 0.2 },
  { transform: 'translateY(-6px) scaleX(-1)', offset: 0.45 },
  { transform: 'translateY(-6px) scaleX(1)', offset: 0.75 },
  { transform: 'translateY(0) scaleX(1)' }
]

// The stops of a pet that climbs into a thing, as shares of the thing's width and height: where
// its feet go, how big it is drawn there (up in a thing is further away), and `cut`, the share of
// its picture, from the top, that shows over the sill or rim in front of it: all but its feet.
// The treehouse: the ladder's foot, the deck, then the window. The balloon: under the basket,
// then in it.
const TREEHOUSE_STOPS = [
  { x: 0.3, y: 0.98, size: 0.8 },
  { x: 0.3, y: 0.6, size: 0.5 },
  { x: 0.425, y: 0.5, size: 0.45, cut: 0.74 }
]

const BALLOON_STOPS = [
  { x: 0.5, y: 0.98, size: 0.8 },
  { x: 0.5, y: 0.69, size: 0.55, cut: 0.76 }
]

// What a pet does at each thing. `stand`: where it goes, on the thing or beside it. `pet` and
// `thing`: their moves while it is there, `times` over. `heart` and `drops` rise at the end. The
// slide is its own walk: up the ladder, then down the chute. A `climb` thing has `stops` to climb
// through, and the pet does its move at the last one.
const USES = {
  ball: { stand: 'beside', pet: leanOf, thing: rollOf, thingDelay: 220, times: 2, ms: 1400 },
  flowers: { stand: 'beside', pet: () => LOOK, heart: true },
  puddle: { stand: 'on', pet: () => SPLASH, thing: () => RIPPLE, times: 3, ms: 700, drops: true },
  mushrooms: { stand: 'beside', pet: () => LOOK, thing: () => BOB },
  tree: { stand: 'beside', pet: () => SIT, heart: true, ms: 2400 },
  swing: { stand: 'on', pet: () => RIDE, thing: () => SWAY, times: 2, ms: 1200 },
  campfire: { stand: 'beside', pet: () => WARM_SIT, times: 2, ms: 1200, heart: true },
  tent: { stand: 'on', pet: () => HIDE, ms: 2400 },
  slide: { stand: 'slide' },
  treehouse: { stand: 'climb', stops: TREEHOUSE_STOPS, pet: () => PEEK, ms: 2400, heart: true },
  fountain: { stand: 'beside', pet: leanOf, times: 2, ms: 1100, drops: true },
  balloon: {
    stand: 'climb',
    stops: BALLOON_STOPS,
    pet: () => BOB,
    thing: () => BOB,
    times: 3,
    ms: 1400,
    heart: true
  },
  sundial: { stand: 'beside', pet: () => LOOK },
  mailbox: { stand: 'beside', pet: () => LOOK }
}

// Where a pet's feet are in its picture, and where the slide's ladder top and chute end are in
// the slide's, as shares of the width and height.
const FEET = 0.9
const SLIDE_TOP = { x: 0.16, y: 0.17 }
const SLIDE_END = { x: 0.84, y: 1 }

const DROP_STYLE = {
  position: 'fixed',
  zIndex: '40',
  pointerEvents: 'none',
  width: '5px',
  height: '5px',
  background: 'var(--rain)'
}

const DROP_SIDES = [-1, -0.4, 0.4, 1]

// A few drops of water fly up from a spot and fall.
const popDrops = (node) => {
  const box = node.getBoundingClientRect()

  DROP_SIDES.forEach((side) => {
    const drop = document.createElement('span')
    drop.setAttribute('aria-hidden', 'true')
    Object.assign(drop.style, DROP_STYLE, {
      left: `${ box.left + box.width / 2 }px`,
      top: `${ box.top + box.height * 0.6 }px`
    })

    document.body.appendChild(drop)

    const frames = [
      { transform: 'translate(0, 0)', opacity: 1 },
      { transform: `translate(${ side * 14 }px, -22px)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${ side * 22 }px, 4px)`, opacity: 0 }
    ]

    const animation = drop.animate(frames, { duration: 700, easing: 'ease-out' })
    animation.onfinish = () => drop.remove()
  })
}

const lerp = (from, to, share) => from + (to - from) * share

// Where the pet's picture has to move so its feet land on `spot` (screen pixels).
const offsetTo = (pet, spot) => {
  const box = pet.getBoundingClientRect()

  return { x: spot.x - (box.left + box.width / 2), y: spot.y - (box.top + box.height * FEET) }
}

// Where its feet go at a thing: on it, or just beside it on the side it came from, unless the
// field's edge is too close there. `field` is the field's box on screen.
const spotAt = ({ thing, pet, stand, field }) => {
  const box = thing.getBoundingClientRect()
  const petBox = pet.getBoundingClientRect()
  const centre = box.left + box.width / 2
  const away = box.width / 2 + petBox.width * 0.22
  const from = centre >= petBox.left + petBox.width / 2 ? 1 : -1
  const fits = (side) => {
    const x = centre - side * away

    return x - petBox.width / 2 >= field.left && x + petBox.width / 2 <= field.right
  }

  const side = fits(from) ? from : -from
  const x = stand === 'beside' ? centre - side * away : centre

  return { x, y: box.bottom - (stand === 'on' ? box.height * 0.15 : 0), side }
}

const slideSpotOf = (thing, share) => {
  const box = thing.getBoundingClientRect()

  return { x: box.left + box.width * share.x, y: box.top + box.height * share.y }
}

const WALK_BOB = 4

// Little steps from one place to another, a bob on every other step. A place with a `size` draws
// the pet that big there.
const walkFrames = (from, to) => {
  const steps = 6

  return Array.from({ length: steps + 1 }, (_, step) => {
    const share = step / steps
    const bob = step % 2 === 1 ? -WALK_BOB : 0
    const x = lerp(from.x, to.x, share)
    const y = lerp(from.y, to.y, share) + bob
    const size = lerp(from.size ?? 1, to.size ?? 1, share)

    return { transform: `translate(${ x }px, ${ y }px) scale(${ size })` }
  })
}

const walkMsOf = (from, to) => {
  const far = Math.hypot(to.x - from.x, to.y - from.y)

  return Math.min(1600, Math.max(700, far * 5))
}

// A move played where the pet stands: every frame moved by its offset.
const movedTo = (at, frames) => frames.map((frame) => ({
  ...frame,
  transform: `translate(${ at.x }px, ${ at.y }px) ${ frame.transform ?? '' }`
}))

const HOME = { x: 0, y: 0 }

const TILT = [{ transform: 'rotate(0)' }, { transform: 'rotate(-8deg)' }]

const CLIMB_MS = 800

// Where a pet's feet go at a stop: a cut pet sinks behind the sill until only its top shows.
const stopSpotOf = (thing, pet, { x, y, size, cut = FEET }) => {
  const box = thing.getBoundingClientRect()
  const petBox = pet.getBoundingClientRect()
  const sunk = (FEET - cut) * petBox.height * size

  return { x: box.left + box.width * x, y: box.top + box.height * y + sunk }
}

const clipOf = (cut) => `inset(0 0 ${ cut ? (1 - cut) * 100 : 0 }% 0)`

const stopFrameOf = ({ x, y, size, cut }) => ({
  transform: `translate(${ x }px, ${ y }px) scale(${ size })`,
  clipPath: clipOf(cut)
})

// A move played at a stop, the pet as big and as cut as it is there.
const atStop = (stop, frames) => frames.map((frame) => {
  const there = `translate(${ stop.x }px, ${ stop.y }px)`

  return {
    ...frame,
    transform: `${ there } ${ frame.transform ?? '' } scale(${ stop.size })`,
    clipPath: clipOf(stop.cut)
  }
})

// Climbing into a thing: walk to the first stop, climb through the rest, do the move at the
// last one, with a heart, then climb back down and walk home.
const climbSteps = ({ thing, pet, use, run }) => {
  const placed = (stop) => ({ ...stop, ...offsetTo(pet, stopSpotOf(thing, pet, stop)) })
  const stops = use.stops.map(placed)
  const [foot] = stops
  const seat = stops.at(-1)
  const timing = { duration: use.ms ?? 1600, iterations: use.times ?? 1 }

  const climb = (from, to) => () => run(pet, [stopFrameOf(from), stopFrameOf(to)], {
    duration: CLIMB_MS
  })

  const ups = stops.slice(1).map((stop, index) => climb(stops[index], stop))
  const downs = stops.slice(1).map((stop, index) => climb(stop, stops[index])).reverse()

  const sit = async () => {
    const moves = [run(pet, atStop(seat, use.pet()), timing)]
    if (use.thing) moves.push(run(thing, use.thing(), timing))

    await Promise.all(moves)
    if (use.heart) popHeart(pet)
  }

  return [
    () => run(pet, walkFrames(HOME, foot), { duration: walkMsOf(HOME, foot) }),
    ...ups,
    sit,
    ...downs,
    () => run(pet, walkFrames(foot, HOME), { duration: walkMsOf(foot, HOME) })
  ]
}

// The steps of one visit, each a function that starts animations and waits for them.
const visitSteps = ({ thing, pet, use, run, field }) => {
  const kind = thing.dataset.thing

  if (use.stand === 'climb') return climbSteps({ thing, pet, use, run })

  if (use.stand === 'slide') {
    const top = offsetTo(pet, slideSpotOf(thing, SLIDE_TOP))
    const end = offsetTo(pet, slideSpotOf(thing, SLIDE_END))
    const base = { x: top.x, y: end.y }

    const down = [
      { transform: `translate(${ top.x }px, ${ top.y }px) rotate(-8deg)` },
      { transform: `translate(${ end.x }px, ${ end.y }px) rotate(-14deg)` }
    ]

    return [
      () => run(pet, walkFrames(HOME, base), { duration: walkMsOf(HOME, base) }),
      () => run(pet, walkFrames(base, top), { duration: 900 }),
      () => run(pet, movedTo(top, TILT), { duration: 300 }),
      () => run(pet, down, { duration: 650, easing: 'ease-in' }),
      () => {
        popHeart(pet)

        return run(pet, walkFrames(end, HOME), { duration: walkMsOf(end, HOME) })
      }
    ]
  }

  const spot = spotAt({ thing, pet, stand: use.stand, field })
  const there = offsetTo(pet, spot)
  const times = use.times ?? 1
  const ms = use.ms ?? 1600

  const useIt = () => {
    const timing = { duration: ms, iterations: times }
    const moves = [run(pet, movedTo(there, use.pet(spot.side)), timing)]
    if (use.thing) {
      moves.push(run(thing, use.thing(spot.side), { ...timing, delay: use.thingDelay ?? 0 }))
    }

    return Promise.all(moves)
  }

  const after = () => {
    if (use.heart) popHeart(pet)
    if (use.drops) popDrops(kind === 'puddle' ? thing : pet)

    return run(pet, walkFrames(there, HOME), { duration: walkMsOf(there, HOME) })
  }

  return [
    () => run(pet, walkFrames(HOME, there), { duration: walkMsOf(HOME, there) }),
    useIt,
    after
  ]
}

const BUSY_CHECK_MS = 200

// The name tag and bubble stay in the pet's place (PetSpot marks them), so they fade out while
// the pet is away and back in when it is home.
const FADE = 'opacity 250ms ease'

const leftBehindOf = (pet) => {
  const spot = pet.closest('.pet-spot')

  return spot ? [...spot.querySelectorAll('[data-stays-home]')] : []
}

const fadeAll = (nodes, opacity) => nodes.forEach((node) => {
  Object.assign(node.style, { transition: FADE, opacity })
})

// One pet walks to a thing, uses it for a few seconds and walks back. It stops at once, back in
// its place, when `isBusy()` turns true. Resolves when it is over either way.
const visit = async ({ thing, pet, field, isBusy }) => {
  const use = USES[thing.dataset.thing]
  if (!use) return

  const playing = []
  let stopped = false

  const run = (node, frames, options) => {
    const animation = node.animate(frames, { easing: 'ease-in-out', fill: 'forwards', ...options })
    playing.push(animation)

    return animation.finished
  }

  const stop = () => {
    stopped = true
    playing.forEach((animation) => animation.cancel())
  }

  const watch = window.setInterval(() => {
    if (isBusy()) stop()
  }, BUSY_CHECK_MS)

  // Over the things and the other pets while it is out, its feet as the pivot.
  const { zIndex, position, transformOrigin } = pet.style
  Object.assign(pet.style, { zIndex: '5', position: 'relative', transformOrigin: '50% 90%' })
  pet.dataset.visiting = ''
  const leftBehind = leftBehindOf(pet)
  fadeAll(leftBehind, '0')

  try {
    for (const step of visitSteps({ thing, pet, use, run, field })) {
      if (stopped) break

      await step()
    }
  } catch {
    // A cancelled animation rejects its promise: the visit was stopped.
  } finally {
    window.clearInterval(watch)
    playing.forEach((animation) => animation.cancel())
    Object.assign(pet.style, { zIndex, position, transformOrigin })
    delete pet.dataset.visiting
    fadeAll(leftBehind, '')
  }
}

const FIRST_VISIT_MS = 5000
const VISIT_EVERY_MS = 14000

const isDialogOpen = () => Boolean(document.querySelector('[role="dialog"]'))

// The pet drawn closest to a thing, among the pets in this field.
const nearestPetIn = (box, thing) => {
  const here = centreOf(thing)
  const pets = [...box.querySelectorAll('.pet-spot .pet-art')].filter(isOnScreen)
  if (pets.length === 0) return null

  return pets.reduce((best, pet) => {
    return distance(centreOf(pet), here) < distance(centreOf(best), here) ? pet : best
  })
}

const pickThing = (things, last) => {
  const fresh = things.filter((thing) => thing.dataset.thing !== last)
  const pool = fresh.length > 0 ? fresh : things

  return pool[Math.floor(Math.random() * pool.length)]
}

// A thing just bought gets its visit once it has landed and the nearest pet has hopped. If a
// card is up then, it waits for it to close, for a while.
const AIM_AFTER_MS = 2600
const AIM_RETRY_MS = 1500
const AIM_TRIES = 8

// Now and then one pet walks over to a thing on screen and uses it: kicks the ball, sits by the
// fire, splashes in the puddle, goes down the slide. One at a time, never while a sheet or card
// is up (`paused`), never with the tab hidden, never with reduced motion. `aim`: a thing just
// bought, which gets the first visit.
const useThingVisits = (box, count, paused, aim) => {
  const pausedRef = useRef(paused)
  const going = useRef(false)
  const last = useRef(null)

  useEffect(() => {
    pausedRef.current = paused
  })

  // Resolves true when a pet went, false when it could not go now.
  const goTo = useRef(async (pickFrom) => {
    const isBusy = () => pausedRef.current || document.hidden || isDialogOpen()
    if (going.current || isBusy() || !box.current) return false

    const things = [...box.current.querySelectorAll('[data-thing]')].filter(isOnScreen)
    const thing = pickFrom(things)
    const pet = thing && nearestPetIn(box.current, thing)
    if (!pet) return false

    going.current = true
    last.current = thing.dataset.thing
    await visit({ thing, pet, field: box.current.getBoundingClientRect(), isBusy })
    going.current = false

    return true
  })

  useEffect(() => {
    if (count === 0 || quietMotion()) return

    const tryVisit = () => goTo.current((things) => pickThing(things, last.current))
    const first = window.setTimeout(tryVisit, FIRST_VISIT_MS)
    const timer = window.setInterval(tryVisit, VISIT_EVERY_MS)

    return () => {
      window.clearTimeout(first)
      window.clearInterval(timer)
    }
  }, [count])

  useEffect(() => {
    if (!aim || quietMotion()) return

    let tries = 0
    let timer = null
    const isAim = (thing) => thing.dataset.thing === aim

    const tryAim = async () => {
      tries += 1
      const went = await goTo.current((things) => things.find(isAim))
      if (!went && tries < AIM_TRIES) timer = window.setTimeout(tryAim, AIM_RETRY_MS)
    }

    timer = window.setTimeout(tryAim, AIM_AFTER_MS)

    return () => window.clearTimeout(timer)
  }, [aim])
}

const DROP_DELAY_MS = 380
const DROP_STEP_MS = 650
const DROP_MS = 700

// Where in the bounce the thing first touches the grass.
const TOUCH = 0.55

const DROP_FRAMES = [
  { transform: 'translateY(-90px)', opacity: 0 },
  { transform: 'translateY(0)', opacity: 1, offset: TOUCH },
  { transform: 'translateY(-16px)', offset: 0.75 },
  { transform: 'translateY(0)', offset: 0.9 },
  { transform: 'translateY(-4px)', offset: 0.95 },
  { transform: 'translateY(0)', opacity: 1 }
]

// The nearest pet hops and a heart rises once the thing has landed.
const greet = (node) => {
  const pet = nearestPetOf(node)
  if (!pet) return

  pet.animate(HOP, { duration: 650, easing: 'ease-out' })
  popHeart(pet)
}

// Only the page scrolls: scrollIntoView would also slide the clipped habitat sideways.
const scrollToCentre = (node) => {
  const rect = node.getBoundingClientRect()
  const top = window.scrollY + rect.top - (window.innerHeight - rect.height) / 2

  window.scrollTo({ top, behavior: quietMotion() ? 'auto' : 'smooth' })
}

// A thing just bought comes into view, then drops in with a little bounce, in buying order.
const useDrop = (order) => {
  const box = useRef(null)

  useEffect(() => {
    const node = box.current
    if (order < 0 || !node) return

    if (order === 0) scrollToCentre(node)
    if (quietMotion()) return

    const delay = DROP_DELAY_MS + order * DROP_STEP_MS
    const touch = window.setTimeout(() => play('land'), delay + DROP_MS * TOUCH)
    const drop = node.animate(DROP_FRAMES, {
      duration: DROP_MS,
      delay,
      easing: 'ease-in',
      fill: 'backwards'
    })

    drop.onfinish = () => greet(node)

    return () => window.clearTimeout(touch)
  }, [order])

  return box
}

const orderIn = (fresh, thing) => [fresh ?? []].flat().indexOf(thing)

const SPARKLE_MS = 5000

const STARS = [
  { left: '-6%', top: '8%', delay: 0 },
  { left: '88%', top: '0%', delay: 350 },
  { left: '42%', top: '-22%', delay: 700 },
  { left: '96%', top: '62%', delay: 1050 }
]

const TWINKLE = [
  { transform: 'scale(0.2) rotate(0)', opacity: 0 },
  { transform: 'scale(1.15) rotate(45deg)', opacity: 1, offset: 0.45 },
  { transform: 'scale(0.2) rotate(90deg)', opacity: 0 }
]

const NEW_TAG_CLASS = [
  'absolute bottom-full left-1/2 mb-1 -translate-x-1/2 rounded-full border-2 px-1.5 py-px',
  'text-[10px] font-black uppercase leading-none tracking-wide'
].join(' ')

const NEW_TAG_STYLE = {
  borderColor: 'var(--pixel-edge)',
  background: 'var(--sun)',
  color: 'var(--ink)'
}

// "New" over a thing bought today, with a few stars twinkling round it, for a few seconds each
// time the habitat shows it. With reduced motion the stars stay still.
const NewSparkle = () => {
  const box = useRef(null)
  const [on, setOn] = useState(true)

  useEffect(() => {
    const timer = window.setTimeout(() => setOn(false), SPARKLE_MS)
    if (quietMotion()) return () => window.clearTimeout(timer)

    const stars = [...box.current.querySelectorAll('[data-star]')]
    stars.forEach((star, index) => star.animate(TWINKLE, {
      duration: 900,
      delay: STARS[index].delay,
      iterations: 4,
      easing: 'ease-in-out',
      fill: 'both'
    }))

    return () => window.clearTimeout(timer)
  }, [])

  if (!on) return null

  return (
    <span ref={box} className='pointer-events-none absolute inset-0'>
      {STARS.map((star) => (
        <span
          key={star.left}
          data-star=''
          className='absolute text-base leading-none'
          style={{ left: star.left, top: star.top, color: 'var(--sun)' }}
        >
          ✦
        </span>
      ))}
      <span className={NEW_TAG_CLASS} style={NEW_TAG_STYLE}>New</span>
    </span>
  )
}

const Thing = ({ thing, px, order, sparkle, style }) => {
  const box = useDrop(order)
  const { scale, width } = sizeOf(thing, px)

  return (
    <span
      ref={box}
      data-thing={thing}
      className='absolute block origin-bottom leading-[0]'
      style={{ marginLeft: -width / 2, ...style }}
    >
      <HabitatThing thing={thing} scale={scale} />
      {sparkle && <NewSparkle />}
    </span>
  )
}

const isGround = (thing) => HABITAT_THINGS[thing]?.place === 'ground'
const isFront = (thing) => HABITAT_THINGS[thing]?.spot === 'front'

// The ground things dealt in turn to the strips under each row, so the first ones bought land
// near the top of the habitat and every strip stays short. A thing that fits in no strip, as
// `room` wide as a row of pets, gets a strip of its own after the last row.
const stripsOf = (things, rows, px, room) => {
  const strips = Array.from({ length: rows }, () => [])
  const widthOf = (thing) => sizeOf(thing, px).width
  const filled = (strip) => strip.reduce((sum, thing) => sum + widthOf(thing), 0)

  things.forEach((thing, index) => {
    const fits = (strip) => strip.length === 0 || filled(strip) + widthOf(thing) <= room
    const turn = strips.map((_, step) => strips[(index + step) % strips.length])
    const strip = turn.find(fits)

    if (strip) strip.push(thing)
    else strips.push([thing])
  })

  return strips
}

const standOf = (thing, px) => px * (isFront(thing) ? FRONT_LIFT : BACK_LIFT)

const stripHeightOf = (things, px) => {
  const tallest = Math.max(...things.map((thing) => sizeOf(thing, px).height + standOf(thing, px)))

  return tallest + px * STRIP_AIR
}

// One strip of things, a whole row wide, with even gaps between them. Back things stand a little
// higher and behind the front ones.
const Strip = ({ things, px, fresh, newToday, mirror }) => {
  const shown = mirror ? [...things].reverse() : things
  const lefts = leftsOf(shown.map((thing) => sizeOf(thing, px).width), mirror)

  return (
    <li
      aria-hidden='true'
      className='pointer-events-none relative col-span-full'
      style={{ height: stripHeightOf(things, px) }}
    >
      {shown.map((thing, index) => (
        <Thing
          key={thing}
          thing={thing}
          px={px}
          order={orderIn(fresh, thing)}
          sparkle={newToday.includes(thing)}
          style={{
            left: lefts[index],
            bottom: standOf(thing, px),
            zIndex: isFront(thing) ? 2 : 1
          }}
        />
      ))}
    </li>
  )
}

/**
 * The pets' grid with the ground things in strips between its rows.
 * @param {{ owned: string[], px: number, fresh?: string|string[]|null, newToday?: string[],
 *   paused?: boolean, className: string, children: any }} props children: the pet spots.
 *   fresh: the keys just bought, which drop in and get a visit. newToday: the keys bought today,
 *   which sparkle. paused: a sheet or card is up, so no pet goes to a thing. filler: draws
 *   scenery in the free cells at the end of the last row, given how many there are. cells: how
 *   many spots really show, as a spot can draw nothing
 */
export const ThingField = (props) => {
  const { owned, px, fresh = null, newToday = [], paused = false, className, children } = props
  const { filler = null, cells = null } = props
  const box = useRef(null)
  const columns = useColumns()
  const spots = Children.toArray(children)
  const rows = Math.max(1, Math.ceil(spots.length / columns))
  const strips = stripsOf(owned.filter(isGround), rows, px, tightSizeOf(px) * columns)
  const free = (columns - ((cells ?? spots.length) % columns)) % columns
  const fill = filler && free > 0 ? [filler(free)] : []

  const [aim = null] = [fresh ?? []].flat()

  useThingVisits(box, owned.length, paused, aim)

  const stripOf = (row) => (
    <Strip
      key={`things-${ row }`}
      things={strips[row]}
      px={px}
      fresh={fresh}
      newToday={newToday}
      mirror={row % 2 === 1}
    />
  )

  const items = spots.flatMap((spot, index) => {
    const row = Math.floor(index / columns)
    const isLast = index === spots.length - 1
    const rowEnds = (index + 1) % columns === 0 || isLast
    const after = isLast ? fill : []
    if (!rowEnds || strips[row].length === 0) return [spot, ...after]

    return [spot, ...after, stripOf(row)]
  })

  const extraRows = strips.slice(rows).map((_, index) => rows + index)

  return <ul ref={box} className={className}>{items}{extraRows.map(stripOf)}</ul>
}

const RAINBOW_SHARE = 0.85
const SKY_TOP = 2

// The rainbow is drawn as wide as fits, in whole screen pixels, up to twice the pets' grid.
const useWidth = () => {
  const box = useRef(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const node = box.current
    if (!node) return

    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(node)

    return () => observer.disconnect()
  }, [])

  return [box, width]
}

/**
 * The open sky above the field, `rows` grid pixels tall, or taller with the rainbow across it.
 * Its feet stand behind the grass hill.
 * @param {{ owned: string[], px: number, rows: number, fresh?: string|string[]|null,
 *   newToday?: string[] }} props
 */
export const SkyRoom = ({ owned, px, rows, fresh = null, newToday = [] }) => {
  const [box, width] = useWidth()
  const rainbow = owned.includes('rainbow') && width > 0
  const art = HABITAT_THINGS.rainbow
  const scale = Math.min(px * 2, Math.max(px, Math.floor((width * RAINBOW_SHARE) / art.width)))
  const tall = rainbow ? art.height * scale + px * SKY_TOP : 0

  return (
    <div ref={box} className='relative' style={{ height: Math.max(px * rows, tall) }}>
      {rainbow && (
        <span aria-hidden='true' className='pointer-events-none absolute inset-x-0 top-0'>
          <RainbowThing
            scale={scale}
            px={px}
            order={orderIn(fresh, 'rainbow')}
            sparkle={newToday.includes('rainbow')}
          />
        </span>
      )}
    </div>
  )
}

const RainbowThing = ({ scale, px, order, sparkle }) => {
  const box = useDrop(order)
  const width = HABITAT_THINGS.rainbow.width * scale

  return (
    <span
      ref={box}
      data-thing='rainbow'
      className='absolute left-1/2 block leading-[0]'
      style={{ top: px * SKY_TOP, marginLeft: -width / 2 }}
    >
      <HabitatThing thing='rainbow' scale={scale} />
      {sparkle && <NewSparkle />}
    </span>
  )
}
