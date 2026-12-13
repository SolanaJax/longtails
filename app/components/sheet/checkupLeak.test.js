import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { troubleLineOf } from '@/app/components/habitat/HabitatHeader'
import { PetSpot, spotLabelOf } from '@/app/components/habitat/PetSpot'
import { bubbleOf, pickBubbles } from '@/app/components/habitat/bubbles'
import { checkupWordsOf, waitingStateOf } from '@/app/components/habitat/checkupWaits'
import { CheckupQuestion } from '@/app/components/sheet/CheckupQuestion'
import { PetDetails } from '@/app/components/sheet/PetDetails'
import { capNoteOf } from '@/app/lib/bag'
import { livePetsOf, withNewPets } from '@/app/lib/care/book'
import { DEMO_CARDS, demoCardsOn } from '@/app/lib/demo'
import { newGameBook } from '@/app/lib/game/book'
import { gameViewOf } from '@/app/lib/game/view'
import { utcDayOf } from '@/app/lib/pet/care'
import { mealPlanOf, newMealRecord, setMealPlan } from '@/app/lib/pet/meals'
import { checkupQuizOf } from '@/app/lib/school/petQuiz'
import { VERDICT_WORDS } from '@/app/lib/words'

// Renders the whole pet sheet for sample pets that ask their check-up question, one of every
// kind of question, and looks for anything outside the question that answers it.

const DAY_MS = 24 * 60 * 60 * 1000
const START = Date.UTC(2026, 11, 8, 12)
const CARDS = Object.values(DEMO_CARDS)
const KINDS = ['problem', 'notProblem', 'healthUp', 'sellToday', 'mostCost']
const VERDICT_COLOURS = ['var(--good)', 'var(--watch)', 'var(--bad)']

// The sample pets as they are at `now`, with a fresh care book and game.
const worldAt = (now, cards = CARDS) => {
  const mints = cards.map((card) => card.state.address)
  const book = withNewPets({}, mints, now)
  const live = livePetsOf({ cards, book, now })
  const pets = new Map(live.map(({ state }) => [state.address, state]))

  return { now, book, live, pets }
}

const questionOf = (world, state) => checkupQuizOf({ pet: state, day: utcDayOf(world.now) })

const wantsCheckup = ({ care }) => care.needs.some((need) => need.kind === 'checkup')

// One asking pet for every kind of question, from the days after START.
const casesOf = () => {
  const found = new Map()

  for (let day = 0; day < 60 && found.size < KINDS.length; day += 1) {
    const world = worldAt(START + day * DAY_MS)

    world.live.filter(wantsCheckup).forEach((pet) => {
      const question = questionOf(world, pet.state)
      if (question && !found.has(question.kind)) found.set(question.kind, { world, pet })
    })
  }

  return KINDS.filter((kind) => found.has(kind)).map((kind) => [kind, found.get(kind)])
}

const CASES = casesOf()
const [, FIRST] = CASES[0]

// The worst cases the sample leaves out: a bag stuck in its pools, and a sick pet with a meal due.
const stuckOf = ({ world, pet }) => {
  const holding = { ...pet.state.holding, listedValueUsd: 5000, valueUsd: 1000 }
  const state = { ...pet.state, holding }
  const cantSell = { kind: 'stuck', line: 'Your bag is bigger than its pools.' }
  const bagSale = { line: 'Sold in one go, this bag would fetch about 40% of its listed value.' }

  return { world, pet: { ...pet, state, card: { ...pet.card, state, cantSell, bagSale } } }
}

const mealDueOf = ({ world, pet }) => {
  const startAt = world.now - 2 * DAY_MS
  const plan = mealPlanOf({ amountUsd: 5, every: 'day', startAt })

  return { world, pet: { ...pet, mealRecord: setMealPlan(newMealRecord(), plan) } }
}

const WORST = [
  ['a stuck bag', stuckOf(FIRST)],
  ['a pet with a meal due', mealDueOf(FIRST)]
]

// As useGame builds it: `checkups` the pets that want one and have a question today.
const gameOf = (world, asks) => ({
  ...gameViewOf({
    game: newGameBook(),
    care: world.book,
    pets: world.pets,
    now: world.now,
    checkups: new Set(world.live.filter(wantsCheckup).map(({ state }) => state.address))
  }),
  checkupQuiz: (mint) => (asks ? questionOf(world, world.pets.get(mint)) : null),
  answerCheckup: () => ({ ok: true })
})

