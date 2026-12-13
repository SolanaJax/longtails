'use client'

import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import { basketViewOf } from '@/app/lib/basket/basket'
import {
  hasGame,
  readBasket,
  readBook,
  readGame,
  readMeals,
  subscribe,
  writeBook,
  writeGame
} from '@/app/lib/care/store'
import { finishDailyIn } from '@/app/lib/daily/game'
import { answerFrogIn, frogDoneToday } from '@/app/lib/mood/game'
import { DEMO_WALLET } from '@/app/lib/demo'
import { todayIn } from '@/app/lib/game/book'
import { demoStartOf } from '@/app/lib/game/demo'
import {
  answerWalkIn,
  collectAllIn,
  collectGuessIn,
  finishWalkIn,
  giveTreatIn,
  greetIn,
  guessIn,
  luckyPatIn,
  openGiftIn,
  seeLevelUpIn,
  wearIn
} from '@/app/lib/game/rules'
import { lightPetOf } from '@/app/lib/game/lightPet'
import { laterStepIn, newsTeachersOf } from '@/app/lib/game/next'
import { clockOf, nextDayIn, realDayIn, sampleDayOf } from '@/app/lib/game/sample'
import {
  arrivalsOf,
  keepBadgesIn,
  offerShareIn,
  restGhostsIn,
  seeBadgesIn,
  seeShareIn,
  sharesAfter,
  takePostcardsIn,
  takeVisitIn
} from '@/app/lib/game/social'
import { buyThingIn, seeShopIn } from '@/app/lib/game/things'
import { gameViewOf, mealsViewOf, openCheckupsOf } from '@/app/lib/game/view'
import { VISIT_EVERY_MS, closeWelcomeIn, visitIn } from '@/app/lib/game/visit'
import { weekLoggedIn } from '@/app/lib/game/week'
import { needsCheckup, utcDayOf } from '@/app/lib/pet/care'
import { lessonOf, practiceLessonOf, quizOf, seenKeyOf } from '@/app/lib/school/lessons'
import { doneKeysOf } from '@/app/lib/school/path'
import {
  answerCheckupIn,
  answerPetQuizIn,
  askingPetsOf,
  checkupHistoryOf,
  checkupPicksOf,
  checkupQuizOf,
  petQuizOf
} from '@/app/lib/school/petQuiz'
import {
  answerQuizIn,
  askedIdsOf,
  dealQuizIn,
  finishLadderIn,
  finishLessonIn,
  finishPlanIn,
  finishPracticeIn,
  finishQuizIn,
  seeLadderIn,
  seenLatelyKeysOf
} from '@/app/lib/school/rules'
import { finishWeekTestIn, weekTestOf, weekTestSizeOf } from '@/app/lib/school/weekTest'
import { POSTCARDS_KEY, VISIT_KEY } from '@/app/lib/share/friends'
import { answerStrayIn, strayDoneToday } from '@/app/lib/stray/game'
import { useNow } from '@/app/lib/useNow'
import { pollWhileVisible } from '@/app/lib/visiblePoll'

const nothingOnServer = () => null

const petMapOf = (petsKey) => {
  const pets = JSON.parse(petsKey)

  return new Map(pets.map((pet) => [pet.address, pet]))
}

// The price moves on every tick, so it stays out of the pets the hook reruns on. A guess saves
// it and settles on it, so the rules get it when an action or a visit runs.
const pricesOf = (pets) => new Map((pets ?? []).map((pet) => [pet.address, pet.priceUsd ?? null]))

const withPricesOf = (petMap, prices) => {
  const withPrice = ([mint, pet]) => [mint, { ...pet, priceUsd: prices.get(mint) ?? null }]

  return new Map([...petMap].map(withPrice))
}

const isSample = (scope) => scope === DEMO_WALLET

const startSample = (scope, now) => {
  if (!isSample(scope) || hasGame(scope)) return

  const { game, care } = demoStartOf({ care: readBook(scope), now })
  writeBook(scope, care)
  writeGame(scope, game)
}

// The first open on a new real day moves the sample on one day, as "Next day" does.
const openSample = (scope, now) => {
  if (!isSample(scope)) return

  const book = readGame(scope)
  const opened = realDayIn(book, now)
  if (opened !== book) writeGame(scope, opened)
}

// The time the rules see: the sample's own clock in the sample, real time anywhere else.
const timeIn = (scope, game, now) => (isSample(scope) ? clockOf(game, now) : now)

