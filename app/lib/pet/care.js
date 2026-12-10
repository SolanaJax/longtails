import { isHealthKnown } from '@/app/lib/pet/engine/health'
import {
  APPETITE,
  CONDITION,
  MOOD,
  NEED,
  STAGE
} from '@/app/lib/pet/engine/names'
import { isMealDue } from '@/app/lib/pet/meals'

// Care rules. Pure: time always comes in as `now`, and records are never changed in place.
// Days are UTC days. Answering any need, or any play (a treat, a walk, a guess, a lucky pat, a
// question answered), counts as a day together. A pet is never cross with you for being away:
// nothing is lost, and it never turns its back.
//
// Answering a need is a day together, never bond: bond follows thinking, in the game rules
// (game/rules.js, school/). A meal, real or pretend, earns nothing, so money never buys bond.
// Bond has no cap: its levels are in game/levels.js.

export const CHECKUP_HEALTH_BELOW = 60

// What counts as a day together, for the screens next to the count.
export const DAYS_TOGETHER_LINE = 'A day counts when you do anything with it: a gm, a treat, a ' +
  'pat, a walk, a guess or a question.'

// The bond each need's answer gives: none. Kept for the screens that add it up.
export const BOND_GAINS = {}

// A pet only asks for food when its meal plan is due. A dip or a jump never makes it ask: the
// move stays on the sheet, with both sides.
export const MONEY_NEEDS = [
  NEED.SKIP,
  NEED.MEAL
]

export const NEED_PROMPTS = {
  [NEED.GREET]: 'gm. Got a sec?',
  [NEED.COMFORT]: 'Rough day. Stay a minute?',
  [NEED.CELEBRATE]: 'I\'m pumping today. Look at me go.',
  [NEED.CHECKUP]: 'Something looks off with me. Check me over?',
  [NEED.READ]: 'There\'s news about me.',
  [NEED.REST]: 'Hardly anyone trades me. Nap time.',
  [NEED.FAREWELL]: 'I didn\'t make it. Lay me to rest?',
  [NEED.MEAL]: 'Meal time. The usual?',
  [NEED.SKIP]: 'Meal time, but I feel sick.'
}

// A pet says how it feels, never what to do with money. Where a money need's reason shows, this
// line goes with it, so both sides are said.
export const NEED_SIDES = {
  [NEED.MEAL]: 'Your plan buys the same dollars each time, whatever the price did.',
  [NEED.SKIP]: 'Skipping keeps your streak while it is sick. The plan carries on after.'
}

export const utcDayOf = (ms) => {
  if (!Number.isFinite(ms)) return null

  return new Date(ms).toISOString().slice(0, 10)
}

export const newCareRecord = (now) => ({
  bond: 0,
  daysTogether: 0,
  lastCheckInDay: null,
  firstSeenAt: now,
  answered: {}
})

const recordOrNew = (careRecord, now) => careRecord ?? newCareRecord(now)

// Play (a treat, a walk) is a day together too, but only answering a need is a check-in, so the
// pet still asks for its gm after a walk.
const checkedInToday = (careRecord, now) => {
  const today = utcDayOf(now)
  const isToday = (answeredAt) => utcDayOf(answeredAt) === today

  return Object.values(careRecord.answered ?? {}).some(isToday)
}

const answeredToday = (careRecord, kind, now) => {
  const answeredAt = careRecord.answered?.[kind]

  if (!Number.isFinite(answeredAt)) return false

  return utcDayOf(answeredAt) === utcDayOf(now)
}

// A pet used to turn its back after 3 days away. That hid the face the game is read from and
// punished a wallet with many coins, so it never does. Kept for the screens that still ask.
export const isSulking = () => false

const isGhost = (pet) => pet.stage === STAGE.GHOST
const isAlive = (pet) => !isGhost(pet)
const hasCondition = (pet, condition) => pet.conditions.includes(condition)

const TROUBLE_CONDITIONS = [
  CONDITION.THIN,
  CONDITION.PACKING,
  CONDITION.STUCK
]

// A pet too sick to eat asks for a check-up too.
export const needsCheckup = (pet) => {
  const weak = isHealthKnown(pet) && pet.health < CHECKUP_HEALTH_BELOW
  const inTrouble = TROUBLE_CONDITIONS.some((condition) => hasCondition(pet, condition))
  const sick = appetiteLevelOf(pet) === APPETITE.SICK

  return isAlive(pet) && (weak || inTrouble || sick)
}

const isDown = (pet) => {
  const down = pet.mood === MOOD.SAD || pet.mood === MOOD.DEVASTATED

  return isAlive(pet) && down
}

const isEcstatic = (pet) => isAlive(pet) && pet.mood === MOOD.ECSTATIC
const hasNews = (pet) => isAlive(pet) && hasCondition(pet, CONDITION.NEWS)
const isAsleep = (pet) => isAlive(pet) && hasCondition(pet, CONDITION.ASLEEP)
const wantsGreeting = (pet, careRecord, now) => isAlive(pet) && !checkedInToday(careRecord, now)

// A pet state from before appetites existed has none.
const appetiteLevelOf = (pet) => pet.appetite?.level ?? APPETITE.NONE

const EATING_LEVELS = [
  APPETITE.HUNGRY,
  APPETITE.PECKISH,
  APPETITE.FULL
]

const canEat = (pet) => isAlive(pet) && EATING_LEVELS.includes(appetiteLevelOf(pet))
const isSick = (pet) => isAlive(pet) && appetiteLevelOf(pet) === APPETITE.SICK

const wantsMeal = (pet, careRecord, now, mealRecord) => canEat(pet) && isMealDue(mealRecord, now)
const wantsSkip = (pet, careRecord, now, mealRecord) => isSick(pet) && isMealDue(mealRecord, now)