const sheetOf = ({ world, pet }, layout, asks = true) => {
  return renderToStaticMarkup(createElement(PetDetails, {
    layout,
    card: pet.card,
    state: pet.state,
    care: pet.care,
    now: world.now,
    demo: true,
    game: gameOf(world, asks),
    mealRecord: pet.mealRecord ?? null,
    onAnswer: () => {}
  }))
}

// The sheet with the question's own markup taken out: what the player sees around it.
const aroundQuestion = (found, layout) => {
  const { world, pet } = found

  const asked = renderToStaticMarkup(createElement(CheckupQuestion, {
    symbol: pet.state.symbol,
    question: questionOf(world, pet.state),
    onAnswer: () => ({})
  }))

  const sheet = sheetOf(found, layout)
  expect(sheet).toContain(asked)

  return sheet.replace(asked, '')
}

const wordPattern = (word) => new RegExp(`\\b${ word }\\b`)

// Text as it sits in the markup, apostrophes and all.
const markupOf = (text) => renderToStaticMarkup(createElement('i', null, text)).slice(3, -4)

const isShownPart = (part) => part.points !== 0

// The pet's own lines that name what is wrong with it: its headline, the reason it is off its
// food, the health parts, its bag lines, its stuck note.
const troubleLinesOf = ({ card, state }) => {
  const stuck = card.cantSell?.kind === 'stuck' ? card.cantSell.line : null
  const capNote = state.holding ? capNoteOf(state.holding) : null
  const parts = (state.healthParts ?? []).filter(isShownPart).map((part) => part.text)
  const lines = [state.headline, state.appetite?.reason, card.bagSale?.line, capNote, stuck]

  return [...lines, ...parts].filter(Boolean).map(markupOf)
}

// The classes that draw its conditions on it: a suitcase, a leash, a drained pool.
const conditionClassesOf = (state) => state.conditions.map((condition) => `lt-is-${ condition }`)

// An 'info' verdict (a stablecoin's freeze or mint key that costs no health) has no chip word
// and a neutral colour, so it has nothing to give away.
const hasChipWord = ({ verdict }) => Boolean(VERDICT_WORDS[verdict])

const isFlaggedRow = (row) => row.verdict !== 'good' && hasChipWord(row)

const rowsOf = (pet, question) => {
  const keys = new Set(question.options.map((option) => option.key))

  return pet.state.vitals.filter((vital) => keys.has(vital.key))
}

describe('the sheet while a check-up question waits', () => {
  it('has a sample pet for every kind of question', () => {
    expect(CASES.map(([kind]) => kind)).toEqual(KINDS)
  })

  describe.each(['sheet', 'page'])('in the %s layout', (layout) => {
    it.each(CASES)('a %s question gives no answer away', (_, found) => {
      const around = aroundQuestion(found, layout)
      const question = questionOf(found.world, found.pet.state)

      expect(around).not.toContain(markupOf(question.why))
      expect(around).toContain('<dt>24 hours</dt><dd>Later</dd>')
      expect(around).not.toContain('data-sign=')
      rowsOf(found.pet, question).forEach((row) => {
        expect(around).not.toContain(markupOf(row.explanation))
      })

      troubleLinesOf(found.pet).forEach((line) => expect(around).not.toContain(line))
      conditionClassesOf(found.pet.state).forEach((name) => expect(around).not.toContain(name))
      question.verdicts.filter(hasChipWord).forEach(({ verdict }) => {
        expect(around).not.toMatch(wordPattern(VERDICT_WORDS[verdict]))
      })

      VERDICT_COLOURS.forEach((colour) => expect(around).not.toContain(colour))
    })

    it.each(WORST)('%s gives no trouble away', (_, found) => {
      const around = aroundQuestion(found, layout)
      const lines = troubleLinesOf(found.pet)

      expect(lines.length).toBeGreaterThan(1)
      lines.forEach((line) => expect(around).not.toContain(line))
    })
  })

  // Proves the checks above can see a leak: with no question, the rows, verdict colours and
  // trouble lines are back. The page layout opens every fold, so all of it is in the markup.
  it.each(CASES)('a %s pet shows it all once answered', (_, found) => {
    const sheet = sheetOf(found, 'page', false)
    const question = questionOf(found.world, found.pet.state)
    const flagged = rowsOf(found.pet, question).filter(isFlaggedRow)

    expect(sheet).toContain('<dt>24 hours</dt><dd data-sign=')
    expect(sheet).toContain(markupOf(found.pet.state.headline))
    flagged.forEach((row) => {
      expect(sheet).toContain(row.label)
      expect(sheet).toMatch(wordPattern(VERDICT_WORDS[row.verdict]))
      expect(sheet).toContain(`var(--${ row.verdict })`)
    })
  })

  it.each(WORST)('%s shows its trouble once answered', (_, found) => {
    const sheet = sheetOf(found, 'page', false)
    const shown = troubleLinesOf(found.pet).filter((line) => sheet.includes(line))

    expect(shown.length).toBeGreaterThan(1)
  })
})

