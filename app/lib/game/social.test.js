import { describe, expect, it } from 'vitest'
import { dailyNumberOf } from '@/app/lib/daily'
import { DAY, HOUR } from '@/app/lib/format'
import { FRIENDS_KEPT, newGameBook, parseGameBook, todayIn } from '@/app/lib/game/book'
import { FRIEND_LOOK } from '@/app/lib/game/levels'
import { laterStepIn, stepIdOf } from '@/app/lib/game/next'
import { wearableOf } from '@/app/lib/game/rules'
import {
  arrivalsOf,
  friendsViewOf,
  keepBadgesIn,
  offerShareIn,
  restGhostsIn,
  seeBadgesIn,
  seeShareIn,
  sharesAfter,
  takePostcardsIn,
  takeVisitIn,
  visitorOf
} from '@/app/lib/game/social'
import { MAILBOX } from '@/app/lib/game/things'
import { gameViewOf } from '@/app/lib/game/view'
import { weekOf } from '@/app/lib/game/week'
import { utcDayOf } from '@/app/lib/pet/care'
import { LADDER } from '@/app/lib/plan/ladder'
import {
  POSTCARDS_KEY,
  VISIT_KEY,
  VISIT_TREATS,
  keepPostcard,
  letVisitIn,
  playerIdOf,
  thanksCardOf,
  visitCardOf
} from '@/app/lib/share/friends'
import { codeOf } from '@/app/lib/share/payload'
import { SAMPLE_CARDS } from '@/app/lib/share/samples'

const NOON = Date.UTC(2026, 11, 9, 12)

// A Storage that keeps its items in a Map, like window.localStorage.
const storageOf = (items = {}) => {
  const map = new Map(Object.entries(items))

  return {
    get length() {
      return map.size
    },
    key: (index) => [...map.keys()][index] ?? null,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key)
  }
}

const brokenStorage = {
  getItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('blocked')
  }
}

const OAK = SAMPLE_CARDS[0].card.pet

const idOf = (byte) => playerIdOf(storageOf(), () => Array(6).fill(byte))

const ME = idOf(1)

const FRIENDS = Array.from({ length: 120 }, (_, index) => idOf(index + 2))

// This browser, with its player id kept.
const myStorage = () => {
  const storage = storageOf()
  playerIdOf(storage, () => Array(6).fill(1))

  return storage
}

const visitCodeOf = (from) => codeOf(visitCardOf(OAK, from))

const visitOf = (from) => ({ code: visitCodeOf(from) })

const postcardCodeOf = (friend) => codeOf(thanksCardOf({ from: ME, pet: OAK }, friend))

const worldAt = (now, game = newGameBook()) => ({ game, care: {}, pets: new Map(), now })

const run = (world, rule, ...args) => ({ ...world, game: rule(world, ...args).game })

const viewOf = (world) => gameViewOf({ ...world, pets: new Map() })

