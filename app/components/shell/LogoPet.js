import { BRAND, DYES } from '@/app/components/shell/brand'
import { PixelArt } from '@/app/components/world/PixelArt'

const MARK = BRAND.map((row) => row.slice(0, 24))
const LETTERS = BRAND.map((row) => row.slice(24))

export const LogoPet = ({ px = 1 }) => <PixelArt rows={MARK} legend={DYES} px={px} />

export const Logo = ({ px = 2, letters = false }) => (
  <PixelArt rows={letters ? LETTERS : BRAND} legend={DYES} px={px} label='Longtails' />
)
