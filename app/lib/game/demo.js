import { DAY, HOUR } from '@/app/lib/format'
import { newGameBook, newPetGame } from '@/app/lib/game/book'
import { LEVEL_STARTS, lookOfLevel } from '@/app/lib/game/levels'
import { GUESS_LINE_PERCENT, GUESS_TREATS, guessOutcomeOf } from '@/app/lib/game/rules'
import { guessLineOf } from '@/app/lib/game/words'
import { newCareRecord, utcDayOf } from '@/app/lib/pet/care'
import { DEMO_CARDS, demoCardsOn } from '@/app/lib/demo'

// The sample habitat starts on its day 1 like a new player would: 3 treats, nothing done, and
// the happy coin 2 treats from its first look, so the first minute unlocks something. The
// welcome back card, the jar and the guess result come from pressing "Next day" after playing.
//
// Day 2 is the old ready-made show, for screenshots: a welcome back card with the moods that
// changed since day 1, a right guess to collect, a jar to open, the happy coin at level 4 in its
// own level 4 look (lookOfLevel), the Average price lesson done and one day lit.

const addressOf = (key) => DEMO_CARDS[key].state.address

const FIRST_PET = 'happyToken'
const FIRST_BOND = LEVEL_STARTS[1] - 2
const START_TREATS = 3

const DRESSED = 'happyToken'
const DRESSED_LEVEL = 4
const GUESSED = 'moonToken'
const DAY_TWO_TREATS = 4
const FIRST_LESSON = 'average'
const LAST_VISIT_AGO_MS = 20 * HOUR

// The pet's bond is only ever raised, so a visitor's own sample progress stays.
const raisedRecord = ({ record, bond, days, now }) => {
  const saved = record ?? { ...newCareRecord(now - days * DAY), lastCheckInDay: null }

  return {
    ...saved,
    bond: Math.max(saved.bond, bond),
    daysTogether: Math.max(saved.daysTogether, days)
  }
}

const dayOne = ({ care, now }) => {
  const mint = addressOf(FIRST_PET)
  const record = raisedRecord({ record: care?.[mint] ?? null, bond: FIRST_BOND, days: 0, now })

  return {
    game: { ...newGameBook(), treats: START_TREATS },
    care: { ...care, [mint]: record }
  }
}

const moodsOf = (cards) => {
  return Object.fromEntries(Object.values(cards).map((card) => {
    return [card.state.address, card.state.mood]
  }))
}

// A settled guess that was right: how the coin moved on day 2.
const isChange24h = (vital) => vital.key === 'change24h'

const rightGuessOn = (cards, at) => {
  const { symbol, vitals } = cards[GUESSED].state
  const move = Math.round(vitals.find(isChange24h)?.value ?? 0)
  const outcome = guessOutcomeOf(move)
  const guess = { choice: outcome, name: symbol, move, outcome, line: GUESS_LINE_PERCENT }
  const line = guessLineOf(guess)

  return {
    choice: outcome,
    outcome,
    move,
    since: 'guess',
    right: true,
    treats: GUESS_TREATS.right,
    at,
    line
  }
}

const dayTwo = ({ care, now }) => {
  const clock = now + DAY
  const yesterday = utcDayOf(clock - DAY)
  const dressed = addressOf(DRESSED)
  const dayTwoCards = demoCardsOn(2)

  const game = {
    ...newGameBook(),
    sampleDays: 1,
    treats: DAY_TWO_TREATS,
    gift: { step: 0, packedDay: yesterday },
    school: {
      ...newGameBook().school,
      lessons: {
        [FIRST_LESSON]: { days: 1, firstDay: yesterday, lastDay: yesterday, perfect: true }
      }
    },
    flame: { days: 1, lastDay: yesterday },
    lastVisit: { at: clock - LAST_VISIT_AGO_MS, moods: moodsOf(DEMO_CARDS) },
    pets: {
      [dressed]: {
        ...newPetGame(),
        wear: lookOfLevel(DRESSED_LEVEL, dressed),
        wearLevel: true,
        seenLevel: DRESSED_LEVEL
      },
      [addressOf(GUESSED)]: {
        ...newPetGame(),
        guessDay: yesterday,
        result: rightGuessOn(dayTwoCards, clock - HOUR)
      }
    }
  }

  const record = raisedRecord({
    record: care?.[dressed] ?? null,
    bond: LEVEL_STARTS[DRESSED_LEVEL - 1],
    days: 2,
    now: clock
  })

  return { game, care: { ...care, [dressed]: record } }
}

/**
 * The game book and care book the sample habitat starts with. Only for a sample with no game
 * book saved yet. `care` is the sample's care book as saved, which is kept. `now` is the real
 * time. Day 1 is a fresh start, day 2 the ready-made show for screenshots.
 * @param {{ care: Object|null, now: number, day?: 1|2 }} start
 */
export const demoStartOf = ({ care, now, day = 1 }) => {
  return day === 2 ? dayTwo({ care, now }) : dayOne({ care, now })
}
