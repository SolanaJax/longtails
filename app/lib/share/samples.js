import { HUE } from '@/app/lib/share/lists'

// One card of every kind, with made-up numbers, for the share lab and the tests. The pets are
// sample pets, a well-known coin (BONK) and a coin the game has no name for.

const OAK = { sample: 'healthyLarge', stage: 'elder', mood: 'happy', wear: null, level: 4 }

const SUNNY = { sample: 'happyToken', stage: 'baby', mood: 'ecstatic', wear: 'bow', level: 2 }

const GLUM = { sample: 'sadToken', stage: 'adult', mood: 'sad', wear: null, level: 3 }

const GONE = { sample: 'deadToken', stage: 'ghost', mood: 'calm', wear: null, level: 1 }

const BONK = {
  mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
  species: 'dog',
  hue: 36,
  letter: 'B',
  stage: 'kid',
  mood: 'happy',
  wear: 'partyHat',
  level: 5
}

const STRANGER = {
  mint: 'kgERWXbLfq6MHcWLd86a5dpmSvM86QhQrQjL2gGPbnD',
  species: null,
  hue: 200,
  letter: 'Q',
  stage: 'adult',
  mood: 'calm',
  wear: null,
  level: 1
}

const STRANGER_GHOST = { ...STRANGER, hue: HUE.seed, stage: 'ghost', level: 1 }

// Two rounds of a month's 10 dollars, as PlanRun's `spend` gives them.
const SENDER_BUYS = [
  { day: 3, usd: 2 },
  { day: 9, usd: 3 },
  { day: 17, usd: 2 },
  { day: 29, usd: 3 }
]

const FRIEND_BUYS = [
  { day: 1, usd: 1 },
  { day: 6, usd: 4 },
  { day: 12, usd: 3 },
  { day: 24, usd: 2 }
]

// The other pets of a habitat card, small: no name, a coin by its seed.
const MOON = {
  seed: 1234567,
  species: 'cat',
  hue: 300,
  letter: 'M',
  stage: 'adult',
  mood: 'happy',
  wear: null,
  level: 2
}

const ZED = {
  seed: 99,
  species: null,
  hue: 140,
  letter: 'Z',
  stage: 'baby',
  mood: 'worried',
  wear: 'scarf',
  level: 1
}

const POND = { sample: 'stuckBag', stage: 'kid', mood: 'calm', wear: 'beanie', level: 3 }

const HABITAT_OTHERS = [OAK, POND, MOON, SUNNY, ZED]

// Made-up player ids, as playerIdOf makes them.
export const LAB_IDS = { sender: 'LabSend1', friend: 'LabFrnd2' }

// A made-up address, so no real wallet is ever on a sample card.
const LAB_WALLET = 'EXaU9vGzHHyYih5vWjwr1rh8b3YPhrqEHqhqXVtNkTf8'