describe('a friend\'s pet visiting', () => {
  it('brings its treats at most once a UTC day, whatever the number of links', () => {
    const links = [...FRIENDS.slice(0, 5), FRIENDS[0]].map(visitOf)
    const take = (world, visit) => run(world, takeVisitIn, { visit, myId: ME })
    const sameDay = links.reduce(take, worldAt(NOON))
    const late = { ...sameDay, now: NOON + 11 * HOUR }
    const lateSameDay = takeVisitIn(late, { visit: links[3], myId: ME })
    const nextDay = links.reduce(take, { ...sameDay, now: NOON + DAY })

    expect(sameDay.game.treats).toBe(VISIT_TREATS)
    expect(sameDay.game.visitPaidDay).toBe(utcDayOf(NOON))
    expect(lateSameDay.change).toEqual({ ok: true, treats: 0 })
    expect(nextDay.game.treats).toBe(2 * VISIT_TREATS)
  })

  it('stays 24 hours from when it first showed, and the same link does not start it again', () => {
    const visit = visitOf(FRIENDS[0])
    const first = run(worldAt(NOON), takeVisitIn, { visit, myId: ME })
    const again = run({ ...first, now: NOON + 5 * HOUR }, takeVisitIn, { visit, myId: ME })

    expect(visitorOf(again.game, NOON + 23 * HOUR)).toMatchObject({
      code: visit.code,
      from: FRIENDS[0],
      treats: VISIT_TREATS,
      seenAt: NOON,
      leavesAt: NOON + DAY
    })

    expect(visitorOf(again.game, NOON + DAY)).toBeNull()
    expect(viewOf(first).visitor.name).toBe(visitorOf(first.game, NOON).name)
  })

  it('says the treats it really paid: 0 for a second visit the same day', () => {
    const first = run(worldAt(NOON), takeVisitIn, { visit: visitOf(FRIENDS[0]), myId: ME })
    const second = run({ ...first, now: NOON + HOUR }, takeVisitIn, {
      visit: visitOf(FRIENDS[1]),
      myId: ME
    })

    const old = { ...second.game, visit: { code: visitCodeOf(FRIENDS[1]), seenAt: NOON } }

    expect(visitorOf(first.game, NOON).treats).toBe(VISIT_TREATS)
    expect(visitorOf(second.game, NOON + HOUR)).toMatchObject({ from: FRIENDS[1], treats: 0 })
    expect(second.game.treats).toBe(VISIT_TREATS)
    expect(visitorOf(old, NOON).treats).toBe(0)
  })

  it('shows on the screens\' first tick after it came, before the 30 s clock catches up', () => {
    const arrivedAt = NOON + 27_000
    const taken = run(worldAt(arrivedAt), takeVisitIn, { visit: visitOf(FRIENDS[0]), myId: ME })
    const flooredNow = NOON

    expect(visitorOf(taken.game, flooredNow)).toMatchObject({ seenAt: arrivedAt })
    expect(visitorOf(taken.game, arrivedAt - 5 * 60_000)).toBeNull()
  })

  it('shows nothing and pays nothing for the player\'s own pet', () => {
    const own = takeVisitIn(worldAt(NOON), { visit: visitOf(ME), myId: ME })

    expect(own.change).toEqual({ ok: false, reason: 'own' })
    expect(viewOf({ ...worldAt(NOON), game: own.game }).visitor).toBeNull()
  })

  it('takes what was let in through the browser\'s storage', () => {
    const storage = myStorage()
    letVisitIn(storage, visitCodeOf(FRIENDS[0]), ME)

    const { myId, visit } = arrivalsOf(storage)
    const taken = takeVisitIn(worldAt(NOON), { visit, myId })

    expect(myId).toBe(ME)
    expect(taken.change).toEqual({ ok: true, treats: VISIT_TREATS })
  })
})

describe('postcards from friends', () => {
  it('count once per friend id, however many come back', () => {
    const storage = myStorage()
    const codes = [FRIENDS[0], FRIENDS[1], FRIENDS[0], FRIENDS[0]].map(postcardCodeOf)
    codes.forEach((code) => keepPostcard(storage, code, ME))

    const { friends, myId } = arrivalsOf(storage)
    const once = run(worldAt(NOON), takePostcardsIn, { friends, myId })
    const again = { friends: [...friends, FRIENDS[1]], myId }
    const twice = takePostcardsIn({ ...once, now: NOON + DAY }, again)

    const both = [FRIENDS[0], FRIENDS[1]].sort()

    expect([...friends].sort()).toEqual(both)
    expect(once.game.friends.map((friend) => friend.id).sort()).toEqual(both)
    expect(twice.change).toEqual({ ok: false, reason: 'none' })
  })

  it('never count the player\'s own id', () => {
    const own = takePostcardsIn(worldAt(NOON), { friends: [ME, ME], myId: ME })

    expect(own.change).toEqual({ ok: false, reason: 'none' })
    expect(own.game.friends).toEqual([])
  })

  it('give a stamp at 1, the scarf at 3 and the mailbox at 10, and never treats', () => {
    const after = (count) => {
      const friends = FRIENDS.slice(0, count)

      return takePostcardsIn(worldAt(NOON), { friends, myId: ME }).game
    }

    expect(friendsViewOf(newGameBook())).toMatchObject({ count: 0, stamp: false })
    expect(friendsViewOf(newGameBook()).line).toBe('No postcards yet. 1 more for a postcard stamp.')
    expect(friendsViewOf(after(1))).toMatchObject({ count: 1, stamp: true, scarf: false })
    expect(friendsViewOf(after(2)).line).toBe('2 postcards. 1 more for the friendship scarf.')
    expect(wearableOf(after(2), {}, 'A')).not.toContain(FRIEND_LOOK)
    expect(wearableOf(after(3), {}, 'A')).toContain(FRIEND_LOOK)
    expect(after(9).things).not.toContain(MAILBOX)
    expect(after(10).things).toEqual([MAILBOX])
    expect(friendsViewOf(after(10)).line).toBe('10 postcards. Every friend reward is yours.')
    expect([1, 3, 10].map((count) => after(count).treats)).toEqual([0, 0, 0])
  })

  it(`keep at most ${ FRIENDS_KEPT } friends`, () => {
    const many = takePostcardsIn(worldAt(NOON), { friends: FRIENDS, myId: ME }).game

    expect(many.friends).toHaveLength(FRIENDS_KEPT)
    expect(parseGameBook(JSON.stringify(many)).friends).toHaveLength(FRIENDS_KEPT)
  })
})

