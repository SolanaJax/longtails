import { describe, expect, it } from 'vitest'
import { demoCardsOn, demoChart, demoHabitat } from '@/app/lib/demo'
import { guessMoveOf, guessOutcomeOf, takesGuesses } from '@/app/lib/game/rules'
import { MOVING_SAMPLES, storyOn } from '@/app/lib/sample/days'

const DAYS = Array.from({ length: 31 }, (_, index) => index + 1)

const habitats = DAYS.map((day) => demoHabitat(day))

const statesOn = (day) => habitats[day - 1].pets.map((card) => card.state)

const vitalOf = (state, key) => state.vitals.find((vital) => vital.key === key)?.value ?? null

describe('the sample coins', () => {
  it.each([1, 2, 5, 30])('are each their own coin on day %s: no shared price, cap and volume', (day) => {
    const cards = habitats[day - 1].pets
    const sameness = (card) => {
      const { priceUsd, marketCapUsd } = card.facts

      return `${ priceUsd }|${ marketCapUsd }|${ vitalOf(card.state, 'volume') }`
    }

    expect(new Set(cards.map(sameness)).size).toBe(cards.length)
  })

  // A number is shown when it has a digit that is not 0 and is not "<0.1%".
  const isShownNumber = (display) => /[1-9]/.test(display) && !display.startsWith('<')

  // Every number on a sheet that two sample coins show the same, as "key value: A, B".
  const sharedOn = (day, keys) => {
    const cards = habitats[day - 1].pets
    const lines = []

    for (const key of keys) {
      const coins = new Map()

      for (const { state } of cards) {
        const display = state.vitals.find((vital) => vital.key === key)?.display ?? ''
        if (!isShownNumber(display)) continue

        coins.set(display, [...(coins.get(display) ?? []), state.symbol])
      }

      const shared = [...coins].filter(([, symbols]) => symbols.length > 1)
      lines.push(...shared.map(([display, symbols]) => `${ key } ${ display }: ${ symbols }`))
    }

    return lines
  }

  // What a coin is, which stays from day to day.
  const FACT_KEYS = ['trades', 'liquidity', 'liquidityChange', 'gtScore', 'topHolders', 'holders']

  // What moves each day. Two coins can move the same on a later day, as real coins do, and a
  // lesson only compares pets that are clearly apart, so these are checked on day 1.
  const MOVE_KEYS = ['change24h', 'change1h', 'volume', 'marketCap', 'peg']

  it.each(DAYS)('show no fact two coins share on day %s: trades, pools, holders, score', (day) => {
    expect(sharedOn(day, FACT_KEYS)).toEqual([])
  })

  it('show no number two coins share on day 1', () => {
    expect(sharedOn(1, [...FACT_KEYS, ...MOVE_KEYS])).toEqual([])
  })

  it.each([1, 2, 7, 30])('have bags that add up to the wallet on day %s', (day) => {
    const { pets, totals } = habitats[day - 1]
    const isSellable = (card) => card.cantSell === null
    const values = pets.filter(isSellable).map((card) => card.state.holding.valueUsd)
    const sum = values.reduce((total, value) => total + value, 0)

    expect(sum).toBeCloseTo(totals.valueUsd, 6)
    expect(totals.cantSell).toBe(pets.length - pets.filter(isSellable).length)

    // A big bag's value can be what one sale fetches: its listed value is amount times price.
    for (const card of pets) {
      const { amount, valueUsd, listedValueUsd = valueUsd } = card.state.holding

      expect(listedValueUsd).toBeCloseTo(amount * card.facts.priceUsd, 4)
    }
  })

  it('give the same numbers for the same day, and new ones the next day', () => {
    expect(demoHabitat(4)).toEqual(habitats[3])
    expect(statesOn(4).map((pet) => pet.mood)).not.toEqual(statesOn(5).map((pet) => pet.mood))
  })

  it('move by their own 24 hour change from one day to the next', () => {
    const today = demoCardsOn(6)
    const yesterday = demoCardsOn(5)

    for (const key of MOVING_SAMPLES) {
      const change = (today[key].facts.priceUsd / yesterday[key].facts.priceUsd - 1) * 100

      expect(change, key).toBeCloseTo(vitalOf(today[key].state, 'change24h'), 6)
    }
  })

  it('keep the stablecoins and ghosts as they are', () => {
    for (const key of ['stablecoin', 'depeggedStablecoin', 'deadToken', 'noPoolToken']) {
      expect(demoCardsOn(9)[key].facts.priceUsd).toBe(demoCardsOn(1)[key].facts.priceUsd)
    }
  })

  const outcomeOf = (pet) => guessOutcomeOf(guessMoveOf(pet))

  const pairs = DAYS.slice(0, 30).flatMap((day) => {
    const tomorrow = new Map(statesOn(day + 1).map((pet) => [pet.address, pet]))

    return statesOn(day).filter(takesGuesses).map((pet) => [pet, tomorrow.get(pet.address)])
  })

  it('make a guess a real guess: copying today\'s move is right a third to a half of the time', () => {
    const isSameMove = ([today, tomorrow]) => outcomeOf(today) === outcomeOf(tomorrow)
    const share = pairs.filter(isSameMove).length / pairs.length

    expect(pairs.length).toBeGreaterThan(300)
    expect(share).toBeGreaterThanOrEqual(1 / 3)
    expect(share).toBeLessThanOrEqual(1 / 2)
  })

  it('split the moves a guess settles on about evenly into up, flat and down', () => {
    const outcomes = pairs.map(([, tomorrow]) => outcomeOf(tomorrow))
    const shareOf = (outcome) => {
      return outcomes.filter((each) => each === outcome).length / outcomes.length
    }


    for (const outcome of ['up', 'flat', 'down']) {
      expect(shareOf(outcome)).toBeGreaterThanOrEqual(0.28)
      expect(shareOf(outcome)).toBeLessThanOrEqual(0.4)
    }
  })
})

