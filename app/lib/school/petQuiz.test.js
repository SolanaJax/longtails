import { describe, expect, it } from 'vitest'
import { DEMO_CARDS, demoCardsOn } from '@/app/lib/demo'
import { DAY } from '@/app/lib/format'
import { newGameBook } from '@/app/lib/game/book'
import { LEVEL_STARTS } from '@/app/lib/game/levels'
import { lookCountOf } from '@/app/lib/attention'
import { needsCheckup, newCareRecord, utcDayOf } from '@/app/lib/pet/care'
import { LESSON_KEYS, questionKindOf } from '@/app/lib/school/lessons'
import { CHECKUP_QUIZ } from '@/app/lib/school/words'
import {
  CHECKUP_BOND,
  CHECKUP_FALL_POINTS,
  CHECKUP_RIGHT_REST_DAYS,
  FIRST_PET_QUESTION,
  PET_QUIZ_BOND,
  PET_QUIZ_BONDS_PER_DAY,
  answerCheckupIn,
  checkupFormOf,
  checkupHistoryOf,
  answerPetQuizIn,
  CHECKUPS_PER_DAY,
  askingPetsOf,
  checkupBubbleOf,
  checkupPicksOf,
  checkupQuizOf,
  lastCheckupRowOf,
  warningGapOf,
  petQuizOf,
  petQuizzesOf
} from '@/app/lib/school/petQuiz'

// 2026-12-07 at 12:00 UTC.
const NOON = Date.UTC(2026, 11, 7, 12)
const DAY_OF_NOON = '2026-12-07'

const MINTS = ['A', 'B', 'C', 'D', 'E', 'F', 'G']

const pets = new Map(MINTS.map((mint) => {
  return [mint, { address: mint, mood: 'calm', stage: 'adult', isStablecoin: false }]
}))

const school = (done) => ({
  lessons: Object.fromEntries(done.map((key) => {
    return [key, { days: 1, lastDay: '2026-12-06', perfect: false }]
  })),
  quizDay: null
})

const worldOf = ({ game = {}, care = {}, now = NOON } = {}) => ({
  game: { ...newGameBook(), ...game },
  care,
  pets,
  now
})

const next = (world, result, now = world.now) => {
  return { ...world, game: result.game, care: result.care, now }
}

const moon = DEMO_CARDS.moonToken.state

