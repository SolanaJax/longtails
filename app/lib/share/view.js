import { LOGO_STATE } from '@/app/lib/share/logoState'
import { seedOf } from '@/app/lib/pet/engine/seed'
import { drawnStateOf, drawnWearOf } from '@/app/lib/share/draw'
import { postTextOf, wordsOf } from '@/app/lib/share/links'
import { cardOfCode } from '@/app/lib/share/payload'
import logos from '@/app/lib/share/logos.json'
import { petNameOf } from '@/app/lib/share/pet'

// What the share page and the share image show for a code. Everything comes from the code and
// the game's own words, so it needs no wallet and no network.

export const BROKEN_VIEW = {
  ok: false,
  title: 'This link is broken',
  line: 'Part of it may have been lost when it was copied. The game still works.',
  points: [],
  main: null,
  meta: {
    title: 'This link is broken · Longtails',
    description: 'Your coins as little pets. Play a few minutes a day and learn to invest.'
  },
  alt: 'Longtails: your coins as little pets'
}

// A habitat card with a wallet has a main button of its own: that wallet's pets. Other cards
// with no play of their own have none, and the page's wallet field is the way in.
const mainStepOf = (wallet) => {
  if (!wallet) return null

  return { key: 'visit', href: `/w/${ wallet }`, label: 'Visit these pets' }
}

// The picture's alt text. A habitat card has points in place of a line.
const altOf = ({ title, stat, line, points }) => {
  const words = line || points.map((point) => `${ point }.`).join(' ')

  return `${ title }. ${ stat }. ${ words }`
}

// A habitat's smaller pets carry the mint's seed instead of its address.
const bySeed = new Map(Object.entries(logos).map(([mint, art]) => [seedOf(mint), art]))

const GENERIC_COIN = {
  size: 8,
  colours: ['#ffcc42', '#803c22'],
  rows: [
    '..0000..', '.000000.', '00011000', '00111100',
    '00111100', '00011000', '.000000.', '..0000..'
  ]
}

const cardStateOf = (pet) => {
  const state = drawnStateOf(pet)
  if (pet.sample) return state

  const logo = pet.mint ? logos[pet.mint] : bySeed.get(pet.seed)
  if (logo) return { ...state, logoPixels: logo }
  if (!pet.letter && !pet.species) return { ...state, logoPixels: GENERIC_COIN }

  return state
}

// The card's pet, or for a card with none the game's own pet. A badge card draws its badge large
// instead, so it has no pet.
const pictureOf = (card, { bigBadge, wear }) => {
  if (card.pet) {
    return {
      pet: cardStateOf(card.pet),
      wear: drawnWearOf(card.pet, wear),
      petName: petNameOf(card.pet)
    }
  }

  return { pet: bigBadge ? null : LOGO_STATE, wear: null, petName: null }
}

// The habitat card's other pets, drawn beside its main one: [{ pet, wear }].
const othersOf = (card) => (card.others ?? []).map((pet) => ({
  pet: cardStateOf(pet),
  wear: drawnWearOf(pet)
}))

/**
 * The view of a share code: { ok, card, title, stat, line, rows, chips, points, badge, bigBadge,
 * post, pet, wear, petName, others, tone, squares, wallet, main, meta, alt }. `pet` is null when
 * `bigBadge` takes its place. `others` are a habitat's other pets, `points` what a habitat card
 * says the game has, `tone` 'won', 'lost' or 'tie' for a result, `squares` a daily month's
 * buying days, `main` a shown wallet's button ({ key, href, label }) or null. BROKEN_VIEW for any
 * code that does not read.
 * @param {unknown} code
 */
export const cardViewOf = (code) => {
  const card = cardOfCode(code)
  if (!card) return BROKEN_VIEW

  const words = wordsOf(card)
  const { title, stat, line, rows, chips, points, badge, bigBadge, wear, tone, squares } = words
  const wallet = card.wallet ?? null

  return {
    ok: true,
    code,
    card,
    title,
    stat,
    line,
    rows,
    chips,
    points,
    badge,
    post: postTextOf(card),
    bigBadge,
    ...pictureOf(card, { bigBadge, wear }),
    others: othersOf(card),
    tone,
    squares,
    wallet,
    main: mainStepOf(wallet),
    meta: { title: `${ title } · Longtails`, description: postTextOf(card) },
    alt: altOf(words)
  }
}
