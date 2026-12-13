import {
  BookIcon as PetBookIcon,
  FlameIcon as PetFlameIcon,
  JarIcon as PetJarIcon,
  PlanIcon as PetPlanIcon,
  TreatIcon as PetTreatIcon
} from '@/app/components/pet/Icons'
import { PIXEL_COLOURS } from '@/app/components/pet/pixel/scale'
import { PixelArt } from '@/app/components/world/PixelArt'

// Pixel icons for the action dock and the small marks in bubbles, to match the pixel food on
// "Feed". Lines draw in currentColor, so they follow the button; fills use the pets' colours.

const LEGEND = {
  k: 'currentColor',
  y: PIXEL_COLOURS.gold,
  Y: PIXEL_COLOURS.goldLight,
  G: PIXEL_COLOURS.goldDeep,
  r: PIXEL_COLOURS.red,
  R: PIXEL_COLOURS.redDeep,
  w: PIXEL_COLOURS.white,
  b: PIXEL_COLOURS.blueLight,
  u: PIXEL_COLOURS.purple
}

const CUP = [
  '..kkkkkkkkk..',
  'kkkYYYYYYYkkk',
  'kYkYwyyyyGkYk',
  'kykYyyyyyGkyk',
  '.kkYyyyyyGkk.',
  '..kkYyyyGkk..',
  '....kkGkk....',
  '.....kyk.....',
  '....kYYYk....',
  '...kkkkkkk...',
  '...krYYYRk...',
  '...kkkkkkk...'
]

const SUN = [
  '.....k.....',
  '.k...k...k.',
  '..k.....k..',
  '....kkk....',
  '...kYyyk...',
  'kk.kyyyk.kk',
  '...kyyGk...',
  '....kkk....',
  '..k.....k..',
  '.k...k...k.',
  '.....k.....'
]

const SCISSORS = [
  '.k.......k.',
  '.kk.....kk.',
  '..kk...kk..',
  '...kk.kk...',
  '....kkk....',
  '.....k.....',
  '....k.k....',
  '.kkk...kkk.',
  'k...k.k...k',
  'k...k.k...k',
  '.kkk...kkk.'
]

const HEART = [
  '.kkk...kkk.',
  'kwrrk.krrrk',
  'kwrrrkrrrrk',
  'krrrrwrrrrk',
  'krrrwwwrrrk',
  '.krrrwrrrk.',
  '..krrrrRk..',
  '...krrRk...',
  '....kRk....',
  '.....k.....'
]

const DOTS = [
  'kk..kk..kk',
  'kk..kk..kk'
]

const GIFT = [
  '..kk.kk..',
  '.kyykyyk.',
  'kkkkkkkkk',
  'kwwwywwwk',
  'kkkkkkkkk',
  '.krryrrk.',
  '.krryrrk.',
  '.kRRyRRk.',
  '.kkkkkkk.'
]

// Grid pixel size for the dock: the same as the pixel food on "Feed".
const DOCK_PX = 3

const Icon = ({ rows, px = DOCK_PX }) => <PixelArt rows={rows} legend={LEGEND} px={px} />

export const CupIcon = ({ px = DOCK_PX }) => <Icon rows={CUP} px={px} />

export const SunIcon = ({ px = DOCK_PX }) => <Icon rows={SUN} px={px} />

export const ScissorsIcon = () => <Icon rows={SCISSORS} />

export const CheckupIcon = () => <Icon rows={HEART} />

export const MoreIcon = () => <Icon rows={DOTS} />

/**
 * The wrapped present, as big as fits `size` pixels in whole grid pixels.
 * @param {{ size?: number }} props
 */
export const GiftIcon = ({ size = 27 }) => (
  <span style={{ color: 'var(--ink)' }} className='inline-flex'>
    <Icon rows={GIFT} px={Math.max(1, Math.floor(size / GIFT.length))} />
  </span>
)

// Small marks for speech bubbles in a scene, drawn on the scene's own grid pixel.
const MINI_GIFT = [
  '.y.y.',
  'yyyyy',
  'rryrr',
  'rryrr',
  'RRyRR'
]

const MINI_SNACK = [
  '.yyy.',
  'yYyyG',
  'yyGyy',
  'Gyyyy',
  '.yGy.'
]