describe('petQuizOf', () => {
  it('asks from a finished lesson first', () => {
    const question = petQuizOf({ school: school(['size']), pet: moon, day: DAY_OF_NOON })

    expect(question.lesson).toBe('size')
  })

  // STDY asked about its mint key on day 6, before the Keys lesson, and its miss line "STDY's
  // mint key is set." taught nothing. A pet asks only about ideas a finished lesson taught.
  it('asks nothing before a lesson is finished but the opener', () => {
    expect(petQuizOf({ school: school([]), pet: moon, day: DAY_OF_NOON })).toBeNull()
  })

  it('asks only from finished lessons, never an open one not finished yet', () => {
    const done = new Set(['average', 'mood'])

    const lessons = Object.values(DEMO_CARDS).flatMap((card) => {
      const settings = { school: school([...done]), pet: card.state, day: DAY_OF_NOON }
      const question = petQuizOf(settings)

      return question ? [question.lesson] : []
    })

    expect(lessons.length).toBeGreaterThan(3)
    expect(lessons.filter((key) => !done.has(key))).toEqual([])
  })

  it('is the same question all day', () => {
    const settings = { school: school(['mood', 'energy', 'size']), pet: moon, day: DAY_OF_NOON }

    expect(petQuizOf(settings)).toEqual(petQuizOf(settings))
  })

  it('is null with no pet, and asks about the pet itself', () => {
    const everyLesson = school(LESSON_KEYS)

    expect(petQuizOf({ school: everyLesson, pet: null, day: DAY_OF_NOON })).toBeNull()
    expect(petQuizOf({ school: everyLesson, pet: moon, day: DAY_OF_NOON }).pet.mint)
      .toBe(moon.address)
  })

  it('never asks from an egg', () => {
    const egg = { ...moon, stage: 'egg' }

    expect(petQuizOf({ school: school(LESSON_KEYS), pet: egg, day: DAY_OF_NOON })).toBeNull()
  })

  it('asks a new player first which of two pets had the better day, in its own voice', () => {
    const happy = DEMO_CARDS.happyToken.state
    const sad = DEMO_CARDS.sadToken.state
    const settings = { school: school([]), pet: happy, day: DAY_OF_NOON, pets: [happy, sad] }
    const question = petQuizOf(settings)

    expect(question).toMatchObject({
      id: FIRST_PET_QUESTION,
      prompt: 'Who had the better day, me or GLUM? Read our faces.',
      answer: happy.address,
      pet: { mint: happy.address }
    })

    expect(petQuizOf({ ...settings, pets: [happy] })).toBeNull()
  })

  // A new player, one half way through school and one done with it, on 14 sample days. Only the
  // opener names one other pet: the one whose face it is compared with.
  it('has every sample pet ask about itself and name no other pet but the opener\'s', () => {
    const schools = [newGameBook().school, school(LESSON_KEYS.slice(0, 8)), school(LESSON_KEYS)]
    const days = Array.from({ length: 14 }, (_, index) => index + 1)

    const problems = days.flatMap((sampleDay) => {
      const samples = Object.values(demoCardsOn(sampleDay)).map((card) => card.state)
      const day = `2026-12-${ String(sampleDay).padStart(2, '0') }`

      return schools.flatMap((current) => {
        const questions = petQuizzesOf({ school: current, pets: samples, day })

        return samples.flatMap((pet) => {
          const question = questions.get(pet.address)
          if (!question) return []

          const texts = [
            question.prompt,
            question.voice,
            question.clue,
            ...(question.options ?? []).map((option) => option.text)
          ].filter(Boolean).join(' ')

          const isOther = (other) => other.address !== pet.address
          const named = samples.filter(isOther).filter((other) => {
            return new RegExp(`\\b${ other.symbol }\\b`).test(texts)
          })

          const label = `day ${ sampleDay } ${ pet.symbol } ${ question.id }`
          const allowed = question.id === FIRST_PET_QUESTION ? 1 : 0
          const about = question.pet?.mint === pet.address

          return [
            about ? null : `${ label }: about ${ question.pet?.name }`,
            ...named.slice(allowed).map((other) => `${ label }: names ${ other.symbol }`)
          ].filter(Boolean)
        })
      })
    })

    expect(problems).toEqual([])
  })

  // Every sample pet over 14 days, for a player half way through school and one done with it.
  it('never has two pets ask the same kind of question on one day', () => {
    const schools = [school(LESSON_KEYS.slice(0, 8)), school(LESSON_KEYS)]

    const repeats = Array.from({ length: 14 }, (_, index) => index + 1).flatMap((sampleDay) => {
      const samples = Object.values(demoCardsOn(sampleDay)).map((card) => card.state)
      const day = `2026-12-${ String(sampleDay).padStart(2, '0') }`

      return schools.flatMap((current) => {
        const ids = [...petQuizzesOf({ school: current, pets: samples, day }).values()]
          .filter(Boolean)
          .map((question) => question.id)

        return ids.filter((id, index) => ids.indexOf(id) !== index).map((id) => `${ day } ${ id }`)
      })
    })

    expect(repeats).toEqual([])
  })

  it('rests a kind any pet was asked for 3 days, while others are left', () => {
    const samples = Object.values(DEMO_CARDS).map((card) => card.state)
    const done = school(LESSON_KEYS)
    const today = petQuizzesOf({ school: done, pets: samples, day: DAY_OF_NOON })
    const { id } = [...today.values()].find(Boolean)
    const askedOn = (day) => ({ ...done, asked: { [id]: day } })
    const idsOn = (day, settings) => {
      return [...petQuizzesOf({ ...settings, pets: samples, day }).values()]
        .filter(Boolean)
        .map((question) => question.id)
    }

    expect(idsOn('2026-12-08', { school: askedOn(DAY_OF_NOON) })).not.toContain(id)
    expect(idsOn('2026-12-09', { school: askedOn(DAY_OF_NOON) })).not.toContain(id)
  })

  it('has only the pets with a face to read ask a new player', () => {
    const cards = [DEMO_CARDS.sleepyToken, DEMO_CARDS.happyToken, DEMO_CARDS.sadToken]
    const pets = cards.map((card) => card.state)
    const asking = askingPetsOf({ school: school([]), pets, day: DAY_OF_NOON })
    const later = askingPetsOf({ school: school(['average']), pets, day: DAY_OF_NOON })

    expect([...asking]).toEqual([pets[1].address, pets[2].address])
    expect(later.has(DEMO_CARDS.sleepyToken.state.address)).toBe(true)
  })

  it('never has a stuck bag or a copycat ask', () => {
    const bag = { key: 'bag', value: 920, verdict: 'bad' }
    const stuck = { ...DEMO_CARDS.stuckBag.state, vitals: [bag] }
    const copycat = { ...DEMO_CARDS.happyToken.state, copycat: { of: 'SOL' } }
    const pets = [stuck, copycat, moon]
    const asking = askingPetsOf({ school: school(LESSON_KEYS), pets, day: DAY_OF_NOON })

    expect([...asking]).toEqual([moon.address])
  })

  it('never has a ghost ask, on the sample\'s ghost days or anywhere', () => {
    const ghostDays = [6, 7, 8, 9, 10, 11, 12]

    const asked = ghostDays.flatMap((sampleDay) => {
      const day = new Date(Date.UTC(2026, 11, sampleDay)).toISOString().slice(0, 10)
      const pets = Object.values(demoCardsOn(sampleDay)).map((card) => card.state)
      const ghosts = pets.filter((pet) => pet.stage === 'ghost')
      const questions = petQuizzesOf({ school: school(LESSON_KEYS), pets, day })
      const asking = askingPetsOf({ school: school(LESSON_KEYS), pets, day })
      const isAsking = (ghost) => questions.get(ghost.address) || asking.has(ghost.address)

      expect(ghosts.length).toBeGreaterThan(0)

      return ghosts.filter(isAsking).map((ghost) => `${ sampleDay } ${ ghost.symbol }`)
    })

    const dead = DEMO_CARDS.deadToken.state

    expect(asked).toEqual([])
    expect(petQuizOf({ school: school(LESSON_KEYS), pet: dead, day: DAY_OF_NOON })).toBeNull()
  })

  // The sample days 1 to 12, as [sampleDay, 'YYYY-MM-DD'].
  const SAMPLE_DAYS = Array.from({ length: 12 }, (_, index) => {
    return [index + 1, new Date(Date.UTC(2026, 11, index + 1)).toISOString().slice(0, 10)]
  })

  // A player with the first 3, 6 .. 21 lessons done.
  const SCHOOLS = [3, 6, 9, 12, 15, 18, 21].map((done) => school(LESSON_KEYS.slice(0, done)))

  const wordsOf = (question) => {
    const options = (question.options ?? []).flatMap((option) => [option.text, option.note])

    return [question.prompt, question.voice, question.clue, question.why, ...options]
      .filter((text) => typeof text === 'string')
  }

  // "health 0", "health is 60" or "60 out of 100".
  const healthPatternOf = (health) => {
    return new RegExp(`\\b${ health } out of 100|health\\b[^.]{0,20}\\b${ health }\\b`, 'i')
  }

  it('never gives a waiting check-up away: no check-up verdict, no health number', () => {
    let checked = 0

    const telling = SAMPLE_DAYS.flatMap(([sampleDay, day]) => {
      const pets = Object.values(demoCardsOn(sampleDay)).map((card) => card.state)
      const isWaiting = (pet) => needsCheckup(pet) && checkupQuizOf({ pet, day }) !== null
      const waiting = pets.filter(isWaiting)

      return SCHOOLS.flatMap((progress) => {
        const questions = petQuizzesOf({ school: progress, pets, day })

        return waiting.flatMap((pet) => {
          const question = questions.get(pet.address)
          if (!question) return []

          checked += 1
          const health = healthPatternOf(pet.health)
          const isTelling = (text) => /check-up/i.test(text) || health.test(text)
          const tells = wordsOf(question).some(isTelling)

          return tells ? [`${ sampleDay } ${ pet.symbol } ${ question.id }`] : []
        })
      })
    })

    expect(checked).toBeGreaterThan(150)
    expect([...new Set(telling)]).toEqual([])
  })

  it('still asks about the check-up once the pet has none waiting', () => {
    const ids = SAMPLE_DAYS.flatMap(([sampleDay, day]) => {
      const pets = Object.values(demoCardsOn(sampleDay)).map((card) => card.state)
      const calm = pets.filter((pet) => !needsCheckup(pet))

      return SCHOOLS.flatMap((progress) => {
        const questions = petQuizzesOf({ school: progress, pets, day })

        return calm.map((pet) => questions.get(pet.address)?.id)
      })
    })

    expect(ids).toContain('holders.verdict')
  })

  it('asks a question the player missed first, marked again', () => {
    const settings = { school: school(LESSON_KEYS), pet: moon, day: DAY_OF_NOON }
    const usual = petQuizOf(settings)
    const missedId = 'size.million'
    const missed = { ...settings.school, missed: { [missedId]: '2026-12-05' } }
    const question = petQuizOf({ ...settings, school: missed })

    expect(usual.id).not.toBe(missedId)
    expect(question).toMatchObject({ id: missedId, again: true })
  })

  it('asks in the pet\'s own voice where the maker has one', () => {
    const settings = { school: school(LESSON_KEYS), pet: moon, day: DAY_OF_NOON }
    const missed = { ...settings.school, missed: { 'size.million': '2026-12-05' } }
    const question = petQuizOf({ ...settings, school: missed })

    expect(question.prompt).toBe(question.voice)
    expect(question.prompt).toMatch(/^I cost \$[\d.]+\. What would 1,000,000 of me be worth\?$/)
  })

  it('asks mostly a choice or true or false, a sum or a guess some days', () => {
    const days = Array.from({ length: 30 }, (_, index) => {
      return new Date(NOON + index * DAY).toISOString().slice(0, 10)
    })

    const types = Object.values(DEMO_CARDS).flatMap((card) => days.map((day) => {
      const quiz = petQuizOf({ school: school(LESSON_KEYS), pet: card.state, day })

      return quiz ? questionKindOf(quiz) : null
    })).filter(Boolean)

    const share = (type) => types.filter((kind) => kind === type).length / types.length

    expect(share('choice') + share('truth')).toBeGreaterThan(0.6)
    expect(share('guess') + share('worked')).toBeGreaterThan(0.1)
  })
})

