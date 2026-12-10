import { PetArt } from '@/app/components/pet/PetArt'
import { samplePet } from '@/app/lab/samples'

// The current production pet, for comparison, in the same study moods.

const STATES = {
  happy: { mood: 'happy' },
  sad: { mood: 'sad' },
  asleep: { mood: 'calm', conditions: ['asleep'] },
  hungry: { mood: 'calm', appetite: { level: 'hungry' } },
  sick: { mood: 'sad', health: 45, appetite: { level: 'sick' } }
}

/**
 * @param {{ look: Object, size: number }} props
 */
export const NowPet = ({ look, size }) => {
  const state = {
    ...samplePet({ seed: 11, ...STATES[look.mood] }),
    name: look.name,
    symbol: look.symbol,
    imageUrl: look.imageUrl,
    palette: [look.colour],
    kind: { species: look.species, items: [] }
  }

  return <PetArt state={state} size={size} />
}
