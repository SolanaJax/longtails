'use client'

import { Children, cloneElement, useEffect, useRef, useState } from 'react'
import { travelFrames } from '@/app/components/pet/lib/travel'
import { HabitatThing } from '@/app/components/pet/HabitatThing'
import { HABITAT_THINGS } from '@/app/components/pet/habitatThings'
import { PondCell } from '@/app/components/habitat/Scenery'
import { Meadow, Verges } from '@/app/components/habitat/FarmScene'
import { lifeOf, ranchOf } from '@/app/components/habitat/ranch'
import { useWidthOf } from '@/app/components/habitat/sceneryParts'
import { useRoam } from '@/app/components/habitat/useRoam'
import { crossing, gaitOf, poseAt } from '@/app/components/pet/sprite/stride'
import { stepAt, stopSteps } from '@/app/components/pet/sprite/drive'
import { LIBRARY } from '@/app/components/pet/sprite/library'
import { footprintOf } from '@/app/components/pet/sprite/footprint'
import { drawnStateOf } from '@/app/lib/share/draw'
import { useDialogOpen } from '@/app/components/shell/useFocusTrap'
import { play } from '@/app/lib/sound'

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

const quietMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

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
  { transform: `translate(${ side * 12 }px, 2px)`, offset: 0.4 },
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
  { transform: 'translateY(0)' },
  { transform: 'translateY(4px)', offset: 0.15 },
  { transform: 'translateY(4px)', offset: 0.85 },
  { transform: 'translateY(0)' }
]

// Sat by the fire, swaying in its warmth.
const WARM_SIT = [
  { transform: 'translateY(4px)' },
  { transform: 'translate(-3px, 3px)', offset: 0.25 },
  { transform: 'translate(3px, 3px)', offset: 0.75 },
  { transform: 'translateY(4px)' }
]

// Little hops in the puddle.
const SPLASH = [
  { transform: 'translateY(0)' },
  { transform: 'translateY(-12px)', offset: 0.35 },
  { transform: 'translateY(2px)', offset: 0.6 },
  { transform: 'translateY(0)' }
]

