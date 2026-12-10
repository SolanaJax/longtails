import { CHART_RANGES } from '@/app/lib/chart'
import { DETAIL, cardOf } from '@/app/lib/habitat/cards'
import { habitatOf } from '@/app/lib/habitat/summary'
import { DAY, HOUR } from '@/app/lib/format'
import { FIXTURE_NOW, SCENARIOS, withSampleKind } from '@/app/lib/pet/fixtures'
import { priceOn, sampleInputOn } from '@/app/lib/sample/days'

// The sample habitat: built from the engine's fixtures, with no network calls at all. For
// people with no wallet, for screenshots, and for working offline. It has days of its own
// (sample/days.js): day 1 is where it starts, and "Next day" moves its coins on.

export const DEMO_WALLET = 'demo'

export const DEMO_PLAN = 'sample'

const MAX_PETS = 20

// USDC in the sample wallet's food bowl, so feeding can be tried.
export const DEMO_BOWL_USD = 48.5

// The fixtures share one palette. Sample pets get their own, so the habitat looks like a
// real wallet full of different coins.
const DEMO_PALETTES = {
  healthyLarge: ['#c7f284', '#00bef0', '#13222c'],
  pumpingMeme: ['#ff8a3d', '#ffe08a', '#3c2412'],
  slowRug: ['#d8a87c', '#f4dfc6', '#7d4a2b'],
  whaleDump: ['#f8a41b', '#fbe3b0', '#3c2412'],
  thinToken: ['#c9a27e', '#f3e1cc', '#5b3a22'],
  stuckBag: ['#1fb6a6', '#0e3b43', '#f2c14e'],
  happyToken: ['#ffcf3f', '#ff7a59', '#2d2d2d'],
  moonToken: ['#ffd84d', '#fff4c2', '#3a2a00'],
  sadToken: ['#6c8cff', '#d9e1ff', '#1b2350'],
  devastatedToken: ['#ff4f8b', '#ffd1e0', '#2d0a18'],
  sleepyToken: ['#b49cff', '#efe8ff', '#2b2140'],
  newsToken: ['#9945ff', '#14f195', '#101010'],
  nervousToken: ['#d98a3d', '#fff1dc', '#4a2c14'],
  stablecoin: ['#2775ca', '#ffffff'],
  depeggedStablecoin: ['#5fb37b', '#e3f5e8', '#183824'],
  deadToken: ['#9aa0b5', '#e8eaf2'],
  noPoolToken: ['#b0a6c4', '#efeaf7']
}

// Made-up logos as the small pixel pictures real tokens get from their logo (see
// app/lib/logoPixels.js), so the plain sample pets wear a logo on their coin. The shaky dollar
// has none, to show the cream coin a token gets before its logo arrives.
const DEMO_LOGOS = {
  moonToken: {
    size: 10,
    colours: ['#1d2357', '#ffd84d', '#fff4c2'],
    rows: [
      '...0000...',
      '.00111000.',
      '.01110000.',
      '0111000020',
      '0110000000',
      '0110000000',
      '0111000000',
      '.01110000.',
      '.00111000.',
      '...0000...'
    ]
  },
  stablecoin: {
    size: 10,
    colours: ['#2775ca', '#ffffff'],
    rows: [
      '...0000...',
      '.00010000.',
      '.00111100.',
      '0001100000',
      '0001111000',
      '0000101000',
      '0001111000',
      '.00010000.',
      '.00000000.',
      '...0000...'
    ]
  },
  newsToken: {
    size: 10,
    colours: ['#9945ff', '#ffffff', '#14f195'],
    rows: [
      '...0000...',
      '.00000000.',
      '.01111110.',
      '0012222100',
      '0011111100',
      '0012211100',
      '0011111100',
      '.01111110.',
      '.00000000.',
      '...0000...'
    ]
  }
}

const withHolding = ([, scenario]) => Boolean(scenario.input.holding)

const demoInputOf = (key, scenario, day) => {
  const input = sampleInputOn(key, scenario, day)

  return {
    ...input,
    snapshot: {
      ...input.snapshot,
      palette: DEMO_PALETTES[key] ?? input.snapshot.palette,
      logoPixels: DEMO_LOGOS[key] ?? input.snapshot.logoPixels
    }
  }
}

// A sample card knows its fixture key and day, so its long charts follow the sample's days.
const demoCardOf = (day) => ([key, scenario]) => {
  const card = cardOf({ ...demoInputOf(key, scenario, day), detail: DETAIL.full })

  const state = { ...withSampleKind(key, card.state), sampleDay: day }

  return { ...card, sample: { key, day }, state }
}

/**
 * Every sample card on a sample day, keyed by fixture key. Day 1 is the start.
 * @param {number} day
 */
export const demoCardsOn = (day = 1) => {
  return Object.fromEntries(Object.entries(SCENARIOS).map((entry) => {
    return [entry[0], demoCardOf(day)(entry)]
  }))
}

export const DEMO_CARDS = demoCardsOn(1)

/**
 * A sample pet's prices at the end of the sample's days 1 to `day`, oldest first: index 0 is
 * day 1. Empty for a mint that is not a sample pet.
 * @param {string} mint
 * @param {number} day
 */
export const demoDayPricesOf = (mint, day) => {
  const card = Object.values(DEMO_CARDS).find((row) => row.state.address === mint)
  if (!card) return []

  const { key } = card.sample
  const base = sampleInputOn(key, SCENARIOS[key], 1).snapshot

  return Array.from({ length: day }, (_, index) => priceOn(key, base, index + 1))
}