// The sample habitat on each of its days 1 to 12, as the habitat builds it: the sample's own
// clock is a day ahead for every "Next day", and the cards are that day's.
const SAMPLE_DAYS = Array.from({ length: 12 }, (_, index) => index + 1)

const sampleDayOf = (day) => {
  const world = worldAt(START + (day - 1) * DAY_MS, Object.values(demoCardsOn(day)))

  return { day, world, game: gameOf(world, true) }
}

// As Habitat.js does it: what each pet says while its check-up waits, the picture and label it
// gets, and who speaks.
const habitatOf = ({ world, game }) => {
  const pets = world.live.map((pet) => {
    const checkupWords = checkupWordsOf({ game, pet, now: world.now })
    const shown = checkupWords ? waitingStateOf(pet.state, checkupWords) : pet.state

    return { ...pet, checkupWords, shown }
  })

  const spots = pickBubbles(pets.map(({ state, checkupWords }) => ({ state, checkupWords })))

  return pets.map((pet) => ({ ...pet, bubble: spots.get(pet.state.address).bubble }))
}

const isWaiting = (game) => (pet) => game.pets[pet.state.address]?.checkup?.open === true

// Everything that would name the pet's trouble on the habitat: its own lines, the words its
// bubble says when nothing waits, the "need a look" line it would get.
const habitatTroubleOf = (pet) => {
  const full = bubbleOf({ state: pet.state })?.words
  const lookLine = troubleLineOf(pet.state, new Set())
  const own = [full, lookLine === 'Needs a look' ? null : lookLine]

  return [...troubleLinesOf(pet), ...own.filter(Boolean).map(markupOf)]
}

const DAYS = SAMPLE_DAYS.map(sampleDayOf)

const WAITING = DAYS.flatMap((found) => {
  return habitatOf(found).filter(isWaiting(found.game)).map((pet) => [
    `day ${ found.day } ${ pet.state.symbol }`,
    pet
  ])
})

describe('the habitat while a check-up question waits, sample days 1 to 12', () => {
  it.each(WAITING)('%s hides the field change and its colours until answered', (_, pet) => {
    const spot = (state) => renderToStaticMarkup(createElement(PetSpot, {
      card: pet.card,
      state,
      bubble: pet.bubble,
      size: 96
    }))

    const waiting = spot(pet.shown)
    expect(waiting).not.toContain('24 hour change')
    expect(waiting).not.toContain('field-pulse')
    expect(waiting).not.toContain('data-feel=')

    const move = pet.state.vitals.find((row) => row.key === 'change24h')
    if (Number.isFinite(move?.value) && !pet.state.conditions.includes('asleep')) {
      const shown = spot(pet.state)
      expect(shown).toContain('24 hour change')
      expect(shown).toContain('field-pulse')
      expect(shown).toContain('data-feel=')
    }
  })

  it('has waiting pets on most days', () => {
    const days = new Set(WAITING.map(([name]) => name.split(' ')[1]))

    expect(days.size).toBeGreaterThan(6)
  })

  it.each(WAITING)('%s names no trouble', (_, pet) => {
    const label = spotLabelOf(pet.shown, pet.bubble)
    const lookLine = troubleLineOf(pet.state, new Set([pet.state.address]))
    const said = [label, pet.bubble?.words ?? '', lookLine]

    expect(pet.checkupWords).toBeTruthy()
    expect(pet.shown.conditions).toEqual([])
    if (pet.bubble) expect(pet.bubble.words).toBe(pet.checkupWords)

    habitatTroubleOf(pet).forEach((line) => {
      said.forEach((text) => expect(markupOf(text)).not.toContain(line))
    })
  })

  // Proves the check above can see a leak: the same pets with nothing waiting name it.
  it.each(WAITING)('%s names its trouble once answered', (_, pet) => {
    const full = bubbleOf({ state: pet.state })
    const label = markupOf(spotLabelOf(pet.state, full))

    expect(label).toContain(markupOf(pet.state.headline))
  })
})