describe('storage holding garbage', () => {
  const GARBAGE = [
    '{{',
    'null',
    '[1, {}, "x"]',
    '{"a": 1}',
    'a'.repeat(5000),
    `"${ 'b'.repeat(40) }"`
  ]


  it.each(GARBAGE)('reads %s as nothing, without a crash', (value) => {
    const storage = myStorage()
    storage.setItem(VISIT_KEY, value)
    storage.setItem(POSTCARDS_KEY, value)

    const arrivals = arrivalsOf(storage)

    expect(arrivals).toEqual({ myId: ME, visit: null, friends: [] })
    expect(takeVisitIn(worldAt(NOON), { visit: { code: value }, myId: ME }).change.ok).toBe(false)
    expect(takePostcardsIn(worldAt(NOON), { friends: [value], myId: ME }).change.ok).toBe(false)
  })

  it('reads a blocked storage as nothing', () => {
    expect(arrivalsOf(brokenStorage)).toEqual({ myId: null, visit: null, friends: [] })
    expect(arrivalsOf(null)).toEqual({ myId: null, visit: null, friends: [] })
  })

  it('reads a broken saved book field by field, and an old book as having none', () => {
    const broken = parseGameBook(JSON.stringify({
      badges: ['weekFlame', 3, 'weekFlame', 'no spaces allowed'],
      badgesNew: 'x',
      rested: -1,
      restedSignatures: [null, 'sig'],
      visit: { code: 5, seenAt: NOON },
      visitPaidDay: 'today',
      friends: [{ id: FRIENDS[0], day: '2026-12-09' }, { id: FRIENDS[0], day: '2026-12-10' }, 'x'],
      share: { offeredDay: 7, items: [{ id: 'badge|a', day: '2026-12-09', card: null }] }
    }))

    expect(broken).toMatchObject({
      badges: ['weekFlame'],
      badgesNew: [],
      rested: 0,
      restedSignatures: ['sig'],
      visit: null,
      visitPaidDay: null,
      friends: [{ id: FRIENDS[0], day: '2026-12-09' }],
      share: { offeredDay: null, doneDay: null, items: [] }
    })

    expect(parseGameBook(JSON.stringify({ treats: 4 }))).toMatchObject({
      badges: [],
      badgesNew: [],
      rested: 0,
      visit: null,
      friends: [],
      share: { offeredDay: null, doneDay: null, items: [] }
    })
  })
})

const flameBook = (days) => ({ ...newGameBook(), flame: { days, lastDay: utcDayOf(NOON) } })

describe('badges', () => {
  it('are kept once earned, announced once, and pay nothing', () => {
    const world = worldAt(NOON, flameBook(7))
    const earned = viewOf(world).badges.filter((badge) => badge.earned).map((badge) => badge.key)
    const kept = run(world, keepBadgesIn, earned)
    const shown = viewOf(kept)

    expect(earned).toEqual(['weekFlame'])
    expect(shown.newBadges.map((badge) => badge.key)).toEqual(['weekFlame'])
    expect(kept.game.treats).toBe(0)
    expect(keepBadgesIn(kept, earned).change).toEqual({ ok: false, reason: 'none' })

    const seen = run(kept, seeBadgesIn)
    const flameOut = { ...seen, game: { ...seen.game, flame: { days: 0, lastDay: null } } }

    expect(viewOf(seen).newBadges).toEqual([])
    expect(viewOf(flameOut).badges.find((badge) => badge.key === 'weekFlame').earned).toBe(true)
  })

  it('count the ghosts laid to rest once per transaction, only when it went through', () => {
    const confirmed = {
      outcome: 'confirmed',
      signature: 'sig1',
      mints: ['A', 'B'],
      closed: ['A', 'B']
    }

    const world = run(worldAt(NOON), restGhostsIn, confirmed)
    const failed = { ...confirmed, signature: 'sig2', outcome: 'failed', closed: [] }

    expect(world.game.rested).toBe(2)
    expect(restGhostsIn(world, confirmed).change).toEqual({ ok: false, reason: 'counted' })
    expect(restGhostsIn(world, failed).change).toEqual({ ok: false, reason: 'notConfirmed' })

    expect(viewOf(world).badges.find((badge) => badge.key === 'laidToRest').earned).toBe(true)
  })
})

