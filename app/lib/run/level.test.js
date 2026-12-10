import { describe, expect, it } from 'vitest'
import { randomDay, SAMPLE_DAYS, SAMPLE_END } from '@/app/lib/run/charts'
import { perfectBot, playLevel, simpleBot } from '@/app/lib/run/bots'
import {
  LEVEL,
  SAFE_REACH,
  dayFactOf,
  factLineOf,
  factLinesOf,
  heightOfMove,
  lastDayOf,
  levelOf,
  lineAt,
  moveLabelOf,
  progressOf
} from '@/app/lib/run/level'
import { PHYSICS } from '@/app/lib/run/physics'
import { walkLevel } from '@/app/lib/run/plan'

const HOUR = 60 * 60 * 1000

const dayOf = (closes) => closes.map((close, index) => ({
  t: SAMPLE_END - (closes.length - 1 - index) * HOUR,
  close
}))

const chartColumns = (level) => level.columns.slice(
  LEVEL.RUNWAY_BEFORE,
  LEVEL.RUNWAY_BEFORE + LEVEL.COLUMNS
)

describe('heightOfMove', () => {
  it('is flat under half a percent, then the same height for every 1%, no curve', () => {
    expect(heightOfMove(0)).toBe(0)
    expect(heightOfMove(0.004)).toBe(0)
    expect(heightOfMove(0.01)).toBe(LEVEL.PER_PERCENT)
    expect(heightOfMove(0.1)).toBe(10 * LEVEL.PER_PERCENT)
    expect(heightOfMove(0.54)).toBe(54 * LEVEL.PER_PERCENT)
    expect(heightOfMove(3)).toBe(LEVEL.MAX_HEIGHT)
  })
})

describe('lastDayOf', () => {
  it('keeps only the points inside the last 24 hours', () => {
    const points = Array.from({ length: 30 }, (_, index) => ({ t: index * HOUR, close: index }))

    expect(lastDayOf(points).map((point) => point.close)).toEqual(
      Array.from({ length: 25 }, (_, index) => index + 5)
    )
  })
})

