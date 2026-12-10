import { appetiteLevelOf } from '@/app/lib/attention'
import { maskName } from '@/app/lib/format'
import { sampleUsualMoveOf } from '@/app/lib/game/sampleMoves'
import { isCantSell } from '@/app/lib/habitat/copycats'
import { BACKING } from '@/app/lib/pet/engine/backing'
import { CONDITION } from '@/app/lib/pet/engine/names'

// The light pet the game's rules and view read (useGame), so they do not rerun on every price
// tick. Pure.

const isChange24h = (vital) => vital.key === 'change24h'

// The 24 hour move in whole percent, for a settled guess's line. Whole, so a small price tick
// does not rerun the hook.
const wholeMoveOf = (pet) => {
  const value = (pet.vitals ?? []).find(isChange24h)?.value

  return Number.isFinite(value) ? Math.round(value) : null
}

// A sample pet's usual 24 hour move comes from the sample's past days. A real wallet's pets have
// none here: the visits learn it (rules.js usualMoveFor).
const usualMoveOfPet = (pet) => {
  return Number.isFinite(pet.sampleDay) ? sampleUsualMoveOf(pet.address, pet.sampleDay) : null
}

// A stablecoin's month is flat and a staking token's is SOL's with a little on top, so neither
// teaches anything in Beat the plan or the ladder.
const NO_MONTH_BACKINGS = [BACKING.stablecoin, BACKING.staking]

/**
 * A pet backed by a dollar or by staked SOL: no Beat the plan month, no ladder month, never
 * picked by Next or offered by the picker. Works on a full pet or a light one.
 * @param {{ backing?: string|null, isStablecoin?: boolean }} pet
 */
export const isBackedPet = (pet) => {
  return pet.isStablecoin === true || NO_MONTH_BACKINGS.includes(pet.backing ?? null)
}

// A month of "Beat the plan" needs prices: a sample pet's own past days while it has a price,
// a real coin's chart from its main pool. Never a backed pet (isBackedPet). Works on a full pet
// or a light one.
export const hasMonthOf = (pet) => {
  if (isBackedPet(pet)) return false
  if (typeof pet.hasMonth === 'boolean') return pet.hasMonth

  return Number.isFinite(pet.sampleDay) ? pet.priceUsd > 0 : pet.hasPool === true
}

/**
 * Only what the rules read from a pet. `hasMonth`: a month of "Beat the plan" can be played on
 * it (hasMonthOf).
 * @param {import('@/app/lib/pet/contract').PetState} pet
 */
export const lightPetOf = (pet) => ({
  address: pet.address,
  symbol: pet.symbol ? maskName(pet.symbol) : null,
  mood: pet.mood,
  move24h: wholeMoveOf(pet),
  stage: pet.stage,
  isStablecoin: pet.isStablecoin === true,
  backing: pet.backing ?? null,
  asleep: (pet.conditions ?? []).includes(CONDITION.ASLEEP),
  conditions: pet.conditions ?? [],
  appetite: { level: appetiteLevelOf(pet) },
  cantSell: isCantSell(pet),
  health: Number.isFinite(pet.health) ? pet.health : null,
  sampleDay: pet.sampleDay ?? null,
  usualMove: usualMoveOfPet(pet),
  hasMonth: hasMonthOf(pet)
})
