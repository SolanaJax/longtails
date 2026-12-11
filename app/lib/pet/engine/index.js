import { appetiteOf } from '@/app/lib/pet/engine/appetite'
import { conditionsOf } from '@/app/lib/pet/engine/conditions'
import { deathOf, isDead } from '@/app/lib/pet/engine/death'
import { energyFor, energyTextFor } from '@/app/lib/pet/engine/energy'
import { headlineKindOf, headlineOf } from '@/app/lib/pet/engine/headline'
import { healthOf, judgeHealth } from '@/app/lib/pet/engine/health'
import { kindOf } from '@/app/lib/pet/kind'
import { moodOf } from '@/app/lib/pet/engine/mood'
import { MOOD, STAGE } from '@/app/lib/pet/engine/names'
import { healthPartsOf } from '@/app/lib/pet/engine/parts'
import { seedOf } from '@/app/lib/pet/engine/seed'
import { numberOrNull, readSignals } from '@/app/lib/pet/engine/signals'
import { stageOf } from '@/app/lib/pet/engine/stage'
import { vitalsOf } from '@/app/lib/pet/engine/vitals'
import { shortAddress } from '@/app/lib/pet/engine/words'

export { isDead }
export { isHealthKnown } from '@/app/lib/pet/engine/health'

// A ghost has no mood or conditions. The contract still needs a mood, so it gets calm, and it
// shows no energy and no health.
const GHOST_TRAITS = {
  mood: { mood: MOOD.CALM, baseMood: MOOD.CALM, nudged: false },
  conditions: [],
  energy: 0,
  energyText: 'Nobody trades it any more.',
  health: 0
}

const livingTraits = ({ signals, judgements }) => ({
  mood: moodOf(signals),
  conditions: conditionsOf(signals),
  energy: energyFor(signals),
  energyText: energyTextFor(signals),
  health: healthOf(judgements)
})

const holdingOf = (holding, signals) => {
  if (!holding) return null

  return {
    amount: numberOrNull(holding.amount) ?? 0,
    valueUsd: signals.bagValue,
    listedValueUsd: signals.listedValue,
    acquiredAt: numberOrNull(holding.acquiredAt)
  }
}

// A symbol with no letter or digit in it ("◎") says nothing on screen: the short address does.
const isReadable = (ticker) => /[\p{L}\p{N}]/u.test(ticker ?? '')

const buildPet = ({ snapshot, holding, history, now, firstSeenAt }) => {
  const { address: mint, name, symbol: ticker, imageUrl, palette, fetchedAt } = snapshot ?? {}
  const { logoPixels = null } = snapshot ?? {}
  const { description = null, categories = null } = snapshot ?? {}
  const address = String(mint ?? '')
  const signals = readSignals({ snapshot, holding, history, now })
  const judgements = judgeHealth(signals)
  const death = deathOf(snapshot)
  const traits = death ? GHOST_TRAITS : livingTraits({ signals, judgements })
  const symbol = isReadable(ticker) ? ticker : shortAddress(address)

  const vitals = vitalsOf({
    snapshot,
    signals,
    judgements,
    holding,
    mood: traits.mood,
    isGhost: Boolean(death)
  })

  const healthParts = death
    ? []
    : healthPartsOf({ judgements, vitals, signals })

  const pet = {
    address,
    name: name || symbol,
    symbol,
    imageUrl: imageUrl ?? null,
    palette: palette ?? null,
    logoPixels: logoPixels ?? null,
    seed: seedOf(address),
    kind: kindOf({
      name: name ?? null,
      symbol: ticker ?? null,
      description: description ?? null,
      categories: categories ?? []
    }),
    stage: death ? STAGE.GHOST : stageOf({ holding, firstSeenAt, now }),
    isStablecoin: signals.isStablecoin,
    backing: signals.backing ?? null,
    rwa: signals.rwa ?? null,
    priceUsd: signals.priceUsd,
    dailyPrices: snapshot?.dailyPrices ?? null,
    sampleMonth: snapshot?.sampleMonth ?? null,
    hasPool: Boolean(snapshot?.topPoolAddress),
    mood: traits.mood.mood,
    energy: traits.energy,
    energyText: traits.energyText,
    health: traits.health,
    healthParts,
    conditions: traits.conditions,
    vitals,
    headline: '',
    holding: holdingOf(holding, signals),
    updatedAt: numberOrNull(fetchedAt) ?? now
  }

  const appetite = appetiteOf({ pet, signals, mood: traits.mood })

  return { pet: { ...pet, appetite }, signals, judgements, death, mood: traits.mood }
}

/**
 * Turns one token's data into a pet. Pure: the same input always gives the same pet.
 * `firstSeenAt` is optional: when the purchase date is unknown, the stage counts from it.
 * @returns {import('@/app/lib/pet/contract').PetState}
 */
export const derivePetState = ({ snapshot, holding = null, history = [], now, firstSeenAt }) => {
  const context = buildPet({ snapshot, holding, history, now, firstSeenAt })

  return { ...context.pet, headline: headlineOf(context) }
}

// Which headline row won. For tests and the pet lab, not part of the PetState.
export const headlineKindFor = (input) => {
  const { snapshot, holding = null, history = [], now, firstSeenAt } = input
  const context = buildPet({ snapshot, holding, history, now, firstSeenAt })

  return headlineKindOf(context)
}