describe('levelOf', () => {
  it('makes a stablecoin day flat, with pits to jump, treats and one tiny signed bump', () => {
    const level = levelOf(SAMPLE_DAYS.calm.points())
    const tops = new Set(level.columns.map((column) => column.top))
    const isGround = (top) => top !== null
    const heights = new Set(level.heights.filter(isGround))
    const isPit = (hole) => hole.pit

    expect(level.summary.height).toBe(0)
    expect(tops.size).toBe(1)
    expect([...heights].sort()).toEqual([0, 1, 2])
    expect(level.holes.every(isPit)).toBe(true)
    expect(level.holes.length).toBeGreaterThan(4)
    expect(level.springs).toEqual([])
    expect(level.edges.some((edge) => edge.kind === 'wall')).toBe(false)
    expect(level.columns.every((column) => column.tint === 'flat')).toBe(true)
    expect(level.treats.length).toBeGreaterThan(30)
    expect(level.summary.label).toBe('Flat day. An easy stroll.')
    expect(level.signs).toHaveLength(1)
    expect(level.signs[0]).toMatchObject({ kind: 'joke' })
    expect(level.signs[0].label).toMatch(/^\+0\.\d\d% here$/)
  })

  it('makes a big day several screens tall, and a 1% day a stroll', () => {
    const crash = levelOf(SAMPLE_DAYS.crash.points())
    const moon = levelOf(SAMPLE_DAYS.moon.points())
    const stroll = levelOf(SAMPLE_DAYS.stroll.points())
    const drop = (level) => level.columns[0].top - level.columns.at(-1).top

    expect(crash.summary.height).toBeGreaterThan(400)
    expect(drop(crash)).toBeGreaterThan(300)
    expect(crash.summary.label).toBe('A long way down today.')
    expect(moon.summary.height).toBeGreaterThan(450)
    expect(-drop(moon)).toBeGreaterThan(300)
    expect(moon.springs.length).toBeGreaterThan(2)
    expect(moon.summary.label).toBe('A big climb today.')
    expect(stroll.summary.height).toBeLessThan(12)
    expect(stroll.summary.label).toBe('A calm day. Just a stroll.')
  })

  it('takes the words\' change from the pet when it is given', () => {
    const level = levelOf(SAMPLE_DAYS.climb.points(), { change: -30 })

    expect(level.summary.change).toBe(-30)
    expect(level.summary.short).toBe('a long way down')
  })

  it('follows the price: higher price, higher ground', () => {
    const points = Array.from({ length: 49 }, (_, index) => ({
      t: index * HOUR / 2,
      close: 100 + 10 * Math.sin(index / 48 * Math.PI)
    }))

    const columns = chartColumns(levelOf(points))
    const highest = columns.reduce((best, column) => (column.top > best.top ? column : best))
    const lowest = columns.reduce((best, column) => (column.top < best.top ? column : best))

    expect(highest.top - lowest.top).toBeGreaterThan(30)
    expect(highest.index).toBeGreaterThan(LEVEL.RUNWAY_BEFORE + 10)
    expect(highest.index).toBeLessThan(LEVEL.RUNWAY_BEFORE + 22)
  })

  it('makes a big fall a hole before the drop, with a sign of the real move', () => {
    const closes = [
      ...Array.from({ length: 12 }, () => 100),
      ...Array.from({ length: 13 }, () => 70)
    ]

    const level = levelOf(dayOf(closes))
    const isCliff = (hole) => !hole.pit
    const cliffs = level.holes.filter(isCliff)
    const [hole] = cliffs

    expect(cliffs).toHaveLength(1)
    expect(hole.x1 - hole.x0).toBeGreaterThanOrEqual(LEVEL.HOLE_MIN)
    expect(hole.x1 - hole.x0).toBeLessThanOrEqual(LEVEL.HOLE_MAX)
    expect(level.heights[hole.x0]).toBeNull()
    expect(level.heights[hole.x1]).toBe(hole.top)
    expect(level.signs.find((sign) => sign.kind === 'down').label).toMatch(/^-\d+\.\d% here$/)
  })

  it('throws the pet up the day\'s biggest rise with a spring, and signs the real move', () => {
    const closes = [
      ...Array.from({ length: 12 }, () => 1),
      ...Array.from({ length: 13 }, () => 1.1)
    ]

    const level = levelOf(dayOf(closes))
    const [spring] = level.springs
    const column = level.columns[spring.column]

    expect(level.springs).toHaveLength(1)
    expect(level.edges[spring.column].kind).toBe('spring')
    expect(spring.x1).toBe(column.x0)
    expect(level.signs.find((sign) => sign.kind === 'up').label).toBe(moveLabelOf(column.move))
    expect(level.treats.some((treat) => treat.group.startsWith('spring'))).toBe(true)
  })

  it('gives a tall day more springs, apart', () => {
    const closes = [...Array.from({ length: 12 }, () => 1), ...Array.from({ length: 13 }, () => 2)]
    const level = levelOf(dayOf(closes))

    expect(level.springs.length).toBeGreaterThan(1)
    expect(level.springs.length).toBeLessThanOrEqual(LEVEL.MAX_SPRINGS)
  })

  it('keeps every wall low enough for a held jump', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const level = levelOf(randomDay(seed).points)
      const walls = level.edges.filter((edge) => edge.kind === 'wall')

      walls.forEach((edge) => expect(edge.rise).toBeLessThanOrEqual(LEVEL.MAX_RISE))
    }
  })

  // Neighbouring ground pixels differ by at most 2, except at a wall, a spring, a cliff or a hole.
  it('rounds small moves into slopes', () => {
    const level = levelOf(SAMPLE_DAYS.wild.points())
    const sudden = new Set(level.edges.flatMap((edge, index) => {
      return ['wall', 'spring', 'fall'].includes(edge.kind) ? [level.columns[index].x0] : []
    }))

    const jumps = level.heights.flatMap((top, x) => {
      const before = level.heights[x - 1]
      if (x === 0 || top === null || before === null || sudden.has(x)) return []

      return Math.abs(top - before) > 2 ? [x] : []
    })

    expect(jumps).toEqual([])
    expect(level.edges.filter((edge) => edge.kind === 'slope').length).toBeGreaterThan(10)
  })

  it('makes forks: the perfect walk takes the golden line, the simple bot the plain one', () => {
    const hasForks = (level) => level.forks.length > 0
    const level = Array.from({ length: 60 }, (_, index) => levelOf(randomDay(index + 1).points))
      .find(hasForks)

    const perfect = playLevel(level, perfectBot(level))
    const simple = playLevel(level, simpleBot())
    const picked = (result, line) => result.events.filter((event) => {
      return event.type === 'fork' && event.line === line
    })

    const isCrumb = (treat) => treat.kind === 'crumb'
    const lowLines = level.forks.reduce((sum, fork) => sum + fork.low.length, 0)

    expect(level.forks.length).toBeGreaterThan(0)
    expect(picked(perfect, 'high')).toHaveLength(level.forks.length)
    expect(picked(simple, 'low')).toHaveLength(level.forks.length)
    expect(level.total).toBe(level.treats.filter(isCrumb).length - lowLines)
  })

  it('tints ground that rose green and ground that fell red', () => {
    const closes = [
      ...Array.from({ length: 12 }, (_, index) => 1 + index),
      ...Array.from({ length: 12 }, (_, index) => 12 - index)
    ]

    const columns = chartColumns(levelOf(dayOf(closes)))

    expect(columns[8].tint).toBe('up')
    expect(columns[26].tint).toBe('down')
  })

  it('puts a real treat at the day\'s high', () => {
    const closes = Array.from({ length: 25 }, (_, index) => 10 - Math.abs(index - 8) * 0.03)
    const level = levelOf(dayOf(closes))
    const atHigh = level.treats.find((treat) => treat.spot === 'high')

    expect(atHigh.kind).toBe('treat')
    expect(level.heights[Math.floor(atHigh.x)]).toBe(level.top)
  })

  it('has exactly 4 real treats, two of them on the hardest lines', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const level = levelOf(randomDay(seed).points)
      const real = level.treats.filter((treat) => treat.kind === 'treat')
      const lines = new Set(real.map((treat) => treat.group))

      expect(real).toHaveLength(LEVEL.REAL_TREATS)
      expect(lines.size).toBeGreaterThanOrEqual(LEVEL.REAL_TREATS - 2)
    }

    const calm = levelOf(SAMPLE_DAYS.calm.points())
    const kinds = calm.treats.filter((treat) => treat.kind === 'treat').map((treat) => {
      return treat.group.split('-')[0]
    })

    const isHeldLine = (kind) => ['reach', 'high'].includes(kind)

    expect(kinds.filter(isHeldLine).length).toBeGreaterThanOrEqual(2)
  })

  // A pit's lead-up is on the ground; what is over it takes the jump.
  it('puts pits on plain ground, with crumbs walking up to them and over them', () => {
    const level = levelOf(SAMPLE_DAYS.calm.points())
    const pits = level.holes.filter((hole) => hole.pit)

    pits.forEach((pit) => {
      const isOver = (treat) => treat.x >= pit.x0 - 6 && treat.x <= pit.x1 + 4
      const isBefore = (treat) => treat.x >= pit.x0 - 20 && treat.x < pit.x0 - 6

      expect(level.heights[pit.x0 - 1]).toBe(pit.top)
      expect(level.heights[pit.x1]).toBe(pit.top)
      expect(pit.x1 - pit.x0).toBe(LEVEL.PIT)
      expect(level.treats.filter(isBefore).length).toBeGreaterThan(0)
      expect(level.treats.filter(isOver).length).toBeGreaterThan(0)
    })
  })

  it('hangs thorns over solid ground, off the plan\'s walk', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const level = levelOf(randomDay(seed).points)
      const { path } = walkLevel(level, () => ({ pressed: false, held: false }), { path: true })

      level.thorns.forEach((thorn) => {
        const ground = level.heights[Math.floor(thorn.x)]

        expect(ground).not.toBeNull()
        expect(thorn.y - ground).toBeGreaterThanOrEqual(LEVEL.THORN_LIFT)
      })

      expect(path.length).toBeGreaterThan(0)
    }

    // On the calm day every real treat past the thorn-free start has a thorn before it, for a
    // mashed jump.
    const calm = levelOf(SAMPLE_DAYS.calm.points())
    const guardsFrom = SAFE_REACH + PHYSICS.THORN_TREAT_REACH
    const isPastStart = (treat) => treat.x > guardsFrom
    const isGuarded = (treat) => calm.thorns.some((thorn) => {
      return thorn.x < treat.x && thorn.x > treat.x - PHYSICS.THORN_TREAT_REACH
    })

    calm.treats
      .filter((treat) => treat.kind === 'treat')
      .filter(isPastStart)
      .forEach((treat) => expect(isGuarded(treat)).toBe(true))
  })

  it('never puts a treat inside the ground', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const level = levelOf(randomDay(seed).points)

      level.treats.forEach((treat) => {
        const ground = level.heights[Math.floor(treat.x)]

        expect(treat.y).toBeGreaterThan((ground ?? -Infinity) + PHYSICS.TREAT_RADIUS)
      })
    }
  })

  it('is the same level for the same points', () => {
    const points = randomDay(7).points

    expect(levelOf(points)).toEqual(levelOf(points))
  })

  it('reads points out of order, with repeats and junk', () => {
    const points = SAMPLE_DAYS.climb.points()
    const messy = [...points].reverse().concat([points[3], { t: NaN, close: 1 }, null])

    expect(levelOf(messy).heights).toEqual(levelOf(points).heights)
  })

  it('makes a flat day with no chart marks from too few points', () => {
    const level = levelOf([{ t: 1, close: 5 }])

    expect(level.summary.known).toBe(false)
    expect(level.summary.height).toBe(0)
    expect(level.summary.label).toBe('No chart today. Just a stroll.')
    expect(levelOf([], { change: -1.1 }).summary.label).not.toMatch(/flat/i)
    expect(level.marks).toEqual([])
    expect(level.treats.length).toBeGreaterThan(0)
  })

  it('works from 5 points', () => {
    const level = levelOf(dayOf([1, 1.2, 0.9, 1.4, 1.1]))

    expect(level.columns).toHaveLength(LEVEL.RUNWAY_BEFORE + LEVEL.COLUMNS + LEVEL.RUNWAY_AFTER)
    expect(level.summary.height).toBeGreaterThan(0)
  })

  it('signs the hours back from the last price', () => {
    const level = levelOf(SAMPLE_DAYS.climb.points())

    expect(level.marks.map((mark) => mark.label)).toEqual([
      '18 h ago',
      '12 h ago',
      '6 h ago',
      'now'
    ])

    expect(level.marks.at(-1).x).toBe(level.chartEnd)
  })
})

