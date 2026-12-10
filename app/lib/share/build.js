import { attentionRowOf, healthOf, isGhost, lookCountOf, popOrder } from '@/app/lib/attention'
import { weekGradeOf } from '@/app/lib/game/week'
import { HABITAT_OTHERS } from '@/app/lib/share/kinds'
import { sharePetOf, smallPetOf } from '@/app/lib/share/pet'

// Card builders for the cards whose fields take a sum or a rule: the habitat, a Beat the plan
// round, the week and the week test. The other cards take the game's numbers as they are (see
// the kinds in share/kinds.js).

const HEALTH_NEEDS = ['weak', 'unwell']

// A health number only when the engine knows it (healthOf), else null.
const healthNumberOf = (state) => {
  const health = healthOf(state)

  return health === null ? null : Math.max(0, Math.min(100, Math.round(health)))
}

// What the card says about the pet that needs the player most. While its check-up question
// waits the habitat names no trouble, so neither does the card: it only wants a check-up.
const needOf = (first, waiting) => {
  if (waiting.has(first.address)) return { need: 'checkup', health: null }

  const need = attentionRowOf(first)?.reason ?? null
  const health = HEALTH_NEEDS.includes(need) ? healthNumberOf(first) : null

  return { need, health }
}

const noLook = () => ({})

const COUNT_MOST = 9999

const countOf = (count, fallback) => {
  const known = Number.isInteger(count) && count >= 0 ? count : fallback

  return Math.min(COUNT_MOST, known)
}

/**
 * The habitat card for a wallet's pets. `wallet` is only for a player who chose to show their
 * address; leave it null otherwise. Null when there is no pet to draw. It draws the pet that
 * needs the player most and up to 5 more, in the habitat's own order (popOrder).
 *
 * Its counts are the header's own: pass `counts` as the header has them (HabitatHeader
 * worthText and ghostTextOf), never the length of a list that is cut short. Without them the
 * card counts `states`. The pets that need a look are split as the header splits them
 * (lookCountOf with the same `waiting` and `answered`): "3 check-ups, 3 unwell".
 * @param {Object[]} states The wallet's PetStates, ghosts in
 * @param {{ wallet?: string|null, lookOf?: Function, waiting?: Iterable<string>,
 *   answered?: Iterable<string>, counts?: { pets?: number, untraded?: number,
 *   cantSell?: number, ghosts?: number }, popular?: boolean }} [options] `lookOf(state)`
 *   gives the pet's { level, wear }. `waiting` the mints whose check-up question waits
 *   (isCheckupWaiting), `answered` those whose check-up was answered today
 *   (game.pets[mint].checkup.answeredToday). `counts.pets` the pets shown, `untraded`
 *   habitat.totals.untraded, `cantSell` habitat.totals.cantSell, `ghosts`
 *   habitat.ghostsTotal. `popular` true for the popular coins' habitat (/w/popular): its bags
 *   are pretend, so the card says "Popular coins as pets", never "my", and carries no wallet
 */
export const habitatCardOf = (states, options = {}) => {
  const { wallet = null, lookOf = noLook, counts = {}, popular = false } = options
  const waiting = new Set(options.waiting ?? [])
  const answered = new Set(options.answered ?? [])
  const all = Array.isArray(states) ? states : []
  const living = all.filter((state) => !isGhost(state))
  const ordered = popOrder(living)
  const first = ordered[0] ?? all[0]
  if (!first) return null

  const pet = sharePetOf(first, lookOf(first))
  if (!pet) return null

  const { need, health } = needOf(first, waiting)
  const looks = lookCountOf(living, waiting, answered)
  const pets = Math.max(countOf(counts.pets, living.length), looks.total)

  const others = ordered
    .slice(1)
    .map((state) => smallPetOf(state, lookOf(state)))
    .filter(Boolean)
    .slice(0, HABITAT_OTHERS)

  return {
    kind: 'habitat',
    pets,
    unwell: looks.rest,
    ghosts: countOf(counts.ghosts, all.length - living.length),
    need,
    health,
    pet,
    wallet: popular ? null : wallet,
    checkups: looks.waiting,
    untraded: Math.min(pets, countOf(counts.untraded, 0)),
    cantSell: countOf(counts.cantSell, 0),
    others,
    popular: popular === true
  }
}

/**
 * The card for one Beat the plan round, from the round's result (plan/round.js resultOf).
 * Null for a round that does not count.
 * @param {{ outcome: string, by: number, counts?: boolean }} result
 * @param {Object} pet A card pet (sharePetOf)
 */
export const planCardOf = (result, pet) => {
  if (!result || result.counts === false) return null

  const tenths = Math.round(Number((result.by * 1000).toPrecision(12)))
  const by = result.outcome === 'tie' ? 0 : Math.min(9999, Math.max(1, tenths))

  return { kind: 'plan', outcome: result.outcome, by, pet }
}

/**
 * The "My week" card from the game's week (game/week.js weekOf), or null without a pet to draw
 * or a day played.
 * @param {Object} week
 * @param {Object|null} pet A card pet (sharePetOf)
 */
export const weekCardOf = (week, pet) => {
  if (!pet || !(week?.playDays >= 1)) return null

  return {
    kind: 'week',
    playDays: Math.min(7, week.playDays),
    right: week.guesses?.right ?? 0,
    total: week.guesses?.total ?? 0,
    flat: week.guesses?.flat ?? 0,
    planRounds: week.plan?.rounds ?? 0,
    passed: week.rounds?.passed ?? 0,
    months: week.ladder?.cleared ?? 0,
    pet,
    fed: week.meals?.fed ?? 0
  }
}

// Only a pass is offered for sharing: the grades from 6 right of 8 up.
const SHARED_GRADES = ['top', 'strong']

/**
 * The week test card, or null when the test is not a pass (weekGradeOf gives "Full marks" or
 * "Strong week": at least 3 in 4 right first time) or there is no pet to draw.
 * @param {{ week: number, right: number, of: number }} test
 * @param {Object|null} pet A card pet (sharePetOf)
 */
export const weekTestCardOf = ({ week, right, of }, pet) => {
  if (!pet || !Number.isFinite(week) || !(of > 0)) return null
  if (!SHARED_GRADES.includes(weekGradeOf(right, of).grade)) return null

  return { kind: 'weekTest', week, right, of, pet }
}
