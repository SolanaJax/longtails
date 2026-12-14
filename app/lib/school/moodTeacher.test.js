import { expect, it } from 'vitest'
import { DEMO_CARDS } from '@/app/lib/demo'
import { LESSONS } from '@/app/lib/school/lessons'

const mood = LESSONS.find((lesson) => lesson.key === 'mood')
const example = (symbol, value, conditions = []) => ({
  ...DEMO_CARDS.moonToken.state,
  symbol,
  conditions,
  appetite: null,
  vitals: [{ key: 'change24h', value }]
})

it('prefers a readable name and an unobstructed face for the Mood introduction', () => {
  const pets = [example('NAP', 33, ['asleep']), example('ḼAVA', 25), example('SOL', 6)]

  expect(mood.teacher(pets).symbol).toBe('SOL')
  expect(mood.teacher(pets.slice(0, 2)).symbol).toBe('ḼAVA')
  expect(mood.teacher(pets.slice(0, 1)).symbol).toBe('NAP')
})