describe('the signs', () => {
  it('never puts an hour sign where it covers a move sign', () => {
    const levels = Array.from({ length: 120 }, (_, index) => levelOf(randomDay(index + 1).points))
    const covered = levels.flatMap((level) => level.marks.slice(0, -1).filter((mark) => {
      return level.signs.some((sign) => Math.abs(sign.x - mark.x) < 36)
    }))

    expect(covered).toEqual([])
    expect(levels.every((level) => level.marks.at(-1)?.label === 'now')).toBe(true)
  })
})

describe('dayFactOf and factLineOf', () => {
  const clock = () => '14:00'
  const lineOf = (closes) => factLineOf(dayFactOf(dayOf(closes)), clock)

  it('tells a calm day', () => {
    expect(lineOf([100, 100.5, 101.2, 100.8])).toBe('Calm day: it stayed within 1.2%')
  })

  it('tells the sharpest half hour, up or down', () => {
    const points = [100, 100, 100, 100].map((close, index) => ({ t: index * HOUR / 2, close }))
    const dropped = [...points, { t: 2 * HOUR, close: 92.1 }, { t: 2.5 * HOUR, close: 92 }]

    expect(factLineOf(dayFactOf(dropped), clock))
      .toBe('Biggest drop: 7.9% in half an hour, around 14:00')

    expect(dayFactOf(dropped).t).toBe(1.75 * HOUR)
    expect(lineOf([100, 101, 102, 103, 104])).toBe('It moved 4.0% from low to high today')
  })

  it('tells a big swing', () => {
    const closes = Array.from({ length: 24 }, (_, index) => 100 + index)

    expect(lineOf(closes)).toBe('It swung 23.0% from low to high today')
  })

  it('says nothing without prices', () => {
    expect(factLineOf(dayFactOf([]), clock)).toBeNull()
  })
})