export const MiniGift = ({ px }) => <Icon rows={MINI_GIFT} px={px} />

export const MiniSnack = ({ px }) => <Icon rows={MINI_SNACK} px={px} />

// Free play. A paw print, for walks.
const PAW = [
  '.kk...kk.',
  'kbbk.kbbk',
  'kbbk.kbbk',
  '.kk...kk.',
  '...kkk...',
  '..kbbbk..',
  '.kbbbbbk.',
  '.kbbbbbk.',
  '..kkkkk..'
]

// A question mark in a bubble, for the guess.
const GUESS = [
  '.kkkkkkk.',
  'kuuwwwuuk',
  'kuwuuuwuk',
  'kuuuuwuuk',
  'kuuuwuuuk',
  'kuuuuuuuk',
  'kuuuwuuuk',
  '.kkkkkkk.',
  '..k......'
]

const SPEAKER = [
  '...k.......',
  '..kk...k...',
  'kkkk.k..k..',
  'kkkk..k.k..',
  'kkkk..k.k..',
  'kkkk.k..k..',
  '..kk...k...',
  '...k.......'
]

const SPEAKER_OFF = [
  '...k.......',
  '..kk.......',
  'kkkk.k...k.',
  'kkkk..k.k..',
  'kkkk...k...',
  'kkkk..k.k..',
  '..kk.k...k.',
  '...k.......'
]

const TICK = [
  '.....k',
  '....kk',
  'k..kk.',
  'kkkk..',
  '.kk...'
]

// The treat and the jar are drawn in pet/Icons.js: 9 and 12 pixels tall.
export const TreatIcon = ({ px = DOCK_PX }) => <PetTreatIcon size={9 * px} title={null} />

export const WalkIcon = ({ px = DOCK_PX }) => <Icon rows={PAW} px={px} />

export const GuessIcon = ({ px = DOCK_PX }) => <Icon rows={GUESS} px={px} />

// The book is drawn in pet/Icons.js too, 8 pixels tall.
export const LearnIcon = ({ px = DOCK_PX }) => <PetBookIcon size={8 * px} title={null} />

// The flame is 8 pixels tall, the plan's calendar 12.
export const FlameIcon = ({ state = 'lit', px = 2 }) => (
  <PetFlameIcon state={state} size={8 * px} title={null} />
)

export const PlanIcon = ({ px = 2 }) => <PetPlanIcon size={12 * px} title={null} />

export const JarIcon = ({ state = 'open', px = 2 }) => (
  <PetJarIcon state={state} size={12 * px} title={null} />
)

export const SpeakerIcon = ({ muted = false, px = 2 }) => (
  <Icon rows={muted ? SPEAKER_OFF : SPEAKER} px={px} />
)

export const TickIcon = ({ px = 2 }) => <Icon rows={TICK} px={px} />

// A woven basket with snacks in it, for the basket of pets fed together.
const BASKET = [
  '...kkkkk...',
  '..k.....k..',
  '.k.rr.yy.k.',
  'kkkkkkkkkkk',
  'kYyYyYyYyYk',
  '.kyGyGyGyk.',
  '.kGyGyGyGk.',
  '..kyGyGyk..',
  '..kkkkkkk..'
]

export const BasketIcon = ({ px = DOCK_PX }) => <Icon rows={BASKET} px={px} />

const ADDRESS = [
  '..kkkkkkk..',
  '..kwwwwkkk.',
  '..kwkkwwwk.',
  '..kwwwwwwk.',
  '..kwkkkkwk.',
  '..kwwwwwwk.',
  '..kwkkkwwk.',
  '..kwwwwwwk.',
  '..kkkkkkkk.'
]

const WALLET = [
  '...kkkkkk..',
  '..kYYYYYk..',
  '.kkkkkkkkk.',
  '.kYyyyyyyk.',
  '.kyyyykkkkk',
  '.kyyyykbwwk',
  '.kyyyykkkkk',
  '.kGGGGGGGk.',
  '.kkkkkkkkk.'
]

export const AddressIcon = () => <Icon rows={ADDRESS} px={2} />

export const WalletIcon = () => <Icon rows={WALLET} px={2} />
