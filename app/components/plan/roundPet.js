import { moodForChange } from '@/app/lib/pet/engine/mood'

// The race shows a historical day, not the wallet's current health, hunger or peg.
// Use the same one-decimal change as the chart header. Day one has no earlier close.
export const roundPetOf = (state, move) => {
  if (!state) return state

  const value = Number.isFinite(move) ? Number((move * 100).toFixed(1)) : null

  return {
    ...state,
    mood: value == null ? 'calm' : moodForChange(value),
    vitals: value == null ? [] : [{ key: 'change24h', value }],
    isStablecoin: false,
    conditions: [],
    appetite: null,
    health: 100
  }
}
