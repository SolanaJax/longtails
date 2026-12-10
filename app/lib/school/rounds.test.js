import { describe, expect, it } from 'vitest'
import { demoCardsOn } from '@/app/lib/demo'
import { needsCheckup } from '@/app/lib/pet/care'
import { CONDITION } from '@/app/lib/pet/engine/names'
import { MOOD_LIMITS } from '@/app/lib/pet/engine/thresholds'
import {
  LESSON_KEYS,
  SAME_IDEAS,
  SUM_KINDS,
  lessonByKey,
  lessonOf,
  petQuestionOf,
  practiceLessonOf,
  quizOf,
  seenKeyOf,
  teachesWith
} from '@/app/lib/school/lessons'
import {
  SLIDER_POSITIONS,
  guessQuestion,
  guessResultOf,
  placedGuess
} from '@/app/lib/school/makers'
import { checkupQuizOf } from '@/app/lib/school/petQuiz'
import { FACE_WORDS } from '@/app/lib/school/words'
import { EXAMPLE_PETS } from '@/app/lib/school/numbers'
import { REAL_WALLET_PETS } from '@/app/lib/school/realWallet.fixture'
import { rngOf } from '@/app/lib/seeded'

// What a round shows the player, checked over the twelve sample days: the pet in the news
// teaches, the words fit the pets, a practice after the lesson asks new makers, an open check-up
// stays a puzzle, and the numbers can be redone and picked on a slider.

const SAMPLE_DAYS = Array.from({ length: 12 }, (_, index) => index + 1)

const petsOn = (day) => Object.values(demoCardsOn(day)).map((card) => card.state)

const dateOf = (day) => `2026-12-${ String(day).padStart(2, '0') }`

const WALLETS = [...SAMPLE_DAYS.map((day) => [dateOf(day), petsOn(day)])]

const moveOf = (pet) => {
  const value = (pet.vitals ?? []).find((vital) => vital.key === 'change24h')?.value

  return Number.isFinite(value) ? Math.round(value) : null
}

const isCuePet = (pet) => pet.stage !== 'ghost' && pet.stage !== 'egg'

// The news Next leads with (game/next.js CUES): draining pools, a fall past the worried line, a
// rise past the ecstatic one.
const CUES = [
  { key: 'pools', isMatch: (pet) => (pet.conditions ?? []).includes(CONDITION.THIN) },
  { key: 'dips', isMatch: (pet) => moveOf(pet) !== null && moveOf(pet) <= MOOD_LIMITS.worried },
  {
    key: 'chasing',
    isMatch: (pet) => moveOf(pet) !== null && moveOf(pet) >= MOOD_LIMITS.ecstatic
  }
]

const cuesOn = (day) => {
  const pets = petsOn(day).filter(isCuePet)

  return CUES.flatMap((cue) => pets.filter(cue.isMatch).map((pet) => ({ key: cue.key, pet })))
}

const textsOf = (question) => [
  question.prompt,
  question.clue,
  question.voice,
  question.why,
  ...(question.options ?? []).flatMap((option) => [option.text, option.note])
].filter(Boolean)

const mintsOf = (question) => {
  const { pet, fact = {}, options = [] } = question

  return [pet?.mint, fact.mint, fact.other, ...options.map((option) => option.mint)]
    .filter(Boolean)
}