describe('answering a pet quiz', () => {
  it(`gives +${ PET_QUIZ_BOND } bond when right and says what it did to the level`, () => {
    const care = { A: { bond: LEVEL_STARTS[1] - PET_QUIZ_BOND } }
    const result = answerPetQuizIn(worldOf({ care }), 'A', { right: true })

    expect(result.change).toEqual({
      ok: true,
      right: true,
      bond: PET_QUIZ_BOND,
      levelBefore: 1,
      levelAfter: 2,
      look: 'bow',
      lookWorn: true,
      giftPacked: false,
      milestone: null
    })

    expect(result.care.A.bond).toBe(LEVEL_STARTS[1])
    expect(result.game.pets.A).toMatchObject({ quizDay: DAY_OF_NOON, seenLevel: 2 })
    expect(result.game.today.quizBonds).toBe(1)
  })

  it('gives no bond when wrong, but the pet has asked for today and the day counts', () => {
    const world = worldOf({ care: { A: { ...newCareRecord(NOON), bond: 3 } } })
    const result = answerPetQuizIn(world, 'A', { right: false })

    expect(result.change).toMatchObject({ ok: true, right: false, bond: 0, look: null })
    expect(result.care.A).toMatchObject({ bond: 3, daysTogether: 1 })
    expect(result.game.pets.A.quizDay).toBe(DAY_OF_NOON)
    expect(result.game.today.quizBonds).toBe(0)
  })

  it('asks once a UTC day per pet', () => {
    const first = answerPetQuizIn(worldOf(), 'A', { right: true })
    const again = answerPetQuizIn(next(worldOf(), first), 'A', { right: true })
    const tomorrow = answerPetQuizIn(next(worldOf(), first, NOON + DAY), 'A', { right: true })

    expect(again.change).toEqual({ ok: false, reason: 'asked' })
    expect(tomorrow.change).toMatchObject({ ok: true, bond: PET_QUIZ_BOND })
  })

  it(`pays bond ${ PET_QUIZ_BONDS_PER_DAY } times a day across the wallet`, () => {
    const answerAll = (world) => MINTS.reduce((state, mint) => {
      const result = answerPetQuizIn(state.world, mint, { right: true })

      return { world: next(state.world, result), bonds: [...state.bonds, result.change.bond] }
    }, { world, bonds: [] })

    const today = answerAll(worldOf())

    const paid = [...Array(PET_QUIZ_BONDS_PER_DAY).fill(PET_QUIZ_BOND), 0, 0]

    expect(today.bonds).toEqual(paid)
    expect(today.world.game.today.quizBonds).toBe(PET_QUIZ_BONDS_PER_DAY)

    const tomorrow = answerAll({ ...today.world, now: NOON + DAY })

    expect(tomorrow.bonds).toEqual(paid)
  })

  it('is the care goal, right or wrong, lights the flame and pays no treats', () => {
    const result = answerPetQuizIn(worldOf(), 'A', { right: true })
    const wrong = answerPetQuizIn(worldOf(), 'A', { right: false })

    expect(result.game.today).toMatchObject({ learn: false, care: true })
    expect(wrong.game.today.care).toBe(true)
    expect(result.game.treats).toBe(0)
    expect(result.game.flame).toEqual({ days: 1, lastDay: DAY_OF_NOON })
  })

  it('marks the kind asked today, so it rests for every pet', () => {
    const result = answerPetQuizIn(worldOf(), 'A', { right: true, id: 'size.million' })

    expect(result.game.school.asked).toEqual({ 'size.million': DAY_OF_NOON })
  })

  it('adds a wrong answer to the missed list and takes a right one off it', () => {
    const wrong = answerPetQuizIn(worldOf(), 'A', { right: false, id: 'size.million' })
    const missed = wrong.game.school.missed
    const tomorrow = next(worldOf(), wrong, NOON + DAY)
    const right = answerPetQuizIn(tomorrow, 'A', { right: true, id: 'size.million' })

    expect(missed).toEqual({ 'size.million': DAY_OF_NOON })
    expect(right.game.school.missed).toEqual({})
  })

  it('refuses a pet that is not in the habitat', () => {
    expect(answerPetQuizIn(worldOf(), 'Z', { right: true }).change)
      .toEqual({ ok: false, reason: 'unknown' })
  })

  it('refuses a ghost or an egg: they ask nothing', () => {
    const quiet = new Map([
      ['G', { address: 'G', stage: 'ghost' }],
      ['E', { address: 'E', stage: 'egg' }]
    ])

    const world = { ...worldOf(), pets: quiet }

    expect(answerPetQuizIn(world, 'G', { right: true }).change)
      .toEqual({ ok: false, reason: 'quiet' })

    expect(answerPetQuizIn(world, 'E', { right: true }).change)
      .toEqual({ ok: false, reason: 'quiet' })
  })
})