// The day's daily month is put off, so these tests see the share step, which comes after it.
const goalsDoneOn = (game, now) => {
  const day = utcDayOf(now)
  const before = todayIn(game, day)
  const daily = stepIdOf({ kind: 'daily', mint: null, key: String(dailyNumberOf(day)) })
  const later = [...before.later, daily]
  const today = { ...before, learn: true, care: true, guess: true, later }

  return { ...game, today }
}

const nextOn = (world) => viewOf({ ...world, game: goalsDoneOn(world.game, world.now) }).next

describe('the share step', () => {
  const badgeDay = run(worldAt(NOON), keepBadgesIn, ['weekFlame'])

  it('offers what is new to show, only once the day\'s goals are done', () => {
    expect(nextOn(badgeDay)).toEqual({
      kind: 'share',
      mint: null,
      key: 'badge|weekFlame',
      card: { kind: 'badge', badge: 'weekFlame' },
      line: 'New achievement: Week of flame. Show a friend?'
    })


    // Before the goals, putting off every other step still never reaches it.
    const putOffAll = (world, round) => {
      if (round === 0) return []

      const step = viewOf(world).next

      return [step.kind, ...putOffAll(run(world, laterStepIn, step), round - 1)]
    }

    expect(putOffAll(badgeDay, 6)).not.toContain('share')
  })

  it('shows on at most one day in 3, so never two days running', () => {
    const offered = run(badgeDay, offerShareIn)
    const nextDay = run({ ...offered, now: NOON + DAY }, keepBadgesIn, ['firstThing'])
    const kindOn = (days) => nextOn({ ...nextDay, now: NOON + days * DAY }).kind

    expect(nextOn({ ...offered, now: NOON + HOUR }).kind).toBe('share')
    expect([1, 2].map(kindOn)).toEqual(['lesson', 'lesson'])
    expect(nextOn({ ...nextDay, now: NOON + 3 * DAY })).toMatchObject({
      kind: 'share',
      key: 'badge|firstThing'
    })
  })

  it('leaves for the day once opened, and can be put off like any step', () => {
    const opened = run(badgeDay, seeShareIn, 'badge|weekFlame')
    const putOff = run(badgeDay, laterStepIn, nextOn(badgeDay))

    expect(nextOn(opened).kind).toBe('lesson')
    expect(nextOn({ ...opened, now: NOON + 3 * DAY }).kind).toBe('lesson')
    expect(nextOn(putOff).kind).not.toBe('share')
  })

  it('offers a ladder month cleared and a week test taken', () => {
    const { key } = LADDER[0]
    const before = newGameBook()
    const day = utcDayOf(NOON)
    const test = { week: 2, day, right: 6, of: 8, grade: 'strong' }

    const best = { edge: 0.01, paid: 1, planPaid: 1.01 }
    const ladder = { from: 1, months: { [key]: { plays: 1, cleared: true, best } } }

    // The ladder seen today, so its own step does not come first.
    const after = {
      ...before,
      plan: { ...before.plan, ladder },
      school: { ...before.school, weekTests: [test] },
      ladderSeenDay: day
    }

    const shown = sharesAfter({ before, after, day })

    const lineOf = (item) => {
      const game = { ...shown, share: { ...shown.share, items: [item] } }

      return nextOn({ ...worldAt(NOON), game }).line
    }

    const lines = [...shown.share.items].reverse().map(lineOf)

    expect(shown.share.items.map((item) => item.card)).toEqual([
      { kind: 'month', month: key },
      { kind: 'weekTest', week: 2, right: 6, of: 8 }
    ])

    expect(lines).toEqual([
      'Week 2 test: 6 of 8 right. Show a friend?',
      'You cleared month 1 of the ladder. Show a friend?'
    ])

    expect(sharesAfter({ before: after, after, day })).toBe(after)
  })
})

describe('your week', () => {
  it('says how many friends sent a postcard back this week', () => {
    const day = utcDayOf(NOON)
    const playDays = { count: 7, lastDay: day, firstDay: utcDayOf(NOON - 6 * DAY) }

    const friends = [
      { id: FRIENDS[0], day: utcDayOf(NOON - 9 * DAY) },
      { id: FRIENDS[1], day: utcDayOf(NOON - 2 * DAY) },
      { id: FRIENDS[2], day }
    ]

    const week = weekOf({ game: { ...newGameBook(), playDays, friends }, mealBook: {}, now: NOON })
    const quiet = weekOf({ game: { ...newGameBook(), playDays }, mealBook: {}, now: NOON })

    expect(week.postcards).toEqual({ count: 2 })
    expect(week.lines).toContain('Postcards from friends: 2.')
    expect(quiet.postcards).toBeNull()
  })
})