describe('a round opened from the news', () => {
  const cases = SAMPLE_DAYS.flatMap((day) => cuesOn(day).map((cue) => ({ ...cue, day })))

  it('finds news on most sample days', () => {
    const days = new Set(cases.map((row) => row.day))

    expect(days.size).toBeGreaterThanOrEqual(10)
  })

  // The tester's day 1: "FALL fell 55% in a day. Today: Dips." opened on GLUM's card.
  it('has the news pet as its teacher on sample days 1 to 12, lesson and practice', () => {
    const wrong = cases.flatMap(({ key, pet, day }) => {
      const pets = petsOn(day)
      const about = pet.address
      const builds = [lessonOf, practiceLessonOf]
      const teachers = builds.map((build) => build(key, pets, dateOf(day), 0, {}, { about }))
      const isTaught = teachers.every((lesson) => lesson.teacher?.mint === about)

      return isTaught ? [] : [`day ${ day } ${ key } ${ pet.symbol }`]
    })

    expect(cases.length).toBeGreaterThan(30)
    expect(wrong).toEqual([])
  })

  it('says whether a lesson can teach with a pet, the same as the lesson it builds', () => {
    const disagree = SAMPLE_DAYS.flatMap((day) => {
      const pets = petsOn(day)

      return LESSON_KEYS.flatMap((key) => pets.filter(isCuePet).map((pet) => {
        const about = pet.address
        const lesson = lessonOf(key, pets, dateOf(day), 0, {}, { about })
        const isTeacher = lesson.teacher?.mint === about
        const agrees = teachesWith(key, pets, about) === isTeacher

        return agrees ? null : `${ day } ${ key } ${ pet.symbol }`
      })).filter(Boolean)
    })

    expect(disagree).toEqual([])
    expect(teachesWith('dips', petsOn(1), 'nobody')).toBe(false)
    expect(teachesWith('nope', petsOn(1), petsOn(1)[0].address)).toBe(false)
  })
})

describe('the words of a pick', () => {
  const ROSE = /rose the most/
  const FELL = /fell the least/
  const BEST = /did best/

  const wordsOf = (question, petOf) => {
    const moves = question.options.map((option) => moveOf(petOf(option.mint)))
    if (moves.every((move) => move > 0)) return ROSE

    return moves.some((move) => move > 0) ? BEST : FELL
  }

  // The tester's day 5: "Which one rose the most?" over BEAM -54% and BISK -7.7%.
  it('fits the faces asked about: all up, all down, or some of each', () => {
    const found = new Set()

    const wrong = SAMPLE_DAYS.flatMap((day) => {
      const pets = petsOn(day)
      const petOf = (mint) => pets.find((pet) => pet.address === mint)

      return [0, 1, 2, 3].flatMap((round) => {
        const rounds = [lessonOf, practiceLessonOf].map((build) => {
          return build('trims', pets, dateOf(day), round)
        })

        return rounds.flatMap((lesson) => lesson.questions).flatMap((question) => {
          if (question.id !== 'trims.roseMost') return []

          const words = wordsOf(question, petOf)
          found.add(String(words))

          return words.test(question.prompt) ? [] : [`day ${ day }: ${ question.prompt }`]
        })
      })
    })

    expect(wrong).toEqual([])
    expect(found.size).toBeGreaterThanOrEqual(2)
  })

  // The tester's Plans round: "JTTR is calm: +1%" while JTTR swung 11% in the last hour.
  it('never reads a face off a pet that is swinging hard', () => {
    const FACES = Object.values(FACE_WORDS).map((face) => face.toLowerCase()).join('|')
    const faceLine = new RegExp(`(\\S+) is (?:${ FACES }):`, 'g')

    const wrong = SAMPLE_DAYS.flatMap((day) => {
      const pets = petsOn(day)
      const isNervous = (pet) => (pet.conditions ?? []).includes(CONDITION.NERVOUS)
      const nervous = new Set(pets.filter(isNervous).map((pet) => pet.symbol))

      const readsOf = (text) => {
        const names = [...text.matchAll(faceLine)].map((match) => match[1])

        return names.filter((name) => nervous.has(name)).map((name) => `day ${ day }: ${ name }`)
      }

      return LESSON_KEYS.flatMap((key) => {
        return [0, 1].flatMap((round) => lessonOf(key, pets, dateOf(day), round).questions)
      }).flatMap(textsOf).flatMap(readsOf)
    })

    expect(wrong).toEqual([])
  })
})


