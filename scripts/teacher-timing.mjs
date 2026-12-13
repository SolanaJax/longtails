// Offline comparison. Run with node --import ./scripts/data-alias.mjs scripts/teacher-timing.mjs
import assert from 'node:assert/strict'
import { demoCardsOn } from '@/app/lib/demo'
import { lessonOf, teachesWith } from '@/app/lib/school/lessons'
import { REAL_WALLET_PETS } from '@/app/lib/school/realWallet.fixture'

// Exercise all possible teacher pairs for the four news lessons, including rejected pairs.
// A real render checks only the candidates whose current news matches a lesson.
const KEYS = ['pools', 'dips', 'comebacks', 'chasing']
const days = Array.from({ length: 12 }, (_, index) => {
  return Object.values(demoCardsOn(index + 1)).map((card) => card.state)
})

const CASES = [...days, REAL_WALLET_PETS].flatMap((pets, index) => {
  const day = `2026-12-${ String(index + 1).padStart(2, '0') }`

  return KEYS.flatMap((key) => pets.map(({ address }) => ({ key, pets, day, about: address })))
})

const full = ({ key, pets, day, about }) => {
  return lessonOf(key, pets, day, 0, {}, { about }).teacher?.mint === about
}

const quick = ({ key, pets, about }) => teachesWith(key, pets, about)

const timed = (check) => {
  const start = performance.now()
  const answers = CASES.map(check)

  return { answers, ms: performance.now() - start }
}

const median = (values) => values.sort((a, b) => a - b)[1]
const TIMES = { full: [], quick: [] }

for (const check of [full, quick]) CASES.slice(0, 40).forEach(check)

for (let run = 0; run < 3; run += 1) {
  const a = timed(run === 1 ? quick : full)
  const b = timed(run === 1 ? full : quick)

  assert.deepEqual(a.answers, b.answers)
  TIMES.full.push(run === 1 ? b.ms : a.ms)
  TIMES.quick.push(run === 1 ? a.ms : b.ms)
}

console.log({
  pairs: CASES.length,
  medianFullMs: median(TIMES.full),
  medianTeacherOnlyMs: median(TIMES.quick)
})