const RIDE = [
  { transform: 'translateX(0)' },
  { transform: 'translate(8px, -2px)', offset: 0.3 },
  { transform: 'translate(-8px, -2px)', offset: 0.75 },
  { transform: 'translateX(0)' }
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

// Where the pet's picture has to move so its feet land on `spot` (screen pixels).
const offsetTo = (pet, spot) => {
  const box = pet.getBoundingClientRect()

  return {
    x: Math.round(spot.x - (box.left + box.width / 2)),
    y: Math.round(spot.y - (box.top + box.height * FEET))
  }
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

const walk = async (pet, run, from, to) => {
  const size = pet.querySelector('.pet-art').offsetWidth
  const { performer, stage } = pet.querySelector('[data-performer]').dataset
  const length = distance(from, to) / Math.floor(size / 44)
  if (!length) return

  const gait = gaitOf(performer, stage, 20, length > 52)
  const pace = crossing(gait, length)
  const steps = pace.duration / pace.interval
  const path = Array.from({ length: steps + 1 }, (_, index) => {
    const { cells } = poseAt(pace, index * pace.interval)
    const share = cells / length
    const x = Math.round(from.x + (to.x - from.x) * share)
    const y = Math.round(from.y + (to.y - from.y) * share)

    return { transform: `translate(${ x }px, ${ y }px)`, easing: 'step-end' }
  })

  const frames = to.size ? climbingFrames(path, from, to) : path
  let frame = 0
  const next = () => {
    stepAt(pet, frame, to.x < from.x, pace.action)
    frame += 1
  }

  next()
  const timer = setInterval(next, pace.interval)
  try {
    await run(pet, frames, { duration: pace.duration })
  } finally {
    clearInterval(timer)
    stopSteps(pet)
  }
}

// A move played where the pet stands: every frame moved by its offset.
const movedTo = (at, frames) => frames.map((frame) => ({
  ...frame,
  transform: `translate(${ at.x }px, ${ at.y }px) ${ frame.transform ?? '' }`
}))

const HOME = { x: 0, y: 0 }

const CROUCH = [{ transform: 'translateY(0)' }, { transform: 'translateY(3px)' }]

// Where a pet's feet go at a stop: a cut pet sinks behind the sill until only its top shows.
const stopSpotOf = (thing, pet, { x, y, size, cut = FEET }) => {
  const box = thing.getBoundingClientRect()
  const petBox = pet.getBoundingClientRect()
  const sunk = (FEET - cut) * petBox.height * size

  return { x: box.left + box.width * x, y: box.top + box.height * y + sunk }
}

const clipOf = (cut) => `inset(0 0 ${ cut ? (1 - cut) * 100 : 0 }% 0)`

const climbingFrames = (path, from, to) => path.map((frame, index) => {
  const part = index / (path.length - 1)
  const stop = part < 0.5 ? from : to

  return {
    ...frame,
    transform: frame.transform,
    clipPath: clipOf(stop.cut)
  }
})

// A move played at a stop, the pet as big and as cut as it is there.
const atStop = (stop, frames) => frames.map((frame) => {
  const there = `translate(${ stop.x }px, ${ stop.y }px)`

  return {
    ...frame,
    transform: `${ there } ${ frame.transform ?? '' }`,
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

  const climb = (from, to) => () => walk(pet, run, from, to)

  const ups = stops.slice(1).map((stop, index) => climb(stops[index], stop))
  const downs = stops.slice(1).map((stop, index) => climb(stop, stops[index])).reverse()

  const sit = async () => {
    const moves = [run(pet, atStop(seat, use.pet()), timing)]
    if (use.thing) moves.push(run(thing, use.thing(), timing))

    await Promise.all(moves)
    if (use.heart) popHeart(pet)
  }

  return [
    () => walk(pet, run, HOME, foot),
    ...ups,
    sit,
    ...downs,
    () => walk(pet, run, foot, HOME)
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

    const down = travelFrames(top, end, 650)

    return [
      () => walk(pet, run, HOME, base),
      () => walk(pet, run, base, top),
      () => run(pet, movedTo(top, CROUCH), { duration: 300 }),
      () => run(pet, down, { duration: 650, easing: 'linear' }),
      () => {
        popHeart(pet)

        return walk(pet, run, end, HOME)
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

    return walk(pet, run, there, HOME)
  }

  return [
    () => walk(pet, run, HOME, there),
    useIt,
    after
  ]
}

const BUSY_CHECK_MS = 200

// One pet walks to a thing, uses it for a few seconds and walks back. It stops at once, back in
// its place, when `isBusy()` turns true. Resolves when it is over either way.
const visit = async ({ thing, pet, field, isBusy }) => {
  const use = USES[thing.dataset.thing]
  if (!use) return

  const playing = []
  let stopped = false

  const run = (node, frames, options) => {
    const poses = node === pet && !frames[0].easing
    const path = poses ? frames.map((frame) => ({ ...frame, easing: 'step-end' })) : frames
    const easing = node === pet ? 'linear' : 'ease-in-out'
    const animation = node.animate(path, { easing, fill: 'forwards', ...options })
    playing.push(animation)

    return animation.finished
  }

  const stop = () => {
    stopped = true
    playing.forEach((animation) => animation.cancel())
  }

  const watch = window.setInterval(() => {
    if (!pet.isConnected || isBusy()) stop()
  }, BUSY_CHECK_MS)

  const depth = Number(pet.parentElement.style.getPropertyValue('--depth'))
  pet.style.transformOrigin = '50% 90%'
  pet.dataset.visiting = ''
  const follow = setInterval(() => {
    const shift = new DOMMatrixReadOnly(getComputedStyle(pet).transform)
    pet.style.zIndex = String(Math.round(depth + shift.m42 + 1))
  }, 65)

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
    clearInterval(follow)
    pet.style.zIndex = ''
    pet.style.transformOrigin = ''
    delete pet.dataset.visiting
  }
}

const FIRST_VISIT_MS = 5000
const VISIT_EVERY_MS = 14000

const isDialogOpen = () => Boolean(document.querySelector('[role="dialog"]'))

// The pet drawn closest to a thing, among the pets in this field.
const nearestPetIn = (box, thing) => {
  const here = centreOf(thing)
  const awake = (pet) => !pet.matches(':active, :focus-visible, [data-roaming], [data-arriving]') &&
    !pet.hasAttribute('data-watching') && pet.querySelector('[data-performer]') && isOnScreen(pet)

  const query = '.ranch-resident:not([data-grounded]) .pet-spot'
  const pets = [...box.querySelectorAll(query)].filter(awake)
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
    const isBusy = () => pausedRef.current || document.hidden || isDialogOpen() || quietMotion()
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

  pet.animate(HOP, { duration: 650, easing: 'steps(12, end)' })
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
const residentOf = (child, index) => {
  const { bubble, life, state, stray, visitor, wear, walkIn } = child.props
  const guest = stray?.state ?? (visitor?.pet ? drawnStateOf(visitor.pet) : null)
  const pet = state ?? guest ?? {}
  const behavior = life ?? lifeOf(pet)
  const footprint = footprintOf(pet, wear)
  const due = index * 480 + (behavior.action === 'bound' ? 0 : 1600)

  const resident = Boolean(state)
  const enter = Boolean(stray || walkIn)

  return {
    ...behavior, resident, enter, footprint, stage: pet.stage, speaks: Boolean(bubble),
    due, index, key: child.key
  }
}

const DRESSED_SEAT = { speaks: true, footprint: { height: 40 } }

const fieldSpace = (residents, toys) => {
  const height = (width) => `${ ranchOf({ width, residents, toys }).height }px`

  return {
    '--narrow': height(320),
    '--phone': height(390),
    '--tablet': height(600),
    '--four': height(678),
    '--open': height(872)
  }
}

const WarmSheets = ({ residents }) => {
  const kinds = new Set(residents.map((resident) => resident.footprint.kind))

  return [...kinds].map((kind) => {
    const Sheet = LIBRARY[kind]

    return <Sheet key={kind} preload />
  })
}

export const ThingField = ({
  owned, px, gift, fresh = null, newToday = [], paused, children
}) => {
  const [box, measured] = useWidthOf()
  const width = Math.round(measured)
  const spots = Children.toArray(children)
  const residents = spots.map(residentOf)
  const scale = width < 600 ? 2 : Math.min(3, px)
  const toys = owned.filter(isGround).map((thing) => ({ thing, ...sizeOf(thing, scale) }))

  // Speech and age arrive after the wallet. Reserve a dressed adult seat for each,
  // including the stray, and use the measured drawing only for taps and clearance.
  const stray = spots.some((child) => child.props.stray)
  const seats = Array(residents.length + Number(!stray)).fill(DRESSED_SEAT)

  const plan = ranchOf({ width, residents: seats, toys })
  const { height, things, lanes } = plan
  const stops = [...plan.stops, ...lanes]
  const homes = plan.homes.slice(0, residents.length).map((home, index) => ({
    ...home,
    ...residents[index],
    tall: residents[index].footprint.height * home.size / 44,
    reach: residents[index].footprint.radius * home.size / 44
  }))

  const aim = Array.isArray(fresh) ? fresh[0] : fresh
  const clearing = lanes.length ? null : stops.find((stop) => stop.action === 'visit')
  const park = clearing ? `${ clearing.x }px` : homes.length === 1 ? '30%' : '50%'
  const serve = clearing?.y ?? lanes[0]?.y ?? height - 19

  const dialog = useDialogOpen()
  const resting = paused || dialog

  useThingVisits(box, owned.length, resting, aim)
  useRoam(box, { width, height, homes, stops, gift, ready: Boolean(measured) }, resting)

  return (
    <ul
      ref={box}
      className='ranch-ground'
      data-paused={resting ? '' : undefined}
      style={width ? { height } : fieldSpace(seats, toys)}
    >
      <Meadow />
      {!width && <WarmSheets residents={residents} />}
      <li
        className='farm-serve'
        style={{ '--serve': `${ serve }px`, '--park': park }}
      >
        <button type='button' className='farm-ball' aria-label='Toss a ball for the pets'>
          <HabitatThing thing='ball' scale={3} />
        </button>
      </li>
      {width >= 790 && !things.length && homes.length < 3 && (
        <PondCell y={height - 44} px={4} />
      )}
      <Verges width={width} height={height} homes={homes} stops={stops} />
      {things.map(({ thing, x, y, height: tall }) => (
        <li key={thing} aria-hidden='true' className='pointer-events-none'>
          <Thing
            thing={thing}
            px={scale}
            order={orderIn(fresh, thing)}
            sparkle={newToday.includes(thing)}
            style={{ left: x, top: y - tall, zIndex: y }}
          />
        </li>
      ))}
      {width > 0 && spots.map((child, index) => {
        const { x, y, size, action, walks, reach, tall } = homes[index]
        const room = width < 600 ? Math.min(108, Math.floor(width / 2) - 5) : 146

        return (
          <li
            key={child.key}
            className='ranch-resident'
            data-action={action}
            data-grounded={!walks ? '' : undefined}
            style={{
              left: x - room / 2,
              top: y - size,
              '--reach': `${ reach }px`,
              '--tall': `${ tall }px`,
              '--size': `${ size }px`,
              '--tag-space': `${ room }px`,
              '--depth': y
            }}
          >
            {cloneElement(child, { size })}
          </li>
        )
      })}
    </ul>
  )
}

const RAINBOW_SHARE = 0.48
const SKY_TOP = 2

/**
 * The open sky above the field, `rows` grid pixels tall, or taller with the rainbow across it.
 * Its feet stand behind the grass hill.
 * @param {{ owned: string[], px: number, rows: number, fresh?: string|string[]|null,
 *   newToday?: string[] }} props
 */
export const SkyRoom = ({ owned, px, rows, fresh = null, newToday = [] }) => {
  const [box, width] = useWidthOf()
  const rainbow = owned.includes('rainbow') && width > 0
  const art = HABITAT_THINGS.rainbow
  const scale = Math.min(px * 2, Math.max(px, Math.floor((width * RAINBOW_SHARE) / art.width)))

  return (
    <div ref={box} className='relative' style={{ height: px * rows }}>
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