describe('the health parts', () => {
  // A part on the sheet jumps to the check-up row it comes from, so every part has one.
  it('each have a check-up row with the same key, every sample day', () => {
    const lost = Array.from({ length: 14 }, (_, index) => index + 1).flatMap((day) => {
      return Object.values(demoCardsOn(day)).flatMap(({ state }) => {
        const keys = new Set((state.vitals ?? []).map((vital) => vital.key))
        const isLost = (part) => !keys.has(part.key)

        return (state.healthParts ?? []).filter(isLost).map((part) => `${ day } ${ part.key }`)
      })
    })

    const sellers = Object.values(demoCardsOn(1)).find(({ state }) => {
      return (state.healthParts ?? []).some((part) => part.key === 'sellers')
    })

    expect(lost).toEqual([])
    expect(sellers.state.vitals.find((vital) => vital.key === 'sellers').label)
      .toBe('Who is selling')
  })
})

describe('the sample story', () => {
  const cardsByDay = DAYS.slice(0, 14).map((day) => demoCardsOn(day))

  const cardsOn = (day) => Object.entries(cardsByDay[day - 1])

  // The conditions the story moves. Moods and the conditions a price move brings (nervous,
  // packing) change most days anyway, so they are left out.
  const TOLD = ['thin', 'asleep', 'stuck']

  // What a player sees of a pet's state: its stage, its health in tens and the told conditions.
  const lookOf = ({ state }) => {
    const told = state.conditions.filter((condition) => TOLD.includes(condition))

    return `${ state.stage } ${ Math.floor(state.health / 10) } ${ told.join(',') }`
  }

  const changedOn = (day) => {
    const yesterday = new Map(cardsOn(day - 1).map(([key, card]) => [key, lookOf(card)]))

    return cardsOn(day)
      .filter(([key, card]) => lookOf(card) !== yesterday.get(key))
      .map(([key, card]) => `${ key }: ${ yesterday.get(key) } -> ${ lookOf(card) }`)
  }

  it.each([
    [3, 'thinToken'],
    [5, 'happyToken'],
    [7, 'slowRug'],
    [10, 'sleepyToken']
  ])('has something new to work out on day %s (%s)', (day, key) => {
    expect(changedOn(day).some((line) => line.startsWith(`${ key }:`)), changedOn(day)).toBe(true)
  })

  it('shows a liquidity change only on the day the pools change', () => {
    const poolsOn = (key, day) => storyOn(key, day).pools

    const wrong = DAYS.slice(1, 14).flatMap((day) => cardsOn(day).flatMap(([key, card]) => {
      const value = vitalOf(card.state, 'liquidityChange')
      if (value === null) return []

      const changed = poolsOn(key, day) !== poolsOn(key, day - 1)

      return changed === (value !== 0) ? [] : [`day ${ day } ${ key }: ${ value }`]
    }))

    expect(wrong).toEqual([])
  })

  it('has MRKT drain and turn into a ghost on day 7', () => {
    const stages = DAYS.slice(0, 14).map((day) => cardsByDay[day - 1].slowRug.state.stage)

    const prices = DAYS.slice(6, 14).map((day) => cardsByDay[day - 1].slowRug.facts.priceUsd)

    expect(stages.indexOf('ghost')).toBe(6)
    expect(stages.slice(6).every((stage) => stage === 'ghost')).toBe(true)
    expect(new Set(prices).size).toBe(1)
  })

  it('has DRIP get better and SUNNY get sick and better again', () => {
    const healthOf = (key) => cardsByDay.map((cards) => cards[key].state.health)
    const drip = healthOf('thinToken')

    expect(drip.slice(0, 2)).toEqual([70, 70])
    expect(drip[2]).toBeGreaterThan(70)
    expect(healthOf('happyToken').slice(3, 9)).toEqual([85, 60, 60, 75, 75, 85])
  })

  const rowOf = (day, key, row) => {
    return cardsByDay[day - 1][key].state.vitals.find((vital) => vital.key === row)
  }

  // The tester saw "3 wallets sold $32.1K" on days 2 to 4, once "a normal hour", once dumping,
  // and once "169% of the money in its pools".
  it('has MRKT\'s sellers move from day to day, and never sell a share past its pools', () => {
    const sellers = DAYS.slice(0, 7).map((day) => rowOf(day, 'slowRug', 'sellers'))
    const told = sellers.map((row) => row.explanation)
    const sold = told.map((text) => text.match(/\$[\d.]+K/)?.[0]).filter(Boolean)

    expect(sold).toHaveLength(3)
    expect(new Set(sold).size).toBe(sold.length)
    expect(told.filter((text) => /\d{3,}% of the money/.test(text))).toEqual([])
    expect(sellers.map((row) => row.verdict).slice(0, 4)).toEqual(['bad', 'good', 'bad', 'bad'])
  })

  it('has DRIP\'s trades move with its volume', () => {
    const trades = DAYS.slice(0, 7).map((day) => rowOf(day, 'thinToken', 'trades').value)

    expect(new Set(trades).size).toBe(trades.length)
  })

  // A pool holds the coin too, so its dollars fall with the price: by the square root of it.
  it('has FALL\'s pools fall with its -55% day', () => {
    const change = rowOf(1, 'devastatedToken', 'liquidityChange').value

    expect(rowOf(1, 'devastatedToken', 'change24h').value).toBe(-55)
    expect(change).toBeCloseTo((Math.sqrt(0.45) - 1) * 100, 0)
    expect(rowOf(1, 'devastatedToken', 'liquidityChange').verdict).toBe('watch')
  })
})

describe('the sample charts', () => {
  it('end at the day\'s price, and the long ones follow the sample\'s days', () => {
    const card = demoCardsOn(12).moonToken
    const day = demoChart(card, '24h')
    const month = demoChart(card, '30d')
    const yesterday = demoCardsOn(11).moonToken.facts.priceUsd

    expect(day.at(-1).close).toBe(card.facts.priceUsd)
    expect(month.at(-1).close).toBe(card.facts.priceUsd)
    expect(day[0].close / yesterday).toBeGreaterThan(0.95)
    expect(day[0].close / yesterday).toBeLessThan(1.05)
    expect(month[0].t).toBeLessThan(day[0].t)
    expect(demoChart(demoCardsOn(13).moonToken, '30d')).not.toEqual(month)
  })
})
