const clamp = (n, low, high) => Math.min(high, Math.max(low, n))

const SKY_GAP = 29
const TAG_SPACE = 69
const ROW_JITTER = 13
const PHONE_BUBBLE = 54
const DESKTOP_BUBBLE = 51
const COMPACT_FRONT = 126
const FIRST_STOP = 86
const CENTRE_LANE = 90
const BANK_GAP = 50
const DESKTOP_GAP = 146
const WIDE_ROW = 4
const COMPACT_ROWS = 4

const WAVES = [0, -21, 13, -8, 24, -12, 8, 19, -16]
const LEANS = [-2, 6, -6, 2, -4, 5, 0]
const POSES = ['sit', 'stand', 'sit', 'loaf', 'stand', 'sit', 'loaf']

// Reserve the painted part of the bank and grove, plus the widest painted half-body.
// The matching crop lives on .ranch-grass. Transparent columns do not need a gutter.
const edgeOf = (width) => {
  if (width < 375) return 68
  if (width < 384) return 78
  if (width < 600) return 84
  if (width < 800) return 120

  return 144
}

const placesOf = (width, row, count, size, margin) => {
  const space = width - 2 * margin
  const gap = width < 600 ? 108 : Math.max(DESKTOP_GAP, size + 12)
  const slots = clamp(Math.floor(space / gap) + 1, 2, 6)
  const span = space / (slots - 1)
  const lean = clamp((span - gap) / 12, 0, 1)
  const sites = Array.from({ length: slots }, (_, i) => {
    const shift = LEANS[(row * 2 + i) % LEANS.length] * lean

    return Math.round(clamp(margin + i * span + shift, margin, width - margin))
  })

  if (count === WIDE_ROW && slots === WIDE_ROW + 1 && space >= WIDE_ROW * gap + CENTRE_LANE) {
    const right = width - margin
    return {
      sites: [margin, margin + gap, right - gap, right],
      open: [margin + 2 * gap, right - 2 * gap]
    }
  }

  const open = []
  if (count === 1) {
    const center = Math.floor(sites.length / 2)
    const x = sites.splice(center, 1)[0]
    const home = row || sites.length === 1 ? x : Math.round(width / 2)

    return { sites: [home], open: sites }
  }

  // Keep the banks inhabited. Leave a different gap for a visit on each bend.
  while (sites.length > count) {
    const gaps = sites.length - 2
    const index = 1 + (row + open.length * 2) % gaps
    open.push(sites.splice(index, 1)[0])
  }

  return { sites, open }
}

const stopAt = (x, y, width, row) => {
  if (x < width * 0.25) return { x, y, action: 'drink' }
  if (x > width * 0.75) return { x, y, action: row % 3 ? 'shade' : 'hay' }

  return { x, y, action: 'visit' }
}

