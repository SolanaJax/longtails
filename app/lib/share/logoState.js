import { PETS } from '@/app/lib/pet/fixtures'

// When a shared challenge has no pet of its own, it still needs a playable one.
export const LOGO_STATE = {
  ...PETS.happyToken,
  kind: { species: 'plain', items: [] },
  conditions: [],
  palette: ['#8a5cf0', '#f2a93b']
}
