import { describe, expect, it } from 'vitest'
import { newGameBook, parseGameBook } from '@/app/lib/game/book'
import {
  SUNDIAL,
  THINGS,
  buyThingIn,
  thingsViewOf,
  withWonThing
} from '@/app/lib/game/things'

const NOON = Date.UTC(2026, 11, 7, 12)

const worldOf = (game = {}) => ({
  game: { ...newGameBook(), ...game },
  care: {},
  pets: new Map(),
  now: NOON
})

describe('things', () => {
  it('are listed cheapest first, each key once', () => {
    const prices = THINGS.map((thing) => thing.price)

    expect(prices).toEqual([...prices].sort((a, b) => a - b))
    expect(new Set(THINGS.map((thing) => thing.key)).size).toBe(THINGS.length)
  })
})

describe('a won thing', () => {
  it('is owned once, kept by the book, shown as owned, and never sold', () => {
    const won = withWonThing(withWonThing(newGameBook(), SUNDIAL), SUNDIAL)
    const view = thingsViewOf({ ...won, treats: 500 })
    const saved = parseGameBook(JSON.stringify(won))

    expect(won.things).toEqual(['sundial'])
    expect(saved.things).toEqual(['sundial'])
    expect(view.owned).toEqual(['sundial'])
    expect(view.shop.map((thing) => thing.key)).not.toContain('sundial')
    expect(view.next.key).toBe('ball')
    expect(buyThingIn(worldOf({ treats: 500 }), SUNDIAL).change)
      .toEqual({ ok: false, reason: 'won' })

    expect(withWonThing(newGameBook(), 'ball').things).toEqual([])
  })
})

describe('buyThingIn', () => {
  it('takes the treats and keeps the thing, in the order bought', () => {
    const first = buyThingIn(worldOf({ treats: 30 }), 'flowers')
    const second = buyThingIn({ ...worldOf(), game: first.game }, 'ball')

    expect(first.change).toEqual({ ok: true, treats: -12, key: 'flowers' })
    expect(second.game).toMatchObject({ treats: 10, things: ['flowers', 'ball'] })
  })

  it('refuses an unknown thing, one owned and one it cannot pay for', () => {
    expect(buyThingIn(worldOf({ treats: 99 }), 'castle').change)
      .toEqual({ ok: false, reason: 'unknown' })

    expect(buyThingIn(worldOf({ treats: 99, things: ['ball'] }), 'ball').change)
      .toEqual({ ok: false, reason: 'owned' })

    expect(buyThingIn(worldOf({ treats: 7 }), 'ball').change)
      .toEqual({ ok: false, reason: 'noTreats' })
  })

  it('is kept by the game book, and an unknown key is dropped', () => {
    const { game } = buyThingIn(worldOf({ treats: 8 }), 'ball')
    const saved = JSON.stringify({ ...game, things: [...game.things, 'castle', 'ball'] })

    expect(parseGameBook(saved).things).toEqual(['ball'])
  })
})

describe('thingsViewOf', () => {
  it('shows the shop and the next thing with the treats to go', () => {
    const view = thingsViewOf({ ...newGameBook(), treats: 10, things: ['ball'] })

    expect(view.owned).toEqual(['ball'])
    expect(view.shop[0])
      .toEqual({ key: 'ball', name: 'Ball', price: 8, owned: true, canBuy: false })

    expect(view.shop[1]).toMatchObject({ key: 'flowers', owned: false, canBuy: false })
    expect(view.next).toEqual({
      key: 'flowers',
      name: 'Flowers',
      a: 'flowers',
      price: 12,
      toGo: 2
    })
  })

  it('has no next thing once all are owned', () => {
    const all = THINGS.map((thing) => thing.key)

    expect(thingsViewOf({ ...newGameBook(), things: all }).next).toBeNull()
  })
})
