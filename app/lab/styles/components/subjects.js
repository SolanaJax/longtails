import { BRANDS } from '@/app/lab/brands'
import { logoFor } from '@/app/lab/samples'
import { paletteOf, sickPaletteOf } from '@/app/lab/styles/components/tone'

// The five pets every style draws, and the moods each one is shown in.

const brandOf = (symbol) => BRANDS.find((brand) => brand.symbol === symbol)

// A real token: its own logo, and its logo's main colour.
const real = (id, species, symbol) => {
  const { name, palette, imageUrl } = brandOf(symbol)

  return { id, species, name, symbol, colour: palette[0], imageUrl }
}

// Made-up tokens get the lab's stand-in logo: a disc with their first letter.
const made = (subject) => ({
  ...subject,
  imageUrl: logoFor(subject.symbol, [subject.colour, '#ffffff'])
})

export const SUBJECTS = [
  real('dog', 'dog', 'BONK'),
  made({ id: 'cat', species: 'cat', name: 'Purple Cat', symbol: 'PCAT', colour: '#9945ff' }),
  made({ id: 'frog', species: 'frog', name: 'Frog Coin', symbol: 'FROG', colour: '#5ec22e' }),
  made({ id: 'bear', species: 'bear', name: 'Bear Coin', symbol: 'BEAR', colour: '#8b5a2b' }),
  real('plain', null, 'SOL')
]

export const STUDY_MOODS = ['happy', 'sad', 'asleep', 'hungry', 'sick']

/**
 * Everything a style needs to draw one pet in one mood.
 * @param {typeof SUBJECTS[number]} subject
 * @param {string} mood One of STUDY_MOODS
 */
export const lookOf = (subject, mood) => ({
  ...subject,
  mood,
  palette: mood === 'sick' ? sickPaletteOf(subject.colour) : paletteOf(subject.colour)
})