describe('a practice the same day as its lesson', () => {
  const casesOf = () => SAMPLE_DAYS.flatMap((day) => LESSON_KEYS.map((key) => {
    const pets = petsOn(day)
    const date = dateOf(day)
    const lesson = lessonOf(key, pets, date)
    const asked = Object.fromEntries(lesson.questions.map((question) => [question.id, date]))
    const isAsked = (question) => Object.hasOwn(asked, question.id)
    const after = practiceLessonOf(key, pets, date, 0, {}, { asked, missed: {} })
    const alone = practiceLessonOf(key, pets, date, 0)
    const replays = [1, 2].map((round) => lessonOf(key, pets, date, round))
    const built = [alone, ...replays].flatMap((round) => round.questions)

    return {
      key: `${ key } day ${ day }`,
      repeats: after.questions.filter(isAsked).length,
      fresh: after.questions.filter((question) => !isAsked(question)).length,
      aloneRepeats: alone.questions.filter(isAsked).length,
      left: built.filter((question) => !isAsked(question)).length
    }
  }))

  // The tester's day 1 practice asked 3 of the 4 Dips makers the lesson had asked an hour
  // before. Dips has 6 makers and one of them could not be built that day, so 3 repeats were
  // the least it could do. Across the days, history at least halves the repeats. From sample
  // day 7 MRKT is a ghost and POND, the only bag big enough to sell, teaches Slippage, so that
  // lesson builds only the 4 makers its lesson asked: no fresh one is left to ask.
  it('asks the makers the lesson did not ask first', () => {
    const cases = casesOf()
    const sum = (field) => cases.reduce((total, row) => total + row[field], 0)
    const hasNone = (row) => row.fresh === 0 && row.left > 0

    expect(sum('repeats')).toBeLessThanOrEqual(sum('aloneRepeats') * 0.55)
    expect(cases.filter(hasNone)).toEqual([])
  }, 60_000)
})

// The tester's Dips practice showed the meal-dip question about the same pet on days 10 and 12.
// A practice the day after another asks no maker about the same pets while others are left:
// played every day of the sample, practice after practice, it repeats a maker and pet only
// where the lesson can build nothing else.
describe('a practice the day after another', () => {
  const shownOf = (question) => `${ question.id }|${ [...new Set(mintsOf(question))].sort() }`

  const repeatsOf = (key, withHistory) => SAMPLE_DAYS.slice(1).flatMap((day) => {
    const yesterday = practiceLessonOf(key, petsOn(day - 1), dateOf(day - 1))
    const seenLately = Object.fromEntries(yesterday.questions.map((question) => {
      return [seenKeyOf(question), dateOf(day - 1)]
    }))

    const history = withHistory ? { seenLately } : {}
    const today = practiceLessonOf(key, petsOn(day), dateOf(day), 0, {}, history)
    const shown = new Set(yesterday.questions.map(shownOf))
    const isAboutPets = (question) => mintsOf(question).length > 0

    return today.questions
      .filter(isAboutPets)
      .filter((question) => shown.has(shownOf(question)))
      .map((question) => `${ key } day ${ day }: ${ shownOf(question) }`)
  })

  // Without what was seen the day before, 74 repeats over the sample's days. With it, the ones
  // left are makers only one pet can teach in a lesson that has no other maker to ask instead
  // (Ghosts' rest-them-all about NOPE, Energy's usual day).
  it('asks no maker about the same pet as the day before while others are left', () => {
    const before = LESSON_KEYS.flatMap((key) => repeatsOf(key, false))
    const after = LESSON_KEYS.flatMap((key) => repeatsOf(key, true))

    expect(before.length).toBeGreaterThan(60)
    expect(after.length).toBeLessThanOrEqual(before.length / 4)
  }, 120_000)
})

