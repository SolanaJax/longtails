import { PetArt } from '@/app/components/pet/PetArt'
import { PETS } from '@/app/lib/pet/fixtures'

// The app's mark: one fixed, happy plain pet flying its coin from its tail. Static, so it renders
// the same everywhere.
export const LOGO_STATE = {
  ...PETS.happyToken,
  kind: { species: 'plain', items: [] },
  conditions: [],
  palette: ['#8a5cf0', '#f2a93b']
}

export const LogoPet = ({ size = 40 }) => (
  <span aria-hidden='true' className='inline-block leading-none'>
    <PetArt state={LOGO_STATE} size={size} withStyles={false} />
  </span>
)