export const ranchOf = ({ width, residents, toys }) => {
  const small = width < 600
  const many = residents.length

  const unit = small ? 2 : 3
  const size = 44 * unit
  const margin = edgeOf(width)
  const space = width - 2 * margin
  const capacity = small ? 2 : clamp(Math.floor(space / DESKTOP_GAP) + 1, 2, WIDE_ROW)
  const narrow = width < 352
  const rows = Math.ceil(many / (narrow ? 1.5 : capacity))
  const homes = []
  const stops = []
  const lanes = []
  const things = []
  const perRow = Math.max(1, Math.floor(width / (small ? 132 : 188)))
  const batch = Math.min(perRow, Math.ceil(toys.length / Math.max(1, rows)))
  let y = 0

  const addToys = (count) => {
    const items = toys.slice(things.length, things.length + count)
    if (!items.length) return

    const start = things.length
    y += Math.max(...items.map((item) => item.height)) + 53

    items.forEach((item, index) => {
      const part = items.length === 1 ? (start % 2 ? 0.7 : 0.31) : (index + 0.5) / items.length
      things.push({ ...item, x: Math.round(width * part), y: y - (index % 2) * 12 })
    })

    y -= 14
  }

  for (let row = 0; row < rows; row += 1) {
    if (homes.length === many) break
    const offset = homes.length
    const short = capacity === 4 && row % 2 && many - offset < (rows - row) * capacity
    const count = narrow && row % 2 === 0 ? 1 : short ? 3 : capacity
    const group = residents.slice(offset, offset + count)
    const { sites, open } = placesOf(width, row, group.length, size, margin)
    const room = group.some((pet) => pet.speaks) ? (small ? PHONE_BUBBLE : DESKTOP_BUBBLE) : 0
    const clearance = row ? TAG_SPACE : 0
    const tallest = Math.max(...group.map(({ footprint }) => (footprint?.height ?? 44) * unit))
    const base = y + tallest + room + clearance + (row ? ROW_JITTER : SKY_GAP)
    const first = homes.length

    if (narrow && group.length === 1) {
      sites[0] = margin
      open[0] = width - margin
    }

    const staggered = narrow && row === 1 && group[0].footprint?.height < 44
    if (staggered) sites.reverse()

    sites.forEach((x, order) => {
      const i = offset + order
      const lift = WAVES[(i + 2 * row) % WAVES.length]
      const close = homes.slice(0, first).filter((h) => Math.abs(h.x - x) < (small ? 108 : 146))
      const floor = Math.max(0, ...close.map((h) => h.y))
      const { footprint, speaks } = group[order]
      const reach = (footprint?.radius ?? 22) * unit
      const tall = (footprint?.height ?? 44) * unit
      const headroom = speaks || !small ? room : 0
      const least = floor + tall + (floor ? clearance : SKY_GAP) + headroom
      const front = narrow && i < 2 && tall < size
      const regular = row ? Math.max(least, base + lift) : least + Math.max(0, lift)
      const foot = front ? COMPACT_FRONT : regular
      const pose = POSES[i % POSES.length]
      homes.push({ x, y: foot, size, pose, row, reach, tall })
    })

    for (const x of open) {
      const stop = narrow && !row ? FIRST_STOP : base
      stops.push(stopAt(x, stop, width, row))
    }
    y = Math.max(...homes.slice(first).map((h) => h.y))
    const laneAfter = small ? Number(narrow) : 1
    const compact = !small && space >= WIDE_ROW * DESKTOP_GAP && rows <= COMPACT_ROWS
    if (!compact && row % 2 === laneAfter && row + 1 < rows) {
      y += size + BANK_GAP
      lanes.push({ x: margin, y, action: 'drink' })
      lanes.push({ x: width - margin, y, action: row % 4 > 1 ? 'shade' : 'hay' })
    }
    addToys(batch)
  }

  while (things.length < toys.length) addToys(perRow)

  const height = Math.max(y + 96, Math.round(width * 0.46), 254)
  if (rows === 1 && !things.length) {
    const shift = Math.round((height - y - 70) * 0.45)
    for (const home of [...homes, ...stops]) home.y += shift
  }

  return { homes, things, stops, lanes, height, size }
}

export const lifeOf = (state, wants = false) => {
  const { mood, energy, health, conditions = [] } = state
  const stuck = conditions.includes('stuck')
  const asleep = conditions.includes('asleep')
  const weak = Number.isFinite(health) && health < 40
  const gloomy = weak || mood === 'sad' || mood === 'devastated'
  const lively = !gloomy && (mood === 'ecstatic' || mood === 'happy')
  const pace = Number.isFinite(energy) ? clamp(energy, 0, 100) : 50

  return {
    walks: !asleep && !stuck && !['egg', 'ghost'].includes(state.stage),
    speed: Math.round((16 + pace * 0.09) * (gloomy ? 0.76 : lively ? 1.24 : 1)),
    rest: (lively ? 3300 : gloomy ? 13100 : 6400) + (100 - pace) * 25,
    action: gloomy ? 'droop' : lively ? 'bound' : wants ? 'sniff' : 'watch'
  }
}

const blocks = (target, other, size, small) => {
  const radius = other.reach ?? (other.size ?? size) / 2
  const reach = Math.max(small ? 108 : 146, size / 2 + radius + 6)
  if (Math.abs(other.x - target.x) >= reach) return false

  const below = other.y > target.y
  const tall = below ? other.tall ?? other.size ?? size : size
  const gap = below && other.speaks ? 116 : small ? 59 : 46

  return Math.abs(other.y - target.y) < tall + gap
}