describe('an open check-up', () => {
  // The tester's day 6: "MRKT is -13% today, with health 0 out of 100" on the Dips card while
  // MRKT's check-up waited.
  const openOn = (day, pets) => {
    const isOpen = (pet) => needsCheckup(pet) && checkupQuizOf({ pet, day: dateOf(day) }) !== null

    return pets.filter(isOpen).map((pet) => pet.address)
  }

  const flaggedOf = (pet) => {
    const isFlagged = (vital) => ['bad', 'watch'].includes(vital.verdict)

    return (pet?.vitals ?? []).filter(isFlagged).map((vital) => vital.key)
  }

  // The row a question reads, as the rule reads it, and the ones it reads without a metric.
  const ROWS = {
    'pools.yourBag': 'bag',
    'holders.fewSellers': 'topHolders',
    'plans.protects': 'liquidityChange',
    'slippage.fetchGuess': 'bag',
    'slippage.fetchListed': 'bag',
    'slippage.shareOfPools': 'bag'
  }

  const leaksOf = ({ day, pets, open }) => (question) => {
    const row = question.fact?.metric ?? ROWS[question.id]
    const petOf = (mint) => pets.find((pet) => pet.address === mint)
    const isGiven = (mint) => open.includes(mint) && flaggedOf(petOf(mint)).includes(row)
    const given = row ? mintsOf(question).filter(isGiven) : []
    const nameOf = (mint) => petOf(mint)?.symbol ?? mint

    return given.map((mint) => `day ${ day } ${ question.id } reads ${ nameOf(mint) }'s ${ row }`)
  }

  const healthLeaksOf = ({ day, pets, open }) => (text) => {
    const isNamed = (pet) => open.includes(pet.address) && text.includes(`${ pet.symbol } `)

    return /health \d+/.test(text) && pets.some(isNamed) ? [`day ${ day }: ${ text }`] : []
  }

  const settingsOf = (day) => {
    const pets = petsOn(day)

    return { day, pets, open: openOn(day, pets) }
  }

  it('finds open check-ups on the sample days', () => {
    const counts = SAMPLE_DAYS.map((day) => settingsOf(day).open.length)

    expect(Math.min(...counts)).toBeGreaterThan(0)
  })

  it('keeps the health number and the flagged rows out of every lesson and practice', () => {
    const problems = SAMPLE_DAYS.flatMap((day) => {
      const settings = settingsOf(day)
      const history = { checkupOpen: settings.open }
      const builds = [lessonOf, practiceLessonOf]

      return LESSON_KEYS.flatMap((key) => builds.flatMap((build) => [0, 1].flatMap((round) => {
        const lesson = build(key, settings.pets, dateOf(day), round, {}, history)
        const questions = lesson.questions.flatMap((question) => [question, question.retry])

        return [
          ...healthLeaksOf(settings)(lesson.idea ?? ''),
          ...questions.filter(Boolean).flatMap(leaksOf(settings)),
          ...questions.filter(Boolean).flatMap(textsOf).flatMap(healthLeaksOf(settings))
        ]
      })))
    })

    expect([...new Set(problems)].slice(0, 10)).toEqual([])
  }, 60_000)

  it('keeps them out of the daily quiz and the pets\' own questions', () => {
    const problems = SAMPLE_DAYS.flatMap((day) => {
      const settings = settingsOf(day)
      const history = { checkupOpen: settings.open }
      const quiz = quizOf(LESSON_KEYS, settings.pets, dateOf(day), 0, history).questions

      const asked = settings.pets.map((pet) => {
        return petQuestionOf(LESSON_KEYS, pet, dateOf(day), history)
      }).filter(Boolean)

      return [...quiz, ...asked].flatMap(leaksOf(settings))
    })

    expect(problems).toEqual([])
  })

  // A leak on a card: "POND is worth $1.9M." on the Size card while POND's check-up asks about
  // its market cap.
  it('teaches no card that shows an open pet\'s flagged row', () => {
    const problems = SAMPLE_DAYS.flatMap((day) => {
      const { pets, open } = settingsOf(day)
      const history = { checkupOpen: open }
      const petOf = (mint) => pets.find((pet) => pet.address === mint)

      const showsFlagged = (lesson) => {
        const isOpen = open.includes(lesson.teacher?.mint)
        const flagged = flaggedOf(petOf(lesson.teacher?.mint))

        return isOpen && lessonByKey(lesson.key).card.some((row) => flagged.includes(row))
      }

      const lessons = LESSON_KEYS.map((key) => lessonOf(key, pets, dateOf(day), 0, {}, history))

      return lessons.filter(showsFlagged).map((lesson) => `day ${ day } ${ lesson.key }`)
    })

    expect(problems).toEqual([])
  })

  it('still names the health when the check-up is answered', () => {
    const [mrkt] = petsOn(6).filter((pet) => pet.symbol === 'MRKT')
    const about = mrkt.address
    const open = lessonOf('dips', petsOn(6), dateOf(6), 0, {}, { about, checkupOpen: [about] })
    const answered = lessonOf('dips', petsOn(6), dateOf(6), 0, {}, { about })

    expect(open.teacher.mint).toBe(about)
    expect(open.idea).not.toMatch(/health/)
    expect(answered.idea).toMatch(/MRKT is -13% today, with health 0 out of 100;/)
  })

  // The tester's day 1: "FALL is -55% today, with health 75 out of 100" read like a mistake. A
  // health that is not low says nothing about the dip.
  it('leaves a good health out of the Dips card', () => {
    const [fall] = petsOn(1).filter((pet) => pet.symbol === 'FALL')
    const lesson = lessonOf('dips', petsOn(1), dateOf(1), 0, {}, { about: fall.address })

    expect(lesson.teacher.mint).toBe(fall.address)
    expect(lesson.idea).toMatch(/FALL is -55% today/)
    expect(lesson.idea).not.toMatch(/health/)
  })
})