describe('checkupQuizOf', () => {
  const slowRug = DEMO_CARDS.slowRug.state

  // The first 14 days of December, as 'YYYY-MM-DD'.
  const DAYS = Array.from({ length: 14 }, (_, index) => {
    return new Date(Date.UTC(2026, 11, index + 1)).toISOString().slice(0, 10)
  })

  const isFlagged = (row) => ['bad', 'watch'].includes(row.verdict)
  const isGood = (row) => row.verdict === 'good'

  // What each kind's answer row and other rows must be, from the pet's own rows.
  const KIND_RULES = {
    problem: { isAnswer: isFlagged, isOther: isGood },
    notProblem: { isAnswer: isGood, isOther: isFlagged },
    healthUp: {
      isAnswer: (row, pet) => pet.healthParts.some((part) => part.key === row.key),
      isOther: (row, pet) => isGood(row) && !pet.healthParts.some((part) => part.key === row.key)
    },
    sellToday: {
      isAnswer: (row) => isFlagged(row) && ['liquidity', 'liquidityChange', 'bag'].includes(row.key),
      isOther: isGood
    },
    mostCost: {
      isAnswer: (row, pet) => pointsOf(pet, row.key) > 0,
      isOther: (row, pet, answer) => pointsOf(pet, row.key) < pointsOf(pet, answer.key)
    }
  }

  const pointsOf = (pet, key) => {
    return Math.abs(pet.healthParts.find((part) => part.key === key)?.points ?? 0)
  }

  // Every check-up question the sample asks over 14 days, with its pet.
  const allAsked = () => DAYS.flatMap((day, index) => {
    return Object.values(demoCardsOn(index + 1)).flatMap((card) => {
      const question = checkupQuizOf({ pet: card.state, day })

      return question ? [{ question, pet: card.state }] : []
    })
  })

  it('asks each kind true to the pet\'s rows, with their numbers', () => {
    const asked = allAsked()

    const wrong = asked.filter(({ question, pet }) => {
      const rowOf = (key) => pet.vitals.find((vital) => vital.key === key)
      const { isAnswer, isOther } = KIND_RULES[question.kind]
      const others = question.options.filter((option) => option.key !== question.answer)
      const notes = question.options.map((option) => rowOf(option.key).display)

      return [
        question.id === `checkup.${ question.kind }`,
        question.prompt === CHECKUP_QUIZ.prompts[question.kind],
        question.options.length === 3,
        isAnswer(rowOf(question.answer), pet),
        others.every((option) => isOther(rowOf(option.key), pet, rowOf(question.answer))),
        question.why.startsWith(rowOf(question.answer).explanation),
        question.options.every((option, index) => option.note === notes[index])
      ].includes(false)
    })

    expect(new Set(asked.map(({ question }) => question.kind)))
      .toEqual(new Set(Object.keys(KIND_RULES)))

    expect(wrong.map(({ question }) => `${ question.pet.name } ${ question.id }`)).toEqual([])
  })

  it('says what a row that costs health costs, and that the other two cost nothing', () => {
    const question = DAYS
      .map((day) => checkupQuizOf({ pet: slowRug, day }))
      .find((asked) => asked.kind === 'healthUp')

    const part = slowRug.healthParts.find((row) => row.key === question.answer)
    const row = slowRug.vitals.find((vital) => vital.key === question.answer)

    expect(question.why).toBe(
      `${ row.explanation } It costs me ${ Math.abs(part.points) } health points. The other two ` +
        'cost nothing.'
    )
  })

  it('never asks the same kind two days in a row, and asks every kind the rows fit', () => {
    const ids = DAYS.map((day) => checkupQuizOf({ pet: slowRug, day }).id)
    const isAsYesterday = (id, index) => index > 0 && id === ids[index - 1]
    const repeats = ids.filter(isAsYesterday)

    expect(repeats).toEqual([])
    expect(new Set(ids).size).toBe(5)
  })

  it('has SUSD take turns over every kind it fits, none again within 3 days', () => {
    const susd = DEMO_CARDS.depeggedStablecoin.state
    const kinds = DAYS.map((day) => checkupQuizOf({ pet: susd, day }).kind)
    const isSoonAgain = (kind, index) => kinds.slice(index + 1, index + 3).includes(kind)

    expect(new Set(kinds)).toEqual(new Set(['problem', 'healthUp', 'notProblem', 'mostCost']))
    expect(kinds.filter(isSoonAgain)).toEqual([])
  })

  it('offers the fine rows closest to their warning line, not the safest', () => {
    const loose = allAsked().filter(({ question, pet }) => {
      const offered = new Set(question.options.map((option) => option.key))
      const rowOf = (key) => pet.vitals.find((vital) => vital.key === key)
      const isFine = (row) => row.verdict === 'good'
      const isLeftOut = (row) => isFine(row) && !offered.has(row.key)
      const isReadable = (row) => row.display !== 'unknown' && !/unusual|normal/i.test(row.display)
      const isNotFlipped = (row) => !(row.value === true && isFine(row))
      const fitsKind = (row) => question.kind !== 'healthUp' || pointsOf(pet, row.key) === 0
      const fineOffered = question.options.map((option) => rowOf(option.key)).filter(isFine)

      const nearestLeftOut = pet.vitals
        .filter(isLeftOut)
        .filter(isReadable)
        .filter(isNotFlipped)
        .filter(fitsKind)
        .map(warningGapOf)

      const widest = Math.max(...fineOffered.map(warningGapOf))

      return fineOffered.length > 0 && nearestLeftOut.some((gap) => gap < widest)
    })

    expect(loose.map(({ question, pet }) => `${ pet.symbol } ${ question.id }`)).toEqual([])
  })

  it('always offers the costliest row when the kind is about cost or a problem', () => {
    const costKinds = ['problem', 'healthUp', 'mostCost']
    const missing = allAsked().filter(({ question, pet }) => {
      if (!costKinds.includes(question.kind) || pet.healthParts.length === 0) return false

      const costliest = [...pet.healthParts].sort((a, b) => a.points - b.points)[0].key

      return question.answer !== costliest
    })

    expect(missing.map(({ question, pet }) => `${ pet.symbol } ${ question.id }`)).toEqual([])
  })

  it('asks SUSD about its peg, and never offers a "Yes" marked good', () => {
    const susd = DEMO_CARDS.depeggedStablecoin.state
    const questions = DAYS.map((day) => checkupQuizOf({ pet: susd, day })).filter(Boolean)
    const healthUp = questions.filter((question) => question.kind === 'healthUp')
    const options = allAsked().flatMap(({ question, pet }) => {
      return question.options.map((option) => pet.vitals.find((row) => row.key === option.key))
    })

    expect(healthUp.length).toBeGreaterThan(0)
    expect(healthUp.every((question) => question.answer === 'peg')).toBe(true)
    const isYesMarkedGood = (row) => row.value === true && row.verdict === 'good'

    expect(options.filter(isYesMarkedGood)).toEqual([])

    // Few fine rows left, so a "Yes" marked good would be offered if it were allowed.
    const kept = ['peg', 'gtScore', 'liquidity', 'mintAuthority', 'freezeAuthority']
    const frozen = (row) => {
      if (row.key === 'freezeAuthority') {
        return { ...row, value: true, display: 'Yes', verdict: 'good' }
      }

      return kept.includes(row.key) ? row : { ...row, display: 'unknown' }
    }

    const canFreeze = { ...susd, vitals: susd.vitals.map(frozen) }
    const offered = DAYS
      .map((day) => checkupQuizOf({ pet: canFreeze, day }))
      .filter(Boolean)
      .flatMap((question) => question.options.map((option) => option.key))

    expect(offered.length).toBeGreaterThan(0)
    expect(offered).not.toContain('freezeAuthority')
  })

  it('asks which row costs the most only when one clearly does', () => {
    const asked = allAsked().filter(({ question }) => question.kind === 'mostCost')

    const isClear = ({ question, pet }) => question.options
      .filter((option) => option.key !== question.answer)
      .every((option) => pointsOf(pet, option.key) < pointsOf(pet, question.answer))

    expect(asked.length).toBeGreaterThan(0)
    expect(asked.every(isClear)).toBe(true)
    expect(asked[0].question.prompt).toBe('Which of these costs me the most health?')
    expect(asked[0].question.why)
      .toMatch(/It costs me \d+ health points, more than the other two\.$/)
  })

  it('takes turns over the sample\'s 30 days, even as the rows change', () => {
    const before = new Map()

    const repeats = Array.from({ length: 30 }, (_, index) => index + 1).flatMap((sampleDay) => {
      const day = new Date(Date.UTC(2026, 11, sampleDay)).toISOString().slice(0, 10)

      return Object.values(demoCardsOn(sampleDay)).flatMap((card) => {
        const question = checkupQuizOf({ pet: card.state, day })
        const last = before.get(card.state.address)
        before.set(card.state.address, question?.id ?? null)

        return question && question.id === last ? [`${ day } ${ card.state.symbol } ${ last }`] : []
      })
    })

    expect(repeats).toEqual([])
  })

  it('hides the verdicts until answered, and never offers a value that is a verdict', () => {
    const cards = Object.values(demoCardsOn(3))
    const questions = cards.map((card) => checkupQuizOf({ pet: card.state, day: DAY_OF_NOON }))
    const asked = questions.filter(Boolean)
    const rowsOf = (question) => cards.find((card) => card.state.address === question.pet.mint)

    const isTrue = (question) => question.verdicts.every(({ key, verdict }) => {
      return rowsOf(question).state.vitals.find((vital) => vital.key === key).verdict === verdict
    })

    const notes = asked.flatMap((question) => question.options.map((option) => option.note))

    expect(asked.length).toBeGreaterThan(0)
    expect(asked.every((question) => question.hideVerdicts === true)).toBe(true)
    expect(asked.every(isTrue)).toBe(true)
    expect(notes.filter((note) => /unusual|normal|safe|risky|good|bad/i.test(note))).toEqual([])
  })

  it('picks a bad row before one worth watching for "my problem"', () => {
    const problems = DAYS
      .map((day) => checkupQuizOf({ pet: slowRug, day }))
      .filter((question) => question.kind === 'problem')

    const verdictOf = (question) => {
      return slowRug.vitals.find((vital) => vital.key === question.answer).verdict
    }

    expect(problems.length).toBeGreaterThan(0)
    expect(problems.map(verdictOf).every((verdict) => verdict === 'bad')).toBe(true)
  })

  it('is the same all day, and null for a pet with nothing flagged, a ghost or no pet', () => {
    const settings = { pet: slowRug, day: DAY_OF_NOON }

    expect(checkupQuizOf(settings)).toEqual(checkupQuizOf(settings))
    expect(checkupQuizOf({ pet: DEMO_CARDS.healthyLarge.state, day: DAY_OF_NOON })).toBeNull()
    expect(checkupQuizOf({ pet: DEMO_CARDS.deadToken.state, day: DAY_OF_NOON })).toBeNull()
    expect(checkupQuizOf({ pet: null, day: DAY_OF_NOON })).toBeNull()
  })
})