const fallback = (width, height, size) => {
  const sites = []
  for (const share of [0.17, 0.42, 0.5, 0.83]) {
    for (let y = size - 4; y <= height - 52; y += 24) {
      sites.push(stopAt(Math.round(width * share), y, width, 0))
    }
  }

  return sites
}

export const wanderTo = (home, neighbors, field, turn) => {
  const { width, height, stops, gift } = field
  const small = width < 600
  const size = home.size ?? field.size
  const options = stops ?? fallback(width, height, size)
  const range = small ? 280 : 355
  const minimum = small ? 105 : Math.min(width * 0.16, 150)
  const rate = (point) => {
    const across = Math.abs(home.x - point.x)
    const down = Math.abs(home.y - point.y)
    const length = Math.hypot(across, down)
    const cut = (other) => other !== home && blocks(point, other, size, small)
    if (down > range || length < minimum || neighbors.some(cut)) return -1
    if (point.y < size - 8 && point.action !== 'jar') return -1
    if (across < (small ? 65 : 130)) return -1

    const favorite = { sniff: 'hay', droop: 'shade', bound: 'visit' }[home.action]
    const wish = favorite ?? ['drink', 'hay', 'shade', 'visit'][turn % 4]
    const extra = point.action === wish ? 175 : 0
    const desired = width * (small ? 0.65 : 0.5)

    return 800 + extra - Math.abs(length - desired) - down * 0.42
  }

  if (gift) {
    const jar = { x: width - edgeOf(width), y: 62, action: 'jar' }
    if (rate(jar) >= 0) return jar
  }

  const sorted = options.map((point) => ({ point, score: rate(point) }))
    .filter((choice) => choice.score >= 0)
    .sort((a, b) => b.score - a.score)

  return sorted[0]?.point ?? null
}

export const routeOf = (start, end, lift) => {
  const way = [start]
  const across = end.x - start.x
  const down = end.y - start.y

  for (const part of [0.23, 0.5, 0.77]) {
    const x = start.x + across * part
    const arc = part === 0.5 ? lift : lift * 0.7
    way.push({ x, y: start.y + down * part + arc })
  }
  way.push(end)

  return pathOf(way)
}

export const pathOf = (way) => {
  let length = 0

  const legs = way.slice(1).map((to, i) => {
    const from = way[i]
    const dx = to.x - from.x
    const dy = to.y - from.y
    const distance = Math.hypot(dx, dy)
    const at = length
    length += distance

    return { from, dx, dy, distance, at }
  })

  return { legs, length }
}

const doorOf = (width) => Math.round(width * 0.7)

// Fill the outside of each row before anyone sits in front of the door.
export const arrivalOrder = ({ homes, width }) => {
  const door = doorOf(width)
  const distance = (home) => Math.abs(home.x - door)

  return [...homes].sort((a, b) => b.row - a.row || distance(b) - distance(a))
}

export const arrivalOf = (home, width) => {
  const door = doorOf(width)
  const unit = home.size / 44
  const west = home.x < door
  const start = { x: door + (west ? 35 : -35) * unit, y: 0 }
  const sill = { x: door, y: 0 }
  const clear = { x: door, y: home.size }
  const exit = pathOf([start, sill, clear])
  const path = routeOf(clear, home, Math.min(42, (home.y - clear.y) * 0.2))

  return { door, west, exit, path }
}

export const feetAt = ({ legs, length }, distance) => {
  const n = clamp(distance, 0, length)
  const leg = legs.find((step) => n <= step.at + step.distance) ?? legs.at(-1)
  const portion = (n - leg.at) / (leg.distance || 1)

  return {
    x: Math.round(leg.from.x + leg.dx * portion),
    y: Math.round(leg.from.y + leg.dy * portion)
  }
}

