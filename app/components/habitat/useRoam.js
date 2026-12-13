import { useLayoutEffect, useRef } from 'react'
import { crossing, gaitOf, poseAt } from '@/app/components/pet/sprite/stride'
import { play } from '@/app/lib/sound'
import {
  arrivalOf, arrivalOrder, chaseOf, feetAt, followOf, routeOf, tripOf
} from '@/app/components/habitat/ranch'
import { showPose, stepAt, stopSteps } from '@/app/components/pet/sprite/drive'

const fieldBottom = () => {
  const padding = getComputedStyle(document.documentElement).scrollPaddingBottom

  return window.innerHeight - (Number.parseFloat(padding) || 0)
}

const fixed = (actor) => actor.matches(':active, [data-visiting], [data-patted]')

const selected = (actor) => actor.matches(':focus-visible') ||
  (window.matchMedia('(hover: hover)').matches && actor.matches(':hover'))

const face = (actor, west) => actor.toggleAttribute('data-west', west)

const settle = ({ actor, home }, field) => {
  stopSteps(actor)
  delete actor.dataset.beat
  delete actor.dataset.bound
  delete actor.dataset.roaming
  delete actor.dataset.arriving
  delete actor.dataset.between
  delete actor.dataset.turn
  delete actor.dataset.rest
  actor.style.removeProperty('--offset')
  actor.style.removeProperty('--sill')
  actor.style.translate = ''
  actor.style.zIndex = ''
  if (home.walks && home.pose !== 'sit') {
    actor.dataset.stance = home.pose
    face(actor, home.x > field.width / 2)
  } else {
    delete actor.dataset.stance
  }
}

const FRONT_MS = 100
const EXIT_MS = FRONT_MS * 8
const INITIAL_VISIT = 4000
const REST = 2350
const TURN = 240
const LAND = 120
const SEATED = 'seated'
const REST_POSES = { shade: 'sleep', hay: 'chew', drink: 'chew', catch: 'happy', jar: 'happy' }

const paceOf = (home, route, fast) => {
  const kind = home.footprint.kind
  const gait = gaitOf(kind, home.stage, home.speed, fast)

  return crossing(gait, route.length / (home.size / 44))
}

const place = (trip, at) => {
  const { actor, home } = trip
  const x = at.x - home.x
  const y = at.y - home.y

  actor.style.translate = `${ x }px ${ y }px`
  actor.style.zIndex = String(Math.max(1, at.y))
}

const stride = (trip, route, elapsed, west, back = false) => {
  const { actor, home, pace } = trip
  const { frame, cells } = poseAt(pace, elapsed)
  if (trip.frame === frame && trip.back === back && !actor.dataset.turn) return

  trip.frame = frame
  trip.back = back
  const distance = cells * home.size / 44
  const at = feetAt(route, back ? route.length - distance : distance)
  trip.position = at
  place(trip, at)
  delete actor.dataset.turn
  actor.dataset.beat = String(frame)
  actor.toggleAttribute('data-bound', pace.bound)
  stepAt(actor, frame, west, pace.action)
}

export const apronClear = (last) => {
  if (!last || !last.actor.hasAttribute('data-arriving')) return true
  if (last.time < EXIT_MS || !last.position) return false

  const { x, y } = last.position
  const size = last.home.size
  const away = Math.max(Math.abs(x - last.door), Math.abs(y - size))

  return away >= size * 0.62
}

const canAdvance = (trip, visit) => {
  if (!trip.arrival || trip.guest || trip.started) return true
  if (!apronClear(visit.lastExit)) return false

  trip.started = true
  visit.lastExit = trip

  return true
}

const land = (trip, destination, west) => {
  place(trip, destination)
  delete trip.actor.dataset.beat
  showPose(trip.actor, 'land', west)
}

const arrive = (trip) => {
  const { actor, home, door, path, west, time, pace, guest } = trip
  const elapsed = time - (guest ? TURN : EXIT_MS)
  if (guest && elapsed < 0) {
    actor.dataset.arriving = 'guest'
    place(trip, feetAt(path, 0))
    showPose(actor, 'turn')
  } else if (elapsed < 0) {
    const frame = Math.floor(time / FRONT_MS)
    const y = Math.round(home.size * (8 + 4.5 * frame) / 44)
    actor.dataset.arriving = 'out'
    actor.style.setProperty('--sill', `${ home.size - y }px`)
    actor.style.setProperty('--offset', '0px')
    actor.toggleAttribute('data-between', true)
    place(trip, { x: door, y })
    stepAt(actor, frame, false, 'door')
  } else if (elapsed < pace.duration) {
    if (!guest && actor.hasAttribute('data-between')) {
      actor.removeAttribute('data-between')
      actor.style.setProperty('--sill', '0px')
    }
    stride(trip, path, elapsed, west)
  } else {
    land(trip, home, west)
  }

  return elapsed >= pace.duration + LAND
}

