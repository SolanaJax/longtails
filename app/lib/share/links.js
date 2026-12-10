import { checkOf } from '@/app/lib/share/bytes'
import { kindRowOf } from '@/app/lib/share/kinds'
import { codeOf } from '@/app/lib/share/payload'
import { petNameOf } from '@/app/lib/share/pet'

// The link and the X post for a card. No tracking: the link is the card and nothing else, and
// X only opens when the player taps the post button.

export const X_INTENT = 'https://x.com/intent/post'

export const POST_MOST = 200

// X counts a character as 1 in these code point ranges (Latin and common punctuation) and 2
// anywhere else, emoji included: a daily card's 30 squares count 60. twitter-text's defaults.
const LIGHT_RANGES = [
  [0, 4351],
  [8192, 8205],
  [8208, 8223],
  [8242, 8247]
]

const weightOf = (char) => {
  const point = char.codePointAt(0)
  const isInRange = ([from, to]) => point >= from && point <= to
  const isLight = LIGHT_RANGES.some(isInRange)

  return isLight ? 1 : 2
}

/**
 * A text's length as X counts it against its limit (the link is counted apart).
 * @param {string} text
 */
export const xLengthOf = (text) => [...text].reduce((sum, char) => sum + weightOf(char), 0)

// The card's picture, the page's open graph image.
export const IMAGE_SIZE = { width: 1200, height: 630 }

// Which wording of the X text a card gets: a number from its code, so the same card always
// reads the same, and a timeline of several cards does not read the same over and over.
const wordingOf = (card, count) => {
  const code = codeOf(card) ?? ''
  const [high, low] = checkOf([...code].map((char) => char.charCodeAt(0)))

  return (high * 256 + low) % count
}

/**
 * The card's words, from its kind's row: { title, stat, line, post, posts, rows, chips, points,
 * badge, bigBadge, wear, tone, squares }. `post` is the one of `posts` this card uses.
 * @param {Object} card A sound card (payload.js isSoundCard)
 */
export const wordsOf = (card) => {
  const name = card.pet ? petNameOf(card.pet) : null
  const words = kindRowOf(card.kind).wordsOf(card, name)
  const post = words.posts[wordingOf(card, words.posts.length)]

  const none = { rows: [], chips: [], points: [], badge: null, bigBadge: null, wear: null }

  return { ...none, tone: null, squares: null, ...words, post }
}

/**
 * The X post's text, POST_MOST or less as X counts it (xLengthOf), without the link.
 * @param {Object} card
 */
export const postTextOf = (card) => wordsOf(card).post

const originOf = (origin) => String(origin ?? '').replace(/\/+$/, '')

/**
 * The card's own page, like https://example.com/s/AQE.... Null when the card is not sound.
 * @param {Object} card
 * @param {string} origin The site's origin, like window.location.origin
 */
export const shareUrlOf = (card, origin) => {
  const code = codeOf(card)

  return code ? `${ originOf(origin) }/s/${ code }` : null
}

/**
 * The X post link the player taps: the post text and the card's link. Null when the card is
 * not sound.
 * @param {Object} card
 * @param {string} origin
 */
export const xIntentOf = (card, origin) => {
  const url = shareUrlOf(card, origin)
  if (!url) return null

  // Spaces as %20, not '+', which not every app reads back as a space.
  const text = encodeURIComponent(postTextOf(card))

  return `${ X_INTENT }?text=${ text }&url=${ encodeURIComponent(url) }`
}