// The questions of one idea in other words (lessons.js SAME_IDEAS), read with the test's own code
// for a coin's own three days.
const ideaOf = (question) => {
  if (question.id !== 'time.liveThree') return SAME_IDEAS[question.id] ?? null

  return question.fact.shown < 0 ? 'threeDowns' : 'threeUps'
}

describe('a round\'s ideas', () => {
  // The tester's Stablecoins round asked "What is a stablecoin for?" and "A stablecoin is a good
  // place for money you want to grow" one after the other. The second one asks another idea now
  // (stablecoins.othersStillMove), so Stablecoins keeps a true or false.
  it('never asks one idea twice in a lesson or practice, over every day and round', () => {
    const problems = [...WALLETS, ['2026-12-07', REAL_WALLET_PETS]].flatMap(([date, pets]) => {
      return ['stablecoins', 'together', 'time'].flatMap((key) => [0, 1, 2, 3].flatMap((round) => {
        return [lessonOf, practiceLessonOf].map((build) => build(key, pets, date, round))
      })).flatMap((lesson) => {
        const ideas = lesson.questions.map(ideaOf).filter(Boolean)
        const isTwice = new Set(ideas).size < ideas.length

        return isTwice ? [`${ lesson.key } ${ date }: ${ ideas.join(', ') }`] : []
      })
    })

    expect(problems).toEqual([])
    expect(SAME_IDEAS['together.sameDayBets']).toBe(SAME_IDEAS['together.tradeOff'])
    expect(SAME_IDEAS['time.whyNotAdd']).toBe(SAME_IDEAS['time.multiply'])
  }, 60_000)
})

describe('Together on a real wallet', () => {
  const questions = [0, 1, 2, 3].flatMap((round) => {
    return [lessonOf, practiceLessonOf].flatMap((build) => {
      return build('together', REAL_WALLET_PETS, '2026-12-07', round).questions
    })
  })

  const isExample = (mint) => !REAL_WALLET_PETS.some((pet) => pet.address === mint)

  // The tester's real wallet was asked about "3 sample coins": BEAM, MRKT and OAK.
  it('asks about the wallet\'s own coins, never sample coins that look like its own', () => {
    const texts = questions.flatMap(textsOf)
    const DAY_LISTS = ['together.otherWay', 'together.howManyFell']
    const dayLists = questions.filter((question) => DAY_LISTS.includes(question.id))
    const shownOf = (question) => [...mintsOf(question), ...(question.fact.shows ?? [])]

    expect(texts.filter((text) => /sample/i.test(text))).toEqual([])
    expect(dayLists.flatMap(shownOf).filter(isExample)).toEqual([])
  })

  // Its own coins that moved all wear a calm face, so the faces can't say which went the other
  // way, and too few of them moved for a count: made-up days ask instead.
  it('asks a made-up day when its own coins can\'t make a day question', () => {
    const ids = questions.map((question) => question.id)

    expect(ids).not.toContain('together.otherWay')
    expect(ids).toContain('together.mixedDay')
  })
})