const turn = (actor, time, west) => {
  delete actor.dataset.beat
  delete actor.dataset.gait
  const ready = time >= TURN / 2
  actor.dataset.turn = ready ? 'rise' : 'face'
  showPose(actor, ready ? 'land' : 'turn', ready && west)
}

const restAt = ({ actor, target, time, pace, home }) => {
  const west = target.x < home.x
  if (time < TURN + pace.duration + LAND) {
    land({ actor, home }, target, west)
    return
  }
  if (actor.dataset.rest) return

  stopSteps(actor)
  const chase = target.action === 'catch' || target.action === 'look'
  face(actor, chase ? west : target.action === 'drink' || (target.action === 'visit' && !west))
  actor.dataset.stance = target.action === 'shade' ? 'loaf' : 'stand'
  actor.dataset.rest = target.action
  showPose(actor, REST_POSES[target.action] ?? null, actor.hasAttribute('data-west'))

  if (target.action === 'catch') play('catch')
  if (target.action === 'drink') play('splash')
}

const travel = (trip) => {
  const { actor, route, time, pace, target, home } = trip
  const west = target.x < home.x
  const stop = TURN + pace.duration
  const depart = stop + REST
  const back = depart + TURN
  const finish = back + pace.duration

  if (time < TURN) {
    turn(actor, time, west)
  } else if (time < stop) {
    stride(trip, route, time - TURN, west)
  } else if (time < depart) {
    restAt(trip)
  } else if (time < back) {
    delete actor.dataset.rest
    turn(actor, time - depart, !west)
  } else if (time < finish) {
    stride(trip, route, time - back, !west, true)
  } else if (time < finish + LAND) {
    land(trip, home, !west)
  } else {
    showPose(actor, 'turn')
  }

  return time >= finish + TURN
}

const fromBarn = (home, actor, field) => {
  const route = arrivalOf(home, field.width)
  const pace = paceOf(home, route.path, true)
  actor.dataset.arriving = 'waiting'

  return { actor, home, ...route, time: 0, pace, arrival: true, width: field.width }
}

const guestTrip = (home, actor, width, homes) => {
  const near = (other) => other !== home && Math.abs(other.y - home.y) < home.size + 65
  const gap = (other) => Math.abs(home.x - other.x) - home.size - 12
  const room = (sign, edge) => {
    const inPath = (other) => near(other) && (other.x - home.x) * sign > 0
    const ahead = homes.filter(inPath)

    return Math.max(0, Math.min(edge, ...ahead.map(gap)))
  }

  const left = room(-1, home.x + home.size / 2)
  const right = room(1, width - home.x + home.size / 2)
  const west = right > left
  const from = { x: home.x + (west ? right : -left), y: home.y }
  const path = routeOf(from, home, 0)
  actor.dataset.arriving = 'waiting'

  const pace = paceOf(home, path, path.length > 3 * home.size)

  return { actor, home, path, west, time: 0, pace, guest: true, arrival: true, width }
}

const excursion = (actor, home, { target, route }) => {
  const pace = paceOf(home, route, target.action === 'catch')
  delete actor.dataset.watching
  actor.dataset.roaming = ''

  return { actor, home, route, target, time: 0, pace }
}

export const moveTrip = (trip, home, width = trip.width) => {
  const resized = trip.width !== width
  trip.width = width
  const dx = home.x - trip.home.x
  const dy = home.y - trip.home.y
  trip.home = home
  if (!dx && !dy && !resized) return

  delete trip.frame

  if (trip.arrival) {
    if (trip.guest) {
      const start = trip.path.legs[0].from
      trip.path = routeOf({ x: start.x, y: home.y }, home, 0)
    } else {
      Object.assign(trip, arrivalOf(home, width))
    }
    if (trip.pace) trip.pace = paceOf(home, trip.path, !trip.guest)
    return
  }

  const shift = (point) => ({ ...point, x: point.x + dx, y: point.y + dy })
  if (trip.target) trip.target = shift(trip.target)
  trip.route.legs = trip.route.legs.map((leg) => ({ ...leg, from: shift(leg.from) }))
}

export const resumeTrip = (trip, actor, home, width, previousWidth) => {
  if (!trip || !home.walks || actor !== trip.actor) return false
  if (!trip.arrival && width !== previousWidth) return false

  moveTrip(trip, home, width)

  return true
}