// Right after "Next day" the screen still shows the day before for a moment. A visit then
// would save yesterday's moods at today's time, so the sample only visits with its day's pets.
const isOnDay = (scope, game, pets) => {
  if (!isSample(scope)) return true

  const day = sampleDayOf(game)
  const isToday = (pet) => pet.sampleDay === null || pet.sampleDay === day

  return [...pets.values()].every(isToday)
}

const idOf = (question) => question.id

// A lesson or practice finish counts in the day's log as a round, passed or not.
const ROUND_RULES = new Set([finishLessonIn, finishPracticeIn])

// The rule's game book with what it added to today's log for the week in review, and the
// ladder months and week test it made worth showing a friend (game/social.js sharesAfter).
const loggedOf = (rule, world, result) => {
  const day = utcDayOf(world.now)

  const logged = weekLoggedIn({
    before: world.game,
    after: result.game,
    change: result.change,
    day,
    round: ROUND_RULES.has(rule)
  })

  return sharesAfter({ before: world.game, after: logged, day })
}

const storageOf = () => {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

const dropKey = (storage, key) => {
  try {
    storage.removeItem(key)
  } catch {
    // It stays: the rules take each visit and each friend once anyway.
  }
}

const arrive = (scope, rule, arrival) => {
  const book = readGame(scope)
  const now = timeIn(scope, book, Date.now())
  const result = rule({ game: book, care: readBook(scope), pets: new Map(), now }, arrival)

  if (result.game !== book) writeGame(scope, result.game)
}

// A friend's pet let in and the postcards that came back (share/friends.js), each taken into the
// habitat open now, then its key cleared. Storage holding garbage reads as nothing.
const takeArrivals = (scope) => {
  const storage = storageOf()
  if (!storage) return

  const { myId, visit, friends } = arrivalsOf(storage)
  if (visit) arrive(scope, takeVisitIn, { visit, myId })
  if (friends.length > 0) arrive(scope, takePostcardsIn, { friends, myId })

  dropKey(storage, VISIT_KEY)
  dropKey(storage, POSTCARDS_KEY)
}

// A finished quiz lists what it asked, so those makers rest. The screens may leave it out: then
// it is the quiz the hook built last.
// What a lesson needs to keep yesterday's questions back: the makers asked lately and missed.
const historyOf = (scope) => {
  const { asked = {}, missed = {}, seenLately = {} } = readGame(scope).school ?? {}

  return { asked, missed, seenLately }
}

// A lesson that stopped early (`stopped`) asked only its first questions.
const withAskedIds = (result, quiz) => {
  if (Array.isArray(result?.asked) || !quiz) return result

  return { ...result, asked: askedIdsOf(quiz.questions.map(idOf), result) }
}

// What a lesson or practice round showed, word for word (seenKeyOf), so today's quiz leaves it
// out. A round that stopped early showed only the questions it asked.
const withSeen = (result, round) => {
  if (Array.isArray(result?.seen) || !round) return result

  const asked = new Set(result?.asked ?? round.questions.map(idOf))
  const isAsked = (question) => asked.has(question.id)

  return { ...result, seen: round.questions.filter(isAsked).map(seenKeyOf) }
}

/**
 * The sample's day, 1 at the start, for building the sample pets of that day
 * (demoHabitat(day)). Always 1 outside the sample.
 * @param {string} scope
 */
export const useSampleDay = (scope) => {
  const readDay = () => (isSample(scope) ? sampleDayOf(readGame(scope)) : 1)

  return useSyncExternalStore(subscribe, readDay, () => 1)
}

// School already folds its prize into the round's end card.
const QUEUED_MOMENTS = [finishWalkIn, guessIn, answerPetQuizIn, answerCheckupIn]

/**
 * Free play for one scope: treats, bond levels, looks, guesses, goals, the gift, the welcome
 * back card, the school, the day flame and the sample's clock. The full shape is at the top
 * of game/index.js.
 * @param {string} scope Wallet address, 'demo', or 'tokens'
 * @param {import('@/app/lib/pet/contract').PetState[]} pets The live pets on screen
 * @param {{ frogAsks?: boolean, onMilestone?: Function, receivedAt?: number|null }} options
 *   frogAsks lets Next offer today's market mood question. receivedAt dates the live prices.
 */
export const useGame = (scope, pets, options = {}) => {
  const { frogAsks = false, onMilestone, receivedAt = null } = options
  const game = useSyncExternalStore(subscribe, () => readGame(scope), nothingOnServer)
  const care = useSyncExternalStore(subscribe, () => readBook(scope), nothingOnServer)
  const mealBook = useSyncExternalStore(subscribe, () => readMeals(scope), nothingOnServer)
  const basket = useSyncExternalStore(subscribe, () => readBasket(scope), nothingOnServer)
  const realNow = useNow()
  const now = realNow === null || game === null ? realNow : timeIn(scope, game, realNow)
  const petsKey = useMemo(() => JSON.stringify((pets ?? []).map(lightPetOf)), [pets])
  const day = now === null ? null : utcDayOf(now)
  const school = game?.school ?? null
  const lastQuiz = useRef(null)
  const lastLesson = useRef(null)
  const lastWeekTest = useRef(null)
  const petQuestions = useRef(new Map())
  const checkupQuestions = useRef(new Map())
  const prices = useRef(new Map())
  const recorded = useRef(null)
  const shownNext = useRef(null)

  useEffect(() => {
    prices.current = pricesOf(pets)
  }, [pets])

  useEffect(() => {
    const visit = () => {
      // On return, let the pending refresh replace old prices before settling guesses.
      if (receivedAt !== null && Date.now() - receivedAt >= VISIT_EVERY_MS) return

      const pets = withPricesOf(petMapOf(petsKey), prices.current)
      if (pets.size === 0) return

      startSample(scope, Date.now())
      openSample(scope, Date.now())
      const book = readGame(scope)
      if (!isOnDay(scope, book, pets)) return

      const realNow = Date.now()
      const now = timeIn(scope, book, realNow)

      // A fresh price can unblock a stale visit. Unchanged one-minute polls need no save.
      const last = recorded.current
      const unchanged = last && last.scope === scope && last.petsKey === petsKey &&
        book.lastVisit?.at === last.at

      const recent = unchanged && now >= last.at && now - last.at < VISIT_EVERY_MS
      if (recent && utcDayOf(now) === utcDayOf(last.at)) return

      writeGame(scope, visitIn({ game: book, care: readBook(scope), pets, now, realNow }))
      recorded.current = { scope, petsKey, at: now }
      takeArrivals(scope)
    }

    return pollWhileVisible(visit, () => VISIT_EVERY_MS)
  }, [scope, petsKey, receivedAt])

  const act = useCallback((rule, ...args) => {
    const book = readGame(scope)

    const world = {
      game: book,
      care: readBook(scope),
      pets: withPricesOf(petMapOf(petsKey), prices.current),
      now: timeIn(scope, book, Date.now()),
      realNow: Date.now()
    }

    const result = rule(world, ...args)
    const game = loggedOf(rule, world, result)
    if (result.care !== world.care) writeBook(scope, result.care)
    if (game !== world.game) writeGame(scope, game)

    const milestone = result.change?.milestone
    if (milestone && QUEUED_MOMENTS.includes(rule)) onMilestone?.(milestone)

    return result.change
  }, [scope, petsKey, onMilestone])

  const actions = useMemo(() => ({
    greet: (mint) => act(greetIn, mint),
    giveTreat: (mint, count) => act(giveTreatIn, mint, count),
    buyThing: (key) => act(buyThingIn, key),
    seeShop: () => act(seeShopIn),
    luckyPat: (mint) => act(luckyPatIn, mint),
    finishWalk: (mint, result) => act(finishWalkIn, mint, result),
    answerWalk: (mint, answer) => act(answerWalkIn, mint, answer),
    guess: (mint, choice, options) => act(guessIn, mint, choice, options),
    collectGuess: (mint) => act(collectGuessIn, mint),
    collectAll: () => act(collectAllIn),
    openGift: () => act(openGiftIn),
    wear: (mint, key) => act(wearIn, mint, key),
    seeLevelUp: (mint) => act(seeLevelUpIn, mint),
    closeWelcome: () => act(closeWelcomeIn),
    finishLesson: (key, result) => {
      const round = lastLesson.current

      return act(finishLessonIn, key, withSeen(withAskedIds(result, round), round))
    },
    finishPractice: (key, result) => {
      const round = lastLesson.current

      return act(finishPracticeIn, key, withSeen(withAskedIds(result, round), round))
    },
    answerQuiz: (answer) => {
      const ids = (lastQuiz.current?.questions ?? []).map((question) => question.id)

      return act(answerQuizIn, { ...answer, ids })
    },
    finishQuiz: (result) => {
      const quiz = lastQuiz.current

      return act(finishQuizIn, withSeen(withAskedIds(result, quiz), quiz))
    },
    finishWeekTest: (result) => {
      const test = lastWeekTest.current

      return act(finishWeekTestIn, withSeen(withAskedIds(result, test), test))
    },
    finishPlan: (mint, result) => act(finishPlanIn, mint, result),
    finishDaily: (round) => act(finishDailyIn, round),
    answerFrog: (answer) => act(answerFrogIn, answer),
    answerStray: (answer) => act(answerStrayIn, answer),
    seeBadges: () => act(seeBadgesIn),
    countRested: (result) => act(restGhostsIn, result),
    seeShare: (id = shownNext.current?.key) => act(seeShareIn, id),
    finishLadder: (mint, key, result) => act(finishLadderIn, mint, key, result),
    seeLadder: () => act(seeLadderIn),

    // "Later" on today's step: Next moves on, and the step comes back after the others.
    laterStep: (step = shownNext.current) => act(laterStepIn, step),
    answerPetQuiz: (mint, answer) => {
      const id = answer?.id ?? petQuestions.current.get(mint)?.id ?? null

      return act(answerPetQuizIn, mint, { ...answer, id })
    },
    answerCheckup: (mint, answer) => {
      const fact = checkupQuestions.current.get(mint)?.fact ?? null
      const key = answer?.key ?? fact?.key ?? null
      const kind = answer?.kind ?? fact?.kind ?? null

      return act(answerCheckupIn, mint, { ...answer, key, kind })
    }
  }), [act])

  // The pets that want a check-up and have a check-up question today (it reads their rows). A
  // question the player got right in the last 14 days does not come back (checkupHistoryOf).
  const wantCheckups = useMemo(() => {
    if (day === null) return []

    const hasCheckup = (pet) => {
      const history = checkupHistoryOf(game, pet.address, day)

      return needsCheckup(pet) && checkupQuizOf({ pet, day, ...history }) !== null
    }

    return (pets ?? []).filter(hasCheckup).map((pet) => pet.address)
  }, [pets, day, game])

  // Today's check-ups, at most CHECKUPS_PER_DAY of them (checkupPicksOf): the others wait their
  // turn and count as unwell.
  const checkups = useMemo(() => {
    if (day === null || game === null) return new Set()

    return checkupPicksOf({ checkups: wantCheckups, care, game, pets: pets ?? [], day })
  }, [wantCheckups, care, game, pets, day])

  // Built from the full pets (the questions read their numbers), once when a lesson starts.
  const builders = useMemo(() => {
    const today = () => {
      const book = readGame(scope)

      return utcDayOf(timeIn(scope, book, Date.now()))
    }

    // No round names the problem of a pet whose check-up is still open, or its health.
    const checkupOpenNow = () => {
      const now = timeIn(scope, readGame(scope), Date.now())

      return openCheckupsOf({ care: readBook(scope), checkups, now })
    }

    return {
      lesson: (key, round = 0, wallet = {}, { about = null } = {}) => {
        const history = { ...historyOf(scope), about, checkupOpen: checkupOpenNow() }
        const lesson = lessonOf(key, pets ?? [], today(), round, wallet, history)

        lastLesson.current = lesson

        return lesson
      },
      practice: (key, round = 0, wallet = {}, { about = null } = {}) => {
        const history = { ...historyOf(scope), about, checkupOpen: checkupOpenNow() }
        const lesson = practiceLessonOf(key, pets ?? [], today(), round, wallet, history)

        lastLesson.current = lesson

        return lesson
      },
      quiz: (round = 0) => {
        const saved = readGame(scope).school
        const onDay = today()

        // A question seen in the last 14 days comes back only with other numbers or another coin.
        const seenToday = { day: onDay, keys: seenLatelyKeysOf(saved, onDay) }
        const history = { ...saved, seenToday, checkupOpen: checkupOpenNow() }
        const quiz = quizOf(doneKeysOf(saved), pets ?? [], onDay, round, history)
        const ids = quiz.questions.map(idOf)

        lastQuiz.current = quiz

        // Kept as dealt, so a reload before the first answer deals the same questions. After
        // this call, since a screen may build the quiz while it renders.
        if (ids.length > 0) queueMicrotask(() => act(dealQuizIn, ids))

        return quiz
      },
      weekTest: () => {
        const settings = { game: readGame(scope), pets: pets ?? [], day: today() }
        const test = weekTestOf({ ...settings, checkupOpen: checkupOpenNow() })

        lastWeekTest.current = test

        return test
      },
      petQuiz: (mint) => {
        const pet = (pets ?? []).find((row) => row.address === mint) ?? null
        const school = readGame(scope).school
        const checkupOpen = checkupOpenNow()
        const question = petQuizOf({ school, pet, day: today(), pets: pets ?? [], checkupOpen })

        petQuestions.current.set(mint, question)

        return question
      },
      checkupQuiz: (mint) => {
        const pet = (pets ?? []).find((row) => row.address === mint) ?? null
        const onDay = today()
        const history = checkupHistoryOf(readGame(scope), mint, onDay)
        const question = checkupQuizOf({ pet, day: onDay, ...history })

        checkupQuestions.current.set(mint, question)

        return question
      }
    }
  }, [scope, pets, act, checkups])

  // The pets with a question of their own today. Building one reads the pet's numbers.
  const askable = useMemo(() => {
    if (school === null || day === null) return new Set()

    return askingPetsOf({ school, pets: pets ?? [], day })
  }, [school, pets, day])

  // How many questions the week test can have now: it opens, and Next offers it, only when that
  // makes a test (school/weekTest.js), and the screens say the real count.
  // Only the day counts for open check-ups, so the test is not built again on every clock tick.
  const weekTestSize = useMemo(() => {
    if (game === null || day === null) return null

    const checkupOpen = openCheckupsOf({ care, checkups, now: Date.parse(`${ day }T12:00:00Z`) })

    return weekTestSizeOf({ game, pets: pets ?? [], day, checkupOpen })
  }, [game, pets, day, care, checkups])

  // Next only offers a news lesson
  // after the first lesson and before today's learning goal (next.js cuedStep).
  const wantsNews = game !== null && day !== null && !todayIn(game, day).learn &&
    doneKeysOf(school).length > 0

  const teachers = useMemo(() => {
    return wantsNews ? newsTeachersOf(pets ?? []) : null
  }, [pets, wantsNews])

  // The basket rides with the meal plans, so Next can offer its meal (next.js basketStep).
  const meals = useMemo(() => {
    const plans = mealsViewOf(mealBook, pets, now)

    return { ...plans, basket: basketViewOf({ basket, states: pets, now }) }
  }, [mealBook, basket, pets, now])

  const view = useMemo(() => {
    const settings = { game, care, pets: petMapOf(petsKey), now, realNow, askable, checkups }

    return gameViewOf({ ...settings, meals, teachers, mealBook, weekTestSize, frogAsks })
  }, [
    game,
    care,
    petsKey,
    now,
    realNow,
    askable,
    checkups,
    meals,
    teachers,
    mealBook,
    weekTestSize,
    frogAsks
  ])

  useEffect(() => {
    shownNext.current = view.next
  }, [view.next])

  // A badge just earned is kept for good and announced once (game/social.js keepBadgesIn).
  const isUnkept = (badge) => badge.earned && !(game?.badges ?? []).includes(badge.key)
  const unkept = view.ready ? view.badges.filter(isUnkept).map((badge) => badge.key).join() : ''

  useEffect(() => {
    if (unkept) act(keepBadgesIn, unkept.split(','))
  }, [unkept, act])

  // The day Next first shows a share step, so it rests the next days (next.js SHARE_EVERY_DAYS).
  const offersShare = view.next?.kind === 'share'

  useEffect(() => {
    if (offersShare) act(offerShareIn)
  }, [offersShare, day, act])

  const sample = useMemo(() => {
    if (!isSample(scope) || game === null) return null

    return { day: sampleDayOf(game), now, nextDay: () => act(nextDayIn) }
  }, [scope, game, now, act])

  // Today's market mood question was answered (mood/game.js), on the real day.
  const frogDone = frogDoneToday(game, realNow)

  // So was the day's stray (stray/game.js).
  const strayDone = strayDoneToday(game, realNow)

  return { ...view, ...actions, ...builders, meals, sample, frogDone, strayDone }
}