// Most urgent first. Every matching row becomes a need, unless it was answered today. Food
// comes only from the meal plan.
const NEED_ROWS = [
  { kind: NEED.FAREWELL, isMatch: isGhost },
  { kind: NEED.CHECKUP, isMatch: needsCheckup },
  { kind: NEED.SKIP, isMatch: wantsSkip },
  { kind: NEED.MEAL, isMatch: wantsMeal },
  { kind: NEED.COMFORT, isMatch: isDown },
  { kind: NEED.READ, isMatch: hasNews },
  { kind: NEED.CELEBRATE, isMatch: isEcstatic },
  { kind: NEED.REST, isMatch: isAsleep },
  { kind: NEED.GREET, isMatch: wantsGreeting }
]

const isMoneyRow = (row) => MONEY_NEEDS.includes(row.kind)

// The meal log says when a planned meal is done, so these come back with the next meal, even
// on the same day.
const LOGGED_NEEDS = [
  NEED.MEAL,
  NEED.SKIP
]

const wasAnswered = (record, kind, now) => {
  return !LOGGED_NEEDS.includes(kind) && answeredToday(record, kind, now)
}

// Keeps the first money need and drops the others, so the pet never asks to buy and sell at once.
const oneMoneyNeed = (row, index, rows) => !isMoneyRow(row) || rows.findIndex(isMoneyRow) === index

/**
 * What the pet asks for now, most urgent first. `mealRecord` is the pet's meal plan and log
 * (see pet/meals.js), or null when it has none.
 * @returns {import('@/app/lib/pet/contract').Need[]}
 */
export const needsOf = (petState, careRecord, now, mealRecord = null) => {
  const record = recordOrNew(careRecord, now)

  const isOpen = (row) => {
    const wanted = row.isMatch(petState, record, now, mealRecord)

    return wanted && !wasAnswered(record, row.kind, now)
  }

  return NEED_ROWS
    .filter(isOpen)
    .filter(oneMoneyNeed)
    .map((row) => ({
      kind: row.kind,
      prompt: NEED_PROMPTS[row.kind],
      sides: NEED_SIDES[row.kind] ?? null
    }))
}

// Days together only ever go up: a missed day pauses them, it never resets them.
const togetherOn = (careRecord, today) => ({
  ...careRecord,
  daysTogether: careRecord.lastCheckInDay === today
    ? careRecord.daysTogether
    : careRecord.daysTogether + 1,
  lastCheckInDay: today
})

/**
 * Counts today as a day together and adds `points` to the bond. For play that is not a need:
 * a treat, a walk, a guess or a lucky pat.
 */
export const addBond = (careRecord, points, now) => {
  const record = togetherOn(recordOrNew(careRecord, now), utcDayOf(now))

  return { ...record, bond: record.bond + points }
}

const NEED_KINDS = Object.values(NEED)

// Answers a need: a day together, and the time, so the pet stops asking. No bond.
export const applyCare = (careRecord, needKind, now) => {
  const record = recordOrNew(careRecord, now)

  if (!NEED_KINDS.includes(needKind)) return record
  if (answeredToday(record, needKind, now)) return record

  return {
    ...addBond(record, BOND_GAINS[needKind] ?? 0, now),
    answered: { ...record.answered, [needKind]: now }
  }
}

const SICK_HEALTH_BELOW = 50

const isBadVital = (vital) => vital.verdict === 'bad' && Boolean(vital.explanation)

const isWeak = (pet) => isHealthKnown(pet) && pet.health < SICK_HEALTH_BELOW

// For a pet in trouble with no bad check-up row to quote.
const CONDITION_TROUBLE = {
  [CONDITION.THIN]: 'Its pools shrank a lot in the last day.',
  [CONDITION.PACKING]: 'A few wallets are selling a lot of it.',
  [CONDITION.STUCK]: 'Your bag is big next to its pools.'
}

// What is wrong with a pet in trouble, with a number where there is one: its health when it is
// low, then the first bad check-up row, or else the condition.
const troubleWordsOf = (pet) => {
  const health = isWeak(pet) ? `Health ${ Math.round(pet.health) } of 100.` : null
  const bad = (pet.vitals ?? []).find(isBadVital)
  const condition = pet.conditions.find((name) => CONDITION_TROUBLE[name])
  const reason = bad?.explanation ?? CONDITION_TROUBLE[condition] ?? null
  const words = [health, reason].filter(Boolean)

  return words.length > 0 ? words.join(' ') : 'Something in its numbers is off.'
}

const isInTrouble = (pet) => {
  const weak = isWeak(pet)
  const troubled = TROUBLE_CONDITIONS.some((condition) => hasCondition(pet, condition))

  return weak || troubled || appetiteLevelOf(pet) === APPETITE.SICK
}

// The sheet's line when the pet asks for nothing, first match wins.
const QUIET_ROWS = [
  { isMatch: isGhost, line: () => 'Resting. Nothing it needs from you.' },
  {
    isMatch: isInTrouble,
    line: (pet) => `${ troubleWordsOf(pet) } Open its check-up for the rest.`
  },
  { isMatch: () => true, line: () => 'Nothing it needs right now. Say gm any time.' }
]

/**
 * The line under the dock when the pet asks for nothing. A pet in trouble (health under 50,
 * sick, thin, packing or stuck) says what is wrong and points at its check-up: "Health 0 of
 * 100. Only $340 traded in the last 24 hours, so it is very quiet. Open its check-up for the
 * rest." A ghost rests, any other pet waits for a gm.
 * @param {Object} pet A PetState
 */
export const quietLineOf = (pet) => {
  const safe = { ...pet, conditions: pet.conditions ?? [] }

  return QUIET_ROWS.find((row) => row.isMatch(safe)).line(safe)
}