// The tester's "Which one went the other way?" showed each coin's % on its option.
it('shows no numbers on the options of "Which one went the other way?"', () => {
  const otherWays = WALLETS.flatMap(([date, pets]) => [0, 1, 2, 3].flatMap((round) => {
    return lessonOf('together', pets, date, round).questions
  })).filter((question) => question.id === 'together.otherWay')

  expect(otherWays.length).toBeGreaterThan(0)
  expect(otherWays.flatMap((question) => question.options).filter((option) => option.note))
    .toEqual([])

  expect(otherWays.every((question) => /Read their faces\.$/.test(question.prompt))).toBe(true)
})

describe('a round\'s sums', () => {
  const isSum = (question) => typeof question.sum === 'string'

  // The tester counted 3 sums in Average price, Size and Swings rounds. The third was an idea
  // question whose why shows a worked example (average.middle, size.sameRise, swings.sameSwing):
  // its answer follows from the idea, so it is not one of SUM_KINDS.
  it('asks at most 2 sums of 2 kinds in every lesson and practice, over every day and round', () => {
    const problems = [...WALLETS, ['2026-12-07', REAL_WALLET_PETS]].flatMap(([date, pets]) => {
      return LESSON_KEYS.flatMap((key) => [0, 1, 2].flatMap((round) => {
        return [lessonOf, practiceLessonOf].map((build) => build(key, pets, date, round))
      })).flatMap((lesson) => {
        const sums = lesson.questions.filter(isSum).map((question) => question.sum)
        const isOver = sums.length > 2 || new Set(sums).size < sums.length

        return isOver ? [`${ lesson.key } ${ date }: ${ sums.join(', ') }`] : []
      })
    })

    expect(problems).toEqual([])
    expect(Object.keys(SUM_KINDS)).not.toContain('average.middle')
  }, 60_000)
})

// The step the screen gives a slider (components/school/schoolWords.js stepOf).
const NICE = [1, 2, 5, 10]

const powerOf = (value) => 10 ** Math.floor(Math.log10(value))

const niceAtLeast = (value) => {
  return NICE.map((nice) => nice * powerOf(value)).find((nice) => nice >= value * (1 - 1e-9))
}

const niceAtMost = (value) => {
  return NICE.map((nice) => nice * powerOf(value)).findLast((nice) => nice <= value * (1 + 1e-9))
}

const shownStepOf = ({ range, within }) => {
  const round = niceAtLeast(Math.max(range.step ?? 0, (range.max - range.min) / SLIDER_POSITIONS))
  const step = within > 0 && round > within * 2 ? niceAtMost(within * 2) : round
  const isWhole = range.unit === '%' || !range.unit

  return isWhole ? Math.max(1, step) : step
}

const isOnStep = (value, step) => Math.abs(value / step - Math.round(value / step)) < 1e-6

const isGuess = (question) => question?.type === 'guess'

const guessesOf = () => [...WALLETS, ['2026-12-07', REAL_WALLET_PETS]].flatMap(([date, pets]) => {
  return LESSON_KEYS.flatMap((key) => [0, 1].flatMap((round) => {
    return [lessonOf, practiceLessonOf].flatMap((build) => build(key, pets, date, round).questions)
  }))
}).flatMap((question) => [question, question.retry]).filter(isGuess)