// Intersect the interval on each axis with the part of the leg already inside the other.
// The bottom clearance includes a name tag, the top includes any speech above a sitter.
const crosses = (leg, other, size, small) => {
  const horizontal = Math.max(small ? 101 : 133, size / 2 + (other.reach ?? other.size / 2))
  const tag = small ? 58 : 46
  const head = (other.tall ?? other.size) + tag + (other.speaks ? 62 : 0)
  let start = 0
  let end = 1

  const inside = (position, delta, min, max) => {
    if (!delta) return min < position && position < max

    const a = (min - position) / delta
    const b = (max - position) / delta
    start = Math.max(start, Math.min(a, b))
    end = Math.min(end, Math.max(a, b))

    return start < end
  }

  return inside(leg.from.x - other.x, leg.dx, -horizontal, horizontal) &&
    inside(leg.from.y - other.y, leg.dy, -head, size + tag)
}

export const detour = (home, target, neighbors, small) => {
  const obstacles = neighbors.filter((other) => other !== home)
  const blocked = (leg) => obstacles.some((other) => crosses(leg, other, home.size, small))
  const clear = (path) => !path.legs.some(blocked)
  const arc = routeOf(home, target, -18)
  if (clear(arc)) return arc

  const bend = (x, y) => pathOf([home, { x, y }, target])
  const paths = [bend(home.x, target.y), bend(target.x, home.y), pathOf([home, target])]
  const across = (y) => pathOf([home, { x: home.x, y }, { x: target.x, y }, target])
  const room = home.size + (small ? 68 : 54)
  const above = Math.min(home.y, target.y) - room
  if (above >= home.size) paths.push(across(above))

  return paths.find(clear) ?? null
}

const reserved = (field, taken) => {
  const neighbors = [...field.homes]
  for (const other of taken) {
    for (let d = 0; d < other.route.length; d += 32) {
      neighbors.push({ ...feetAt(other.route, d), size: other.home.size + 10 })
    }
    neighbors.push({ ...other.target, size: other.home.size })
  }

  return neighbors
}

export const tripOf = (home, field, taken, turn) => {
  const small = field.width < 600
  const neighbors = reserved(field, taken)
  const choices = { ...field }
  while (choices.stops.length || choices.gift) {
    const target = wanderTo(home, neighbors, choices, turn)
    if (!target) break

    const route = detour(home, target, neighbors, small)
    if (route) return { target, route }

    choices.gift = false
    choices.stops = choices.stops.filter((point) => point !== target)
  }

  return null
}

const distanceTo = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

export const chaseOf = (ball, pets, field, taken) => {
  const small = field.width < 600
  const crowd = reserved(field, taken)
  const edge = edgeOf(field.width)
  const runs = []
  const byTime = (a, b) => a.score - b.score

  for (const home of pets) {
    const reach = Math.round(home.size * 0.45)
    const side = home.x < ball.x ? 1 : -1
    const sites = [ball.y, ...new Set(field.stops.map((stop) => stop.y))]
    for (const y of sites) {
      if (y < home.size || y > field.height - 44 || Math.abs(y - ball.y) > 160) continue

      const x = clamp(ball.x - side * reach, edge, field.width - edge)
      const target = { x, y, action: 'catch' }
      const distance = distanceTo(home, target)
      if (distance < 32 || distance > 540) continue

      const route = detour(home, target, crowd, small)
      if (!route) continue

      const score = route.length / home.speed + Math.abs(ball.y - y) / 5
      const spot = { x: x + side * reach, y: y - 22 }
      runs.push({ home, route, target, score, spot })
    }
  }

  return runs.sort(byTime)[0] ?? null
}

export const followOf = (run, pets, field, taken) => {
  const crowd = reserved(field, [...taken, run])
  const small = field.width < 600
  const ordered = pets.filter((home) => home !== run.home)
    .sort((a, b) => distanceTo(a, run.spot) - distanceTo(b, run.spot))

  for (const home of ordered) {
    const length = distanceTo(home, run.spot)
    if (length < 85 || length > 400) continue

    for (const share of [0.46, 0.28, 0.16]) {
      const edge = edgeOf(field.width)
      const aim = home.x + (run.spot.x - home.x) * share
      const x = Math.round(clamp(aim, edge, field.width - edge))
      const y = Math.round(home.y + (run.spot.y - home.y) * share)
      const target = { x, y, action: 'look' }
      const route = detour(home, target, crowd, small)
      if (route && route.length < 190) return { home, target, route }
    }
  }

  return null
}