describe('factLinesOf', () => {
  const clock = () => '14:00'
  const linesOf = (closes) => factLinesOf(dayOf(closes), clock)
  const wordsOf = (line) => line.split(' ').length

  it('tells the worst hour and the rise it takes to get back', () => {
    const lines = linesOf([100, 100, 80, 80, 80, 80, 80, 80])

    expect(lines).toContain('Worst hour: down 20.0%. Getting back needs 25.0% up.')
    expect(lines).toContain('Its low was 20.0% under its high')
    expect(lines).toContain('It rose in 0 of the last 7 hours')
    expect(lines).toContain('Over 7 hours it went down 20.0%')
  })

  it('tells the best hour and the longest fall', () => {
    const lines = linesOf([100, 99, 98, 97, 96, 100, 100])

    expect(lines).toContain('Best hour: up 4.2%, around 14:00')
    expect(lines).toContain('It fell 4 hours in a row, until 14:00')
  })

  it('tells a calm day as calm', () => {
    const lines = linesOf([100, 100.5, 101.2, 100.8, 100.6, 100.9, 101])

    expect(lines).toContain('Calm day: it stayed within 1.2%')
    expect(lines.some((line) => line.startsWith('Its low'))).toBe(false)
  })

  it('keeps every line true to its day and 12 words at most', () => {
    const days = Array.from({ length: 200 }, (_, index) => randomDay(index + 1).points)
    const lines = days.flatMap((day) => factLinesOf(day, clock))
    const isLong = (line) => wordsOf(line) > 12

    expect(lines.filter(isLong)).toEqual([])
    expect(new Set(lines.map((line) => line.split(' ')[0])).size).toBeGreaterThan(4)
  })

  it('says nothing without prices', () => {
    expect(factLinesOf([], clock)).toEqual([])
  })
})

describe('moveLabelOf', () => {
  it('says how much the price moved, with two decimals for a tiny move', () => {
    expect(moveLabelOf(6.24)).toBe('+6.2% here')
    expect(moveLabelOf(-8.37)).toBe('-8.4% here')
    expect(moveLabelOf(0.012)).toBe('+0.01% here')
  })
})

describe('progressOf and lineAt', () => {
  it('maps the run onto the chart line', () => {
    const level = levelOf(dayOf([1, 3]))

    expect(progressOf(level, 0)).toBe(0)
    expect(progressOf(level, level.chartEnd + 100)).toBe(1)
    expect(lineAt(level.line, 0)).toBe(0)
    expect(lineAt(level.line, 0.5)).toBeCloseTo(0.5)
    expect(lineAt(level.line, 1)).toBe(1)
  })

  it('draws a flat day as a flat line on the strip', () => {
    const line = levelOf(SAMPLE_DAYS.calm.points()).line
    const values = line.map((point) => point.v)

    expect(Math.max(...values) - Math.min(...values)).toBeLessThan(0.1)
  })
})