describe('checkupBubbleOf', () => {
  const slowRug = DEMO_CARDS.slowRug.state
  const healthy = DEMO_CARDS.healthyLarge.state

  it('says a line that names no problem while the check-up question waits', () => {
    const line = checkupBubbleOf({ pet: slowRug, care: {}, day: DAY_OF_NOON })
    const labels = slowRug.vitals.map((vital) => vital.label.toLowerCase())

    expect(CHECKUP_QUIZ.bubbles).toContain(line)
    expect(labels.filter((label) => line.toLowerCase().includes(label))).toEqual([])
    expect(line).not.toMatch(/pools|sell|bag|liquidity|price/i)
  })

  it('is null once the check-up is answered today, and for a pet with no question', () => {
    const care = { [slowRug.address]: { answered: { checkup: NOON } } }
    const lastWeek = { [slowRug.address]: { answered: { checkup: NOON - 7 * DAY } } }

    expect(checkupBubbleOf({ pet: slowRug, care, day: DAY_OF_NOON })).toBeNull()
    expect(checkupBubbleOf({ pet: slowRug, care: lastWeek, day: DAY_OF_NOON })).not.toBeNull()
    expect(checkupBubbleOf({ pet: healthy, care: {}, day: DAY_OF_NOON })).toBeNull()
    expect(checkupBubbleOf({ pet: null, care: {}, day: DAY_OF_NOON })).toBeNull()
  })

  it('is null for a pet that does not want a check-up, even with a question to ask', () => {
    const sunny = DEMO_CARDS.happyToken.state

    expect(checkupQuizOf({ pet: sunny, day: DAY_OF_NOON })).not.toBeNull()
    expect(checkupBubbleOf({ pet: sunny, care: {}, day: DAY_OF_NOON })).toBeNull()
  })

  it('gives the same pet the same line', () => {
    const settings = { pet: slowRug, care: {}, day: DAY_OF_NOON }

    expect(checkupBubbleOf(settings)).toBe(checkupBubbleOf({ ...settings, day: '2026-12-08' }))
  })
})