export const SAMPLE_CARDS = [
  { label: 'Level-up', card: { kind: 'level', pet: OAK } },
  { label: 'Level-up, a well-known coin', card: { kind: 'level', pet: BONK } },
  { label: 'Unit done', card: { kind: 'unit', unit: 3, pet: SUNNY } },
  { label: 'New rank', card: { kind: 'rank', rank: 7, pet: OAK } },
  { label: 'Day flame', card: { kind: 'flame', days: 7, pet: SUNNY } },
  { label: 'Week test', card: { kind: 'weekTest', week: 2, right: 7, of: 8, pet: OAK } },
  {
    label: 'Your week',
    card: {
      kind: 'week',
      playDays: 6,
      right: 4,
      total: 9,
      flat: 3,
      planRounds: 5,
      passed: 4,
      months: 2,
      pet: BONK,
      fed: 5
    }
  },
  {
    label: 'Your week, meals and lessons',
    card: {
      kind: 'week',
      playDays: 3,
      right: 0,
      total: 0,
      flat: 0,
      planRounds: 0,
      passed: 2,
      months: 0,
      pet: SUNNY,
      fed: 4
    }
  },
  { label: 'Ladder month', card: { kind: 'month', month: 'crash', pet: OAK } },
  { label: 'Ladder month 12', card: { kind: 'month', month: 'oneJump', pet: SUNNY } },
  { label: 'Ladder cleared', card: { kind: 'ladder', ladder: 1, pet: BONK } },
  { label: 'Ladder 2 cleared', card: { kind: 'ladder', ladder: 2, pet: OAK } },
  { label: 'Beat the plan, won', card: { kind: 'plan', outcome: 'won', by: 39, pet: SUNNY } },
  { label: 'Beat the plan, lost', card: { kind: 'plan', outcome: 'lost', by: 121, pet: GLUM } },
  { label: 'Beat the plan, tie', card: { kind: 'plan', outcome: 'tie', by: 0, pet: STRANGER } },
  { label: 'Ghost', card: { kind: 'ghost', down: null, pet: GONE } },
  { label: 'Ghost, no name', card: { kind: 'ghost', down: null, pet: STRANGER_GHOST } },
  {
    label: 'Habitat',
    card: {
      kind: 'habitat',
      pets: 20,
      unwell: 3,
      ghosts: 188,
      need: 'thin',
      health: null,
      pet: GLUM,
      wallet: null,
      checkups: 3,
      untraded: 16,
      cantSell: 32,
      others: HABITAT_OTHERS,
      popular: false
    }
  },
  {
    label: 'Habitat, a check-up waits',
    card: {
      kind: 'habitat',
      pets: 8,
      unwell: 3,
      ghosts: 0,
      need: 'checkup',
      health: null,
      pet: OAK,
      wallet: null,
      checkups: 3,
      untraded: 0,
      cantSell: 0,
      others: HABITAT_OTHERS.slice(1, 3),
      popular: false
    }
  },
  {
    label: 'Habitat, wallet shown',
    card: {
      kind: 'habitat',
      pets: 1,
      unwell: 1,
      ghosts: 0,
      need: 'weak',
      health: 34,
      pet: STRANGER,
      wallet: LAB_WALLET,
      checkups: 0,
      untraded: 0,
      cantSell: 0,
      others: [],
      popular: false
    }
  },
  {
    label: 'Habitat, popular coins',
    card: {
      kind: 'habitat',
      pets: 15,
      unwell: 2,
      ghosts: 0,
      need: 'news',
      health: null,
      pet: BONK,
      wallet: null,
      checkups: 0,
      untraded: 0,
      cantSell: 0,
      others: [MOON, ZED],
      popular: true
    }
  },
  { label: 'Achievement: full marks', card: { kind: 'badge', badge: 'fullMarks' } },
  { label: 'Achievement: nobody knows', card: { kind: 'badge', badge: 'nobodyKnows' } },
  { label: 'Achievement: rest in peace', card: { kind: 'badge', badge: 'laidToRest' } },
  {
    label: 'Duel, sender paid less',
    card: {
      kind: 'duel',
      month: 'crash',
      price: 0.0234,
      paid: 0.01322,
      fed: 7,
      buys: SENDER_BUYS,
      pet: SUNNY
    }
  },
  {
    label: 'Duel, sender paid more',
    card: {
      kind: 'duel',
      month: 'oneJump',
      price: 152.3,
      paid: 171.31,
      fed: 7,
      buys: SENDER_BUYS,
      pet: BONK
    }
  },
  {
    label: 'Duel, a link from before buys',
    card: {
      kind: 'duel',
      month: 'oneJump',
      price: 152.3,
      paid: 177.359,
      fed: 10,
      buys: null,
      pet: null
    }
  },
  {
    label: 'Answer, the friend paid more',
    card: {
      kind: 'answer',
      month: 'crash',
      price: 0.0234,
      paid: 0.01322,
      fed: 7,
      buys: SENDER_BUYS,
      backPaid: 0.01596,
      backFed: 10,
      backBuys: FRIEND_BUYS,
      pet: SUNNY
    }
  },
  {
    label: 'Answer, the friend paid less',
    card: {
      kind: 'answer',
      month: 'oneJump',
      price: 152.3,
      paid: 171.31,
      fed: 7,
      buys: SENDER_BUYS,
      backPaid: 152.59,
      backFed: 10,
      backBuys: FRIEND_BUYS,
      pet: BONK
    }
  },
  {
    label: 'Daily month',
    card: {
      kind: 'daily',
      number: 1,
      paid: 0.8417,
      planPaid: 0.8606,
      buys: SENDER_BUYS,
      pet: OAK
    }
  },
  {
    label: 'Daily month, the answer',
    card: {
      kind: 'dailyAnswer',
      number: 1,
      paid: 0.8417,
      planPaid: 0.8606,
      buys: SENDER_BUYS,
      backPaid: 0.9202,
      backBuys: FRIEND_BUYS,
      pet: OAK
    }
  },
  { label: 'Visit', card: { kind: 'visit', pet: OAK, from: LAB_IDS.sender } },
  { label: 'Visit, no name', card: { kind: 'visit', pet: STRANGER, from: LAB_IDS.sender } },
  {
    label: 'Thanks',
    card: { kind: 'thanks', pet: OAK, to: LAB_IDS.sender, from: LAB_IDS.friend }
  }
]