// For empty states: a sleeping egg says "nobody here yet" better than grey text.
export const SLEEPY_EGG = {
  ...DEMO_CARDS.sleepyToken.state,
  stage: 'egg',
  conditions: ['asleep']
}

/**
 * The sample habitat on a sample day.
 * @param {number} [day] 1 is the start
 */
export const demoHabitat = (day = 1) => {
  const cards = day === 1 ? DEMO_CARDS : demoCardsOn(day)
  const heldCards = Object.entries(SCENARIOS).filter(withHolding).map(([key]) => cards[key])

  return habitatOf({
    wallet: DEMO_WALLET,
    plan: DEMO_PLAN,
    phase: 'full',
    cards: heldCards,
    maxPets: MAX_PETS,
    unchecked: 0,
    bowlUsd: DEMO_BOWL_USD,
    now: FIXTURE_NOW + (day - 1) * DAY
  })
}

const DEFAULT_HOURS = 24

const hoursOf = (range) => CHART_RANGES.find((row) => row.key === range)?.hours ?? DEFAULT_HOURS

const isChange24h = (vital) => vital.key === 'change24h'

const POINTS = 48
const DAY_HOURS = 24
const LOW_SPOTS = [0, 0.3, 0.5, 0.7, 1]
const DIP = 0.06

/**
 * A sample card's day closes over `days` days, oldest first: one more than the days it covers,
 * so the last two are yesterday's close and today's.
 */
export const dayClosesOf = (card, days) => {
  const { key, day } = card.sample
  const base = sampleInputOn(key, SCENARIOS[key], 1).snapshot

  return Array.from({ length: days + 1 }, (_, index) => priceOn(key, base, day - days + index))
}

// The price `progress` of the way along the day closes, in a straight line between two.
const alongCloses = (closes, progress) => {
  const at = progress * (closes.length - 1)
  const before = Math.floor(at)
  const after = Math.min(before + 1, closes.length - 1)

  return closes[before] + (closes[after] - closes[before]) * (at - before)
}

const startPriceOf = (card, hours) => {
  const change24h = card.state.vitals.find(isChange24h)
  const change = (change24h?.value ?? 0) / 100

  return card.facts.priceUsd / (1 + change * Math.min(1, hours / DAY_HOURS))
}

// A line up to the 1 hour range ends at the price and matches its 24h change. A longer one
// follows the sample's own day closes.
const baseLineOf = (card, hours) => {
  const { priceUsd } = card.facts

  if (hours <= DAY_HOURS || !card.sample) {
    const startPrice = startPriceOf(card, hours)

    return (progress) => startPrice + (priceUsd - startPrice) * progress
  }

  const closes = dayClosesOf(card, Math.round(hours / 24))

  return (progress) => alongCloses(closes, progress)
}

// The 1 day line goes from the start price down to a low 6% under the lower end, then up to the
// price, with the low at 0.3, 0.5 or 0.7 of the day from pet to pet and day to day. At 0 or 1 it
// is a plain climb or fall, so the walk's cheapest spot is the start or the end on 2 days in 5
// and the middle on the rest (run/question.test.js: no place right more than half the time).
const dipLineOf = (card, seed) => {
  const { priceUsd } = card.facts
  const startPrice = startPriceOf(card, DAY_HOURS)
  const lowAt = LOW_SPOTS[(seed + (card.sample?.day ?? 1)) % LOW_SPOTS.length]
  if (lowAt === 0 || lowAt === 1) return baseLineOf(card, DAY_HOURS)

  const low = Math.min(startPrice, priceUsd) * (1 - DIP)
  const isFalling = (progress) => progress <= lowAt

  return (progress) => (isFalling(progress)
    ? startPrice + (low - startPrice) * (progress / lowAt)
    : low + (priceUsd - low) * ((progress - lowAt) / (1 - lowAt)))
}

const wideWobbleAt = (index, seed) => {
  return Math.sin((index + seed) * 0.7) * 0.012 + Math.sin((index + seed) * 0.23) * 0.02
}

const dayWobbleAt = (index, seed) => {
  return Math.sin((index + seed) * 0.7) * 0.004 + Math.sin((index + seed) * 0.23) * 0.005
}

// A made-up but steady price line that ends at the sample price. Seeded by the address, so it
// looks the same on every visit.
export const demoChart = (card, range) => {
  const { priceUsd } = card.facts
  if (!Number.isFinite(priceUsd)) return []

  const hours = hoursOf(range)
  const seed = card.state.seed % 97
  const isDay = hours === DAY_HOURS
  const baseAt = isDay ? dipLineOf(card, seed) : baseLineOf(card, hours)
  const wobbleAt = isDay ? dayWobbleAt : wideWobbleAt
  const now = FIXTURE_NOW + ((card.sample?.day ?? 1) - 1) * DAY

  // The day's line starts on the day's start price exactly, so its change matches the 24h change.
  const closeAt = (index, progress) => {
    if (index === POINTS - 1) return priceUsd
    if (index === 0 && isDay) return baseAt(0)

    return baseAt(progress) * (1 + wobbleAt(index, seed))
  }

  return Array.from({ length: POINTS }, (_, index) => {
    const progress = index / (POINTS - 1)
    const close = closeAt(index, progress)

    return { t: now - (1 - progress) * hours * HOUR, close }
  })
}
