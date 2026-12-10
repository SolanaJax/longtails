// The fixed lists a share code picks from. A code stores a place in one of these lists, never a
// word, so these lists are part of every link already shared: never reorder or remove an item.
// Add new items at the end only. share/lists.test.js checks each item is still one the game knows.

// Sample pets, by their fixture key (lib/pet/fixtures.js SCENARIOS).
export const SAMPLE_KEYS = [
  'healthyLarge',
  'pumpingMeme',
  'slowRug',
  'whaleDump',
  'thinToken',
  'stuckBag',
  'happyToken',
  'moonToken',
  'sadToken',
  'devastatedToken',
  'sleepyToken',
  'newsToken',
  'nervousToken',
  'stablecoin',
  'depeggedStablecoin',
  'deadToken',
  'noPoolToken',
  'almostNoData'
]

// null is the plain pet, no animal (lib/pet/kind.js SPECIES).
export const SPECIES_KEYS = [
  null,
  'dog',
  'cat',
  'frog',
  'bear',
  'panda',
  'monkey',
  'penguin',
  'bird',
  'fish',
  'pig',
  'bunny',
  'fox',
  'dragon',
  'bull',
  'robot',
  'alien'
]

export const STAGE_KEYS = ['egg', 'baby', 'kid', 'adult', 'elder', 'ghost']

export const MOOD_KEYS = ['ecstatic', 'happy', 'calm', 'worried', 'sad', 'devastated']

// What the pet wears: null for what its kind wears, 'none' for bare, then the looks of
// components/pet/wear.js.
export const WEAR_KEYS = [
  null,
  'none',
  'bow',
  'flower',
  'partyHat',
  'shades',
  'beanie',
  'headphones',
  'hat',
  'halo',
  'crown',
  'gradCap',
  'detective',
  'chefHat',
  'captain',
  'nightcap',
  'hardHat',
  'wizardHat',
  'calendarHat',
  'scarf'
]

// The letter on a plain pet's coin when it has no logo picture. '' shows nothing.
export const LETTERS = ['', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789']

// A body colour: a hue in whole degrees, 0 to 359, or one of these.
export const HUE = {
  dark: 360,
  light: 361,
  seed: 362
}

export const HUE_MOST = HUE.seed

export const FLAME_DAYS = [3, 7, 14, 30, 60, 100]

// Both ladders' months, in their numbers: 1 to 6, then 7 to 12 (lib/plan/ladder.js).
export const MONTH_KEYS = [
  'climb',
  'crash',
  'roundTrip',
  'spike',
  'flat',
  'nearZero',
  'doubleDip',
  'lateDrop',
  'fakeOut',
  'stairs',
  'vee',
  'oneJump'
]

export const PLAN_OUTCOMES = ['won', 'lost', 'tie']

// Why the pet that needs the player most comes first: null when none does, else a reason of
// lib/attention.js ATTENTION_ROWS, or 'checkup' while its check-up question waits (the habitat
// names no trouble then).
export const NEED_KEYS = [
  null,
  'weak',
  'packing',
  'thin',
  'stuck',
  'hungry',
  'devastated',
  'sad',
  'unwell',
  'nervous',
  'worried',
  'full',
  'ecstatic',
  'news',
  'checkup'
]

// Badges, by their key in share/badges.js.
export const BADGE_KEYS = [
  'firstLesson',
  'firstCheckup',
  'firstGuess',
  'fourTreatWalk',
  'firstRound',
  'weekFlame',
  'firstWeekTest',
  'firstMonth',
  'firstThing',
  'goodPal',
  'fullMarks',
  'sage',
  'monthFlame',
  'calendarHat',
  'sundial',
  'soulmate',
  'schoolDone',
  'steadyMeals',
  'nobodyKnows',
  'tenRounds',
  'laidToRest',
  'firstDaily',
  'sevenDailies',
  'thirtyDailies'
]
