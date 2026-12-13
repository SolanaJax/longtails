import { expect, it } from 'vitest'
import { roundPetOf } from '@/app/components/plan/roundPet'
import { actorOf } from '@/app/components/pet/sprite/scene'
import { COINS, stateOf } from '@/app/components/pet/sprite/colour'

const live = {
  ...stateOf('dog', COINS[0]),
  conditions: ['asleep'],
  appetite: { level: 'sick' },
  vitals: [{ key: 'change24h', value: 3.7 }]
}

it.each([
  [null, null], [-0.22, 'sad'], [-0.081, 'worried'], [-0.073, 'down'], [0, 'flat'],
  [0.019, 'up'], [0.0799, 'happy'], [0.29, 'ecstatic']
])('uses the chart move %s for the round without changing the wallet', (move, expression) => {
  const state = roundPetOf(live, move)
  for (const size of [64, 96, 160]) {
    expect(actorOf({ state, size }).expression).toBe(expression)
  }

  expect(live.vitals[0].value).toBe(3.7)
  expect(live.conditions).toEqual(['asleep'])
})

it('leaves a concealed round anonymous', () => {
  expect(roundPetOf(null, 0.22)).toBeNull()
})