describe('answering the check-up question', () => {
  it(`gives +${ CHECKUP_BOND } bond when right, answers the check-up and is the care goal`, () => {
    const result = answerCheckupIn(worldOf(), 'A', { right: true })

    expect(result.change).toMatchObject({ ok: true, right: true, bond: CHECKUP_BOND })
    expect(result.care.A.bond).toBe(CHECKUP_BOND)
    expect(result.care.A.answered.checkup).toBe(NOON)
    expect(result.game.today.care).toBe(true)
    expect(result.game.treats).toBe(0)
  })

  it('gives no bond when wrong, but still answers the check-up', () => {
    const result = answerCheckupIn(worldOf(), 'A', { right: false })

    expect(result.change).toMatchObject({ ok: true, right: false, bond: 0 })
    expect(result.care.A).toMatchObject({ bond: 0, answered: { checkup: NOON } })
    expect(result.game.today.care).toBe(true)
  })

  it('is answered once a UTC day per pet, and refuses a pet not in the habitat', () => {
    const first = answerCheckupIn(worldOf(), 'A', { right: true })

    expect(answerCheckupIn(next(worldOf(), first), 'A', { right: true }).change)
      .toEqual({ ok: false, reason: 'answered' })

    expect(answerCheckupIn(next(worldOf(), first, NOON + DAY), 'A', { right: true }).change.ok)
      .toBe(true)

    expect(answerCheckupIn(worldOf(), 'Z', { right: true }).change)
      .toEqual({ ok: false, reason: 'unknown' })
  })
})

