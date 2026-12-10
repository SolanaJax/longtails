import { describe, expect, it } from 'vitest'
import { demoCardsOn } from '@/app/lib/demo'
import { newGameBook } from '@/app/lib/game/book'
import { hasMonthOf, isBackedPet, lightPetOf } from '@/app/lib/game/lightPet'
import { gameViewOf } from '@/app/lib/game/view'
import { LADDER } from '@/app/lib/plan/ladder'
import { finishLadderIn, finishPlanIn } from '@/app/lib/school/rules'

const NOON = Date.UTC(2026, 11, 9, 12)

const sampleOn = (day) => Object.values(demoCardsOn(day)).map((card) => card.state)

const bySymbol = (pets, symbol) => pets.find((pet) => pet.symbol === symbol)

describe('backed pets and Beat the plan', () => {
  it('gives a stablecoin or a staking token no month', () => {
    const coin = { hasPool: true, priceUsd: 1 }

    expect(hasMonthOf({ ...coin, backing: 'stablecoin' })).toBe(false)
    expect(hasMonthOf({ ...coin, backing: 'staking' })).toBe(false)
    expect(hasMonthOf({ ...coin, isStablecoin: true })).toBe(false)
    expect(hasMonthOf({ ...coin, backing: 'wrapped' })).toBe(true)
    expect(hasMonthOf({ ...coin, backing: null })).toBe(true)
    expect(hasMonthOf({ ...coin, backing: 'staking', hasMonth: true })).toBe(false)
  })

  it('keeps the sample SUSD and STDY out, flagged as stablecoins', () => {
    const pets = sampleOn(1)

    for (const symbol of ['SUSD', 'STDY']) {
      const pet = bySymbol(pets, symbol)
      const light = lightPetOf(pet)

      expect(pet.backing).toBe('stablecoin')
      expect(isBackedPet(light)).toBe(true)
      expect(light.hasMonth).toBe(false)
    }

    expect(lightPetOf(bySymbol(pets, 'OAK')).hasMonth).toBe(true)
  })

  it('never lets Next or the view send a backed pet to a round', () => {
    const pets = new Map(sampleOn(1).map((pet) => [pet.address, lightPetOf(pet)]))
    const view = gameViewOf({ game: newGameBook(), care: {}, pets, now: NOON })
    const susd = bySymbol([...pets.values()], 'SUSD').address

    expect(view.pets[susd]).toMatchObject({ planPays: false, hasMonth: false, backed: true })
    expect(view.next.kind === 'plan' && view.next.mint === susd).toBe(false)
  })

  it('refuses a plan round or a ladder month on a backed pet', () => {
    const pets = new Map(sampleOn(1).map((pet) => [pet.address, lightPetOf(pet)]))
    const world = { game: newGameBook(), care: {}, pets, now: NOON }
    const stdy = bySymbol([...pets.values()], 'STDY').address
    const result = { paid: 1, planPaid: 1.1, fed: 5 }

    expect(finishPlanIn(world, stdy, result).change).toEqual({ ok: false, reason: 'backed' })
    expect(finishLadderIn(world, stdy, LADDER[0].key, result).change.reason).toBe('backed')
  })
})