describe('a slider', () => {
  // Only estimates are sliders (fees.tenTrips, time.threeUps), and each has its
  // answer as a stop: the sums that had none (a 4 digit average of cent prices, a dollar move on
  // a slider thousands of dollars wide) are choices now.
  const ALLOWED = []

  // The tester's Average price slider stepped $0.0005 and could not stop on $0.01575.
  it('has its answer as a stop the screen shows, but for a few', () => {
    const guesses = guessesOf()
    const isOff = (question) => !isOnStep(question.answer, shownStepOf(question))
    const off = guesses.filter(isOff)
    const isNotAllowed = (id) => !ALLOWED.includes(id)

    expect(guesses.length).toBeGreaterThan(100)
    expect(off).toEqual([])
    expect([...new Set(off.map((question) => question.id))].filter(isNotAllowed)).toEqual([])
  }, 60_000)

  // The tester's Time slider read "$100.00 | $100.00 | $250.00": it started on the $100 the
  // prompt starts from. Its retry ran from $0, a value three rises never reach.
  it('does not start three rises at the $100 they start from, nor run under it', () => {
    const threeUps = guessesOf().filter((question) => question.id === 'time.threeUps')
    const isAtStart = ({ range }) => range.min < 100 || range.start === 100

    expect(threeUps.length).toBeGreaterThan(0)
    expect(threeUps.filter(isAtStart)).toEqual([])
  }, 60_000)

  // Fees over 5 trips at 0.5% (a true 4.9%) started at the slider's 50% end and 7 read
  // "Close enough"; $186 for three rises to $195 did too.
  it('starts mid-range, and reads close only within 15% and 2 stops', () => {
    const fees = guessesOf().filter((question) => question.id === 'fees.tenTrips')
    const isOffTheEnds = ({ range }) => range.start !== range.min && range.start !== range.max
    const five = fees.find((question) => question.answer === 5)
    const ups = guessesOf().find((question) => question.answer === 195)

    expect(five.range.max).toBeLessThanOrEqual(15)
    expect(five.range.start).not.toBe(five.range.max)
    expect(fees.every(isOffTheEnds)).toBe(true)

    expect([5, 6, 7].map((value) => guessResultOf(five, value)))
      .toEqual(['right', 'wrong', 'wrong'])

    expect([195, 193, 186].map((value) => guessResultOf(ups, value)))
      .toEqual(['right', 'close', 'wrong'])
  }, 60_000)

  it('stops on $0.01575 and on $0.02025, in a range a third of the answer wide or more', () => {
    const placedAt = (answer) => {
      const range = { min: 0, max: answer * 3, step: answer / 100, unit: '$' }
      const question = guessQuestion({ prompt: '', range, answer, within: answer * 0.03 })

      return placedGuess(question, rngOf(String(answer)))
    }

    for (const answer of [0.01575, 0.02025]) {
      const question = placedAt(answer)

      expect(isOnStep(answer, shownStepOf(question))).toBe(true)
      expect(question.range.max - question.range.min).toBeGreaterThanOrEqual(answer / 3)
    }
  })
})

// The tester's real wallet drew the sample PCAT egg, tagged "example", in an Average price lesson.
describe('an example pet', () => {
  it('is never an egg: a sample egg stands in hatched, as it is on day 2', () => {
    const eggs = Object.values(demoCardsOn(1)).filter((card) => card.state.stage === 'egg')
    const exampleOf = (mint) => EXAMPLE_PETS.find((pet) => pet.address === mint) ?? null
    const isOwn = (mint) => REAL_WALLET_PETS.some((pet) => pet.address === mint)

    const shown = LESSON_KEYS.flatMap((key) => [0, 1, 2].flatMap((round) => {
      return lessonOf(key, REAL_WALLET_PETS, '2026-12-07', round).questions
    })).flatMap(mintsOf).filter((mint) => !isOwn(mint))

    expect(eggs.length).toBeGreaterThan(0)
    expect(EXAMPLE_PETS.filter((pet) => pet.stage === 'egg')).toEqual([])
    const standIns = eggs.map((card) => exampleOf(card.state.address))
    expect(standIns).not.toContain(null)
    expect(standIns.map((pet) => pet.stage)).not.toContain('egg')
    expect(shown.length).toBeGreaterThan(0)
    expect(shown.map(exampleOf).filter((pet) => pet?.stage === 'egg')).toEqual([])
  }, 60_000)
})