const start = (box, field, visit) => {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const people = [...box.querySelectorAll('.ranch-resident')]
  const actors = people.map((node) => node.querySelector('.pet-spot'))
  const watch = new IntersectionObserver((entries) => {
    for (const entry of entries) entry.target.toggleAttribute('data-out', !entry.isIntersecting)
  })

  people.forEach((node) => watch.observe(node))

  const trips = new Map()
  const small = field.width < 600
  const ball = box.querySelector('.farm-ball')
  const limit = small ? 1 : field.width >= 850 ? 3 : 2
  const top = box.getBoundingClientRect().top
  const bottom = fieldBottom()

  // Keep the arrival clock across streamed wallet updates and the stray joining the field.
  for (const home of arrivalOrder(field)) {
    const actor = actors[home.index]
    if (!actor) continue
    const saved = visit.homes?.get(home.key)
    if (saved) home.due = saved.due
    const trip = visit.trips?.get(saved)
    if (resumeTrip(trip, actor, home, field.width, visit.width)) {
      trips.set(home, trip)
      continue
    }
    const previous = trip ? SEATED : visit.arrivals.get(home.key)
    const visible = home.y - home.size + top < bottom && top + home.y > 0
    const eligible = home.walks && !motion.matches && previous !== SEATED
    if (eligible && home.enter) {
      if (!visible) people[home.index].toggleAttribute('data-out', true)
      const guest = guestTrip(home, actor, field.width, field.homes)
      trips.set(home, guest)
    } else if (eligible && home.resident && visible && visit.time < INITIAL_VISIT) {
      trips.set(home, fromBarn(home, actor, field))
    } else {
      visit.arrivals.set(home.key, SEATED)
      settle({ actor, home }, field)
    }
  }

  let next = visit.next ?? 1800
  let last = performance.now()
  let timer = 0
  let raf = 0

  const ready = (home, i) => home.walks && !trips.has(home) &&
    !people[i].hasAttribute('data-out') && actors[i]?.querySelector('[data-performer]') &&
    !fixed(actors[i]) && !selected(actors[i])

  const available = (home, i) => ready(home, i) && home.due <= visit.time
  let request = visit.request ?? null
  let winner = visit.winner ?? null

  const lookAway = () => {
    visit.watchingUntil = 0
    for (const home of field.homes) {
      const actor = actors[home.index]
      if (!actor?.hasAttribute('data-watching')) continue
      delete actor.dataset.watching
      if (!fixed(actor)) settle({ actor, home }, field)
    }
  }

  const watchBall = (spot) => {
    if (visit.watchingUntil) lookAway()

    visit.watchingUntil = visit.time + 1400
    for (const pet of field.homes.filter(ready)) {
      if (Math.abs(pet.y - spot.y) > 260) continue
      const watcher = actors[pet.index]
      watcher.dataset.stance = 'stand'
      watcher.dataset.watching = ''
      face(watcher, pet.x > spot.x)
      showPose(watcher, null, pet.x > spot.x)
    }
  }

  const throwBall = (event) => {
    if (!ball || box.hasAttribute('data-paused')) return
    if (event.target.closest('.pet-spot, [data-thing], [data-pond]')) return

    const rect = box.getBoundingClientRect()
    const serve = event.target.closest('.farm-ball')
    const x = serve ? field.width * (visit.turn % 2 ? 0.37 : 0.63) : event.clientX - rect.x
    const y = serve ? ball.offsetTop : event.clientY - rect.top
    const point = {
      x: Math.max(23, Math.min(field.width - 23, Math.round(x))),
      y: Math.max(23, Math.min(field.height - 23, Math.round(y)))
    }

    play('bounce')
    if (!winner) {
      if (!motion.matches) watchBall(point)
      ball.style.left = `${ point.x }px`
      ball.style.top = `${ point.y }px`
    }

    if (!motion.matches) request = point
  }

  const chase = () => {
    const busy = [...trips.values()]
    const taken = busy.filter((trip) => trip.target)
    if (box.querySelector('[data-visiting]')) return

    const pets = field.homes.filter(ready)
    const run = chaseOf(request, pets, field, taken)
    if (!run && taken.length) {
      const trip = taken.find((item) => item.time < TURN + item.pace.duration)
      if (trip) {
        const { target, home } = trip
        const reach = Math.sign(target.x - home.x) * Math.round(home.size * 0.4)
        trip.target = { ...target, action: 'catch' }
        winner = trip
        request = null
        ball.style.left = `${ target.x + reach }px`
        ball.style.top = `${ target.y - 22 }px`
        ball.dataset.toss = String(visit.turn % 2)
      }
      return
    }

    const spot = run?.spot ?? request
    request = null
    visit.turn += 1
    ball.style.left = `${ spot.x }px`
    ball.style.top = `${ spot.y }px`
    ball.dataset.toss = String(visit.turn % 2)
    if (!run) return

    const home = run.home
    const actor = actors[home.index]
    winner = excursion(actor, home, run)
    trips.set(home, winner)
    const second = followOf(run, pets, field, taken)
    if (second) {
      const follower = excursion(actors[second.home.index], second.home, second)
      trips.set(second.home, follower)
    }
  }

  const finish = () => {
    winner = null
    if (ball) {
      delete ball.dataset.toss
      ball.style.left = ''
      ball.style.top = ''
    }
  }

  if (winner && !trips.has(winner.home)) finish()
  box.addEventListener('click', throwBall)

  const begin = () => {
    const occupied = [...trips.values()].filter((trip) => trip.target)
    const leaving = (trip) => trip.arrival && !trip.guest
    if ([...trips.values()].some(leaving)) return
    if (occupied.length >= limit || box.querySelector('[data-visiting]')) return

    const busy = new Set(occupied.map((trip) => trip.home.row))
    const options = field.homes.filter(available).sort((a, b) => a.due - b.due)
    const bounds = box.getBoundingClientRect()
    const limitY = fieldBottom() - (small ? 46 : 36)
    const seen = (stop) => stop.y + bounds.top > 95 && stop.y + bounds.top < limitY
    const stops = field.stops.filter(seen)
    const gift = field.gift && !visit.greeted && bounds.top >= 60 && seen({ y: 62 })
    const choices = { ...field, stops, gift }

    for (const home of options) {
      if (busy.has(home.row)) continue

      const path = tripOf(home, choices, occupied, visit.turn)
      if (!path) continue

      const actor = actors[home.index]
      trips.set(home, excursion(actor, home, path))
      if (path.target.action === 'jar') visit.greeted = true
      visit.turn += 1
      home.due = visit.time + home.rest
      break
    }
  }

  const tick = () => {
    const now = performance.now()
    const delta = Math.min(raf ? 66 : 150, now - last)
    raf = 0
    last = now
    if (visit.watchingUntil && (motion.matches || visit.time >= visit.watchingUntil)) lookAway()
    if (motion.matches) request = null
    if (!motion.matches) {
      visit.time += delta
      if (request && !winner) chase()
      if (!request && !winner && visit.time >= next) {
        begin()
        next = visit.time + (small ? 720 : 1030)
      }
    }

    for (const [home, trip] of trips) {
      const hidden = people[home.index].hasAttribute('data-out')
      const focused = trip.actor.matches(':focus-visible')
      if (hidden && trip.guest && !trip.time && !motion.matches && !focused) continue
      if (!motion.matches && !hidden && !focused) {
        if (fixed(trip.actor)) continue
        if (!trip.actor.querySelector('[data-performer]')) continue

        if (!canAdvance(trip, visit)) continue

        if (trip.running) trip.time += delta
        trip.running = true
        const done = trip.arrival ? arrive(trip) : travel(trip)
        if (!done) continue
      }

      if (trip.arrival) visit.arrivals.set(home.key, SEATED)
      else home.due = visit.time + home.rest
      if (trip === winner) finish()
      settle(trip, field)
      trips.delete(home)
    }

    if (visit.lastExit && !trips.has(visit.lastExit.home)) visit.lastExit = null
    const active = (trip) => !trip.guest || trip.time > 0
    const moving = [...trips.values()].some(active)
    if (motion.matches) return

    if (moving) raf = requestAnimationFrame(tick)
    else timer = setTimeout(tick, 150)
  }

  const sync = () => {
    clearTimeout(timer)
    cancelAnimationFrame(raf)
    if (document.hidden || box.hasAttribute('data-paused')) return

    last = performance.now()
    tick()
  }

  visit.sync = sync
  document.addEventListener('visibilitychange', sync)
  motion.addEventListener('change', sync)
  sync()

  return () => {
    clearTimeout(timer)
    cancelAnimationFrame(raf)
    document.removeEventListener('visibilitychange', sync)
    motion.removeEventListener('change', sync)
    box.removeEventListener('click', throwBall)
    watch.disconnect()

    // Keep clocks and routes by React key across streaming updates and changes in speech.
    const homes = new Map(field.homes.map((home) => [home.key, home]))
    Object.assign(visit, { homes, trips, next, winner, request, width: field.width, sync: null })
  }
}

export const useRoam = (box, field, paused) => {
  const visit = useRef({ time: 0, arrivals: new Map(), turn: 0 })
  const track = JSON.stringify(field)

  useLayoutEffect(() => {
    const plan = JSON.parse(track)
    if (!plan.ready) return

    return start(box.current, plan, visit.current)
  }, [box, track])

  useLayoutEffect(() => {
    visit.current.sync?.()
  }, [paused])
}