describe('today\'s check-ups', () => {
  const sampleOn = (day) => Object.values(demoCardsOn(day)).map((card) => card.state)
  const dateOf = (day) => `2026-12-${ String(day).padStart(2, '0') }`
  const symbolsOf = (pets, mints) => {
    return pets.filter((pet) => mints.has(pet.address)).map((pet) => pet.symbol).sort()
  }

  const wantingOn = (pets, day) => {
    const hasCheckup = (pet) => needsCheckup(pet) && checkupQuizOf({ pet, day }) !== null

    return pets.filter(hasCheckup).map((pet) => pet.address)
  }

  const picksOn = (day, { care = {}, game = newGameBook() } = {}) => {
    const pets = sampleOn(day)
    const date = dateOf(day)

    const picks = checkupPicksOf({
      checkups: wantingOn(pets, date),
      care,
      game,
      pets,
      day: date
    })

    return { pets, picks }
  }

  // The tester's header said 5 check-ups with 3 bubbles on day 1.
  it('opens at most 3 a day, worst health first, and the header counts the rest as unwell', () => {
    const { pets, picks } = picksOn(1)
    const troubled = pets.filter(needsCheckup)
    const wanting = new Set(wantingOn(pets, dateOf(1)))
    const worst = pets.filter((pet) => wanting.has(pet.address))
      .sort((a, b) => a.health - b.health || a.address.localeCompare(b.address))
      .slice(0, 3)

    expect(CHECKUPS_PER_DAY).toBe(3)
    expect(wanting.size).toBeGreaterThan(3)
    expect(symbolsOf(pets, picks)).toEqual(worst.map((pet) => pet.symbol).sort())
    expect(lookCountOf(troubled, picks).text).toBe(`3 check-ups, ${ troubled.length - 3 } unwell`)
  })

  // The tester got the same 4 pets on days 3 to 6, and POND and SUSD on days 11 and 12.
  it('lets a pet checked yesterday wait a day unless its health fell, over 12 sample days', () => {
    let care = {}
    let game = newGameBook()
    const opened = []

    for (let day = 1; day <= 12; day += 1) {
      const { pets, picks } = picksOn(day, { care, game })
      const now = Date.parse(`${ dateOf(day) }T12:00:00Z`)
      const world = { game, care, pets: new Map(pets.map((pet) => [pet.address, pet])), now }

      opened.push({ day, picks, healthOf: new Map(pets.map((pet) => [pet.address, pet.health])) })

      const answered = [...picks].reduce((here, mint) => {
        const result = answerCheckupIn(here, mint, { right: true, key: 'liquidity' })

        return { ...here, game: result.game, care: result.care }
      }, world)

      care = answered.care
      game = answered.game
    }

    const twoRunning = opened.slice(1).flatMap(({ day, picks, healthOf }, index) => {
      const before = opened[index]
      const isRepeat = (mint) => {
        return before.picks.has(mint) && healthOf.get(mint) >= before.healthOf.get(mint)
      }


      return [...picks].filter(isRepeat).map((mint) => `${ mint } on day ${ day }`)
    })

    expect(opened.every(({ picks }) => picks.size <= CHECKUPS_PER_DAY)).toBe(true)
    expect(twoRunning).toEqual([])
  })

  // The tester saw SUSD ask "Price vs $1" three times, and MRKT, on its way to a ghost, on days
  // 1, 3 and 4. Played the way the hook does over 15 sample days with every answer wrong: a pet
  // that comes back asks about another row than its last time whenever it has one.
  it('never asks a pet about the same row two check-ups running, over 15 days', () => {
    let care = {}
    let game = newGameBook()
    const rowsBy = new Map()

    for (let day = 1; day <= 15; day += 1) {
      const pets = sampleOn(day)
      const date = dateOf(day)
      const now = Date.parse(`${ date }T12:00:00Z`)
      const isWanting = (pet) => {
        const history = checkupHistoryOf(game, pet.address, date)

        return needsCheckup(pet) && checkupQuizOf({ pet, day: date, ...history }) !== null
      }

      const checkups = pets.filter(isWanting).map((pet) => pet.address)
      const picks = checkupPicksOf({ checkups, care, game, pets, day: date })
      const lights = new Map(pets.map((pet) => [pet.address, pet]))

      for (const mint of picks) {
        const pet = lights.get(mint)
        const question = checkupQuizOf({ pet, day: date, ...checkupHistoryOf(game, mint, date) })
        const answer = { right: false, key: question.fact.key, kind: question.kind }
        const result = answerCheckupIn({ game, care, pets: lights, now }, mint, answer)

        game = result.game
        care = result.care
        rowsBy.set(pet.symbol, [...(rowsBy.get(pet.symbol) ?? []), question.fact.key])
      }
    }

    const isSameAsLast = (row, index, rows) => index > 0 && rows[index - 1] === row
    const repeats = [...rowsBy].filter(([, rows]) => rows.some(isSameAsLast))

    expect(rowsBy.get('SUSD').length).toBeGreaterThanOrEqual(4)
    expect(repeats).toEqual([])
  })

  it('keeps a check-up answered today among the day\'s picks, and its health and row', () => {
    const { pets } = picksOn(1)
    const mrkt = pets.find((pet) => pet.symbol === 'MRKT')
    const onePet = new Map([[mrkt.address, mrkt]])
    const world = { game: newGameBook(), care: {}, pets: onePet, now: NOON }
    const result = answerCheckupIn(world, mrkt.address, { right: true, key: 'liquidity' })
    const picks = checkupPicksOf({
      checkups: [mrkt.address],
      care: result.care,
      game: result.game,
      pets,
      day: DAY_OF_NOON
    })

    expect(result.game.pets[mrkt.address]).toMatchObject({
      checkupDay: DAY_OF_NOON,
      checkupRow: 'liquidity',
      checkupHealth: mrkt.health
    })

    expect(picks.has(mrkt.address)).toBe(true)
    expect(lastCheckupRowOf(result.game, mrkt.address, DAY_OF_NOON)).toBeNull()
    expect(lastCheckupRowOf(result.game, mrkt.address, utcDayOf(NOON + DAY))).toBe('liquidity')
  })

  it('opens a pet checked yesterday again only when its health fell since', () => {
    const { pets } = picksOn(1)
    const mrkt = pets.find((pet) => pet.symbol === 'MRKT')
    const onePet = new Map([[mrkt.address, mrkt]])
    const world = { game: newGameBook(), care: {}, pets: onePet, now: NOON }
    const { care, game } = answerCheckupIn(world, mrkt.address, { right: true, key: 'liquidity' })
    const tomorrow = utcDayOf(NOON + DAY)

    const picksWith = (health) => {
      const now = [{ ...mrkt, health }]

      return checkupPicksOf({ checkups: [mrkt.address], care, game, pets: now, day: tomorrow })
    }

    expect(picksWith(mrkt.health).has(mrkt.address)).toBe(false)
    expect(picksWith(mrkt.health - 1).has(mrkt.address)).toBe(true)
  })

  // The tester's POND came on days 9, 11 and 13 and SUSD on days 9 and 12, right every time.
  // Played like the tester over 14 sample days: every check-up answered, a careless miss on
  // some days, day 6 skipped. A pet answered right waits 7 days unless its health fell 10.
  it('rests a pet answered right for 7 days unless its health fell 10, over 14 days', () => {
    let care = {}
    let game = newGameBook()
    const answers = []

    for (let day = 1; day <= 14; day += 1) {
      if (day === 6) continue

      const { pets, picks } = picksOn(day, { care, game })
      const now = Date.parse(`${ dateOf(day) }T12:00:00Z`)
      const world = { game, care, pets: new Map(pets.map((pet) => [pet.address, pet])), now }

      const answered = [...picks].reduce((here, mint) => {
        const right = (day + mint.length) % 4 !== 0
        const health = here.pets.get(mint).health
        const result = answerCheckupIn(here, mint, { right, key: 'liquidity', kind: 'problem' })

        answers.push({ day, mint, right, health })

        return { ...here, game: result.game, care: result.care }
      }, world)

      care = answered.care
      game = answered.game
    }

    const tooSoon = answers.flatMap((answer) => {
      const isEarlierRight = (before) => {
        const ago = answer.day - before.day
        const fell = before.health - answer.health

        return before.mint === answer.mint && before.right && ago > 0 &&
          ago < CHECKUP_RIGHT_REST_DAYS && fell < CHECKUP_FALL_POINTS
      }

      return answers.some(isEarlierRight) ? [`${ answer.mint } on day ${ answer.day }`] : []
    })

    expect(answers.some((answer) => !answer.right)).toBe(true)
    expect(answers.length).toBeGreaterThanOrEqual(10)
    expect(tooSoon).toEqual([])
  })

  it('opens a pet answered right again in a week, or once its health fell 10', () => {
    const { pets } = picksOn(1)
    const mrkt = pets.find((pet) => pet.symbol === 'MRKT')
    const onePet = new Map([[mrkt.address, mrkt]])
    const world = { game: newGameBook(), care: {}, pets: onePet, now: NOON }
    const answer = { key: 'liquidity', kind: 'problem' }
    const right = answerCheckupIn(world, mrkt.address, { ...answer, right: true })
    const wrong = answerCheckupIn(world, mrkt.address, { ...answer, right: false })

    const isOpenAfter = ({ game, care }, days, health = mrkt.health) => {
      const day = utcDayOf(NOON + days * DAY)
      const now = [{ ...mrkt, health }]

      return checkupPicksOf({ checkups: [mrkt.address], care, game, pets: now, day })
        .has(mrkt.address)
    }

    expect([2, 3, 6].map((days) => isOpenAfter(right, days))).toEqual([false, false, false])
    expect(isOpenAfter(right, 7)).toBe(true)
    expect(isOpenAfter(right, 3, mrkt.health - 9)).toBe(false)
    expect(isOpenAfter(right, 3, mrkt.health - 10)).toBe(true)
    expect(isOpenAfter(wrong, 2)).toBe(true)
  })

  // The tester's SUSD asked about its price against $1 every time.
  it('asks about another row than last time while another kind has one', () => {
    const susd = sampleOn(1).find((pet) => pet.symbol === 'SUSD')
    const days = Array.from({ length: 8 }, (_, index) => utcDayOf(NOON + index * DAY))

    const repeats = days.filter((day) => {
      const first = checkupQuizOf({ pet: susd, day })
      const after = checkupQuizOf({ pet: susd, day, lastRow: first.fact.key })

      return after.fact.key === first.fact.key
    })

    expect(repeats).toEqual([])
  })

  // The tester's SUSD asked the same market cap "NOT my problem" question on days 2, 7 and 12.
  const playCheckups = ({ right }) => {
    let care = {}
    let game = newGameBook()
    const asked = []

    for (let day = 1; day <= 14; day += 1) {
      const pets = sampleOn(day)
      const date = dateOf(day)
      const now = Date.parse(`${ date }T12:00:00Z`)
      const world = { game, care, pets: new Map(pets.map((pet) => [pet.address, pet])), now }

      const questionOf = (pet) => {
        const history = checkupHistoryOf(game, pet.address, date)

        return needsCheckup(pet) ? checkupQuizOf({ pet, day: date, ...history }) : null
      }

      const answered = pets.reduce((here, pet) => {
        const question = questionOf(pet)
        if (!question) return here

        const { kind, key } = question.fact
        const result = answerCheckupIn(here, pet.address, { right: right(day), key, kind })

        asked.push({ day, symbol: pet.symbol, form: checkupFormOf(kind, key) })

        return { ...here, game: result.game, care: result.care }
      }, world)

      care = answered.care
      game = answered.game
    }

    return asked
  }

  const repeatsOf = (asked) => {
    return asked.filter((row, index) => {
      const isSame = (before) => before.symbol === row.symbol && before.form === row.form

      return asked.slice(0, index).some(isSame)
    })
  }

  it('never asks a pet the same form again within 14 days once it was answered right', () => {
    const asked = playCheckups({ right: () => true })
    const susd = asked.filter((row) => row.symbol === 'SUSD')

    expect(susd.length).toBeGreaterThan(1)
    expect(repeatsOf(asked)).toEqual([])
  })

  it('brings a form back when it was missed', () => {
    const asked = playCheckups({ right: () => false })

    expect(repeatsOf(asked).length).toBeGreaterThan(0)
  })

  it('keeps the forms of the last 14 days, each with its day and whether it was right', () => {
    const { pets } = picksOn(1)
    const mrkt = pets.find((pet) => pet.symbol === 'MRKT')
    const onePet = new Map([[mrkt.address, mrkt]])
    const world = { game: newGameBook(), care: {}, pets: onePet, now: NOON }
    const answer = { right: true, key: 'liquidity', kind: 'problem' }
    const { game } = answerCheckupIn(world, mrkt.address, answer)
    const later = (days) => utcDayOf(NOON + days * DAY)

    expect(game.pets[mrkt.address].checkupAsks)
      .toEqual({ 'problem|liquidity': { day: DAY_OF_NOON, right: true } })

    expect(checkupHistoryOf(game, mrkt.address, later(1)).rested).toEqual(['problem|liquidity'])
    expect(checkupHistoryOf(game, mrkt.address, later(13)).rested).toEqual(['problem|liquidity'])
    expect(checkupHistoryOf(game, mrkt.address, later(14)).rested).toEqual([])
    expect(checkupHistoryOf(game, mrkt.address, DAY_OF_NOON).rested).toEqual([])
  })
})
