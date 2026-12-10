import {
  checkOf,
  fromBase64Url,
  readerOf,
  toBase64Url,
  writerOf
} from '@/app/lib/share/bytes'
import { record } from '@/app/lib/share/fields'
import { kindRowOf, kindRowOfCode } from '@/app/lib/share/kinds'

// A share card packed into a short URL-safe code, for links like /s/<code>. The code holds a
// version, the card kind's number, its fields in order and a 16-bit check. It carries only
// numbers and keys from fixed lists, never text, so a link can never make a page or an image
// say words we did not write.

export const CODE_VERSION = 1

// The longest code: a habitat with a coin pet, a wallet and 5 more pets at their widest is 218
// characters. A daily or duel answer with two rounds of 10 buys stays well under it.
export const MAX_CODE_LENGTH = 256

const CHECK_BYTES = 2

const recordOf = (row) => record([['kind', { isValue: () => true }], ...row.fields])

const fieldsOf = (row) => record(row.fields)

const withoutKind = ({ kind: _kind, ...fields }) => fields

/**
 * Whether a card is one a code can carry: a known kind, every field in range and the fields
 * agreeing with each other.
 * @param {Object} card { kind, ...fields }
 */
export const isSoundCard = (card) => {
  const row = kindRowOf(card?.kind)
  if (!row || !recordOf(row).isValue(card)) return false

  return row.isSound(card)
}

/**
 * The code for a card, or null when the card is not sound (isSoundCard).
 * @param {Object} card { kind, ...fields }
 * @returns {string|null}
 */
export const codeOf = (card) => {
  if (!isSoundCard(card)) return null

  const row = kindRowOf(card.kind)
  const writer = writerOf()

  writer.varint(CODE_VERSION)
  writer.varint(row.code)
  fieldsOf(row).write(writer, withoutKind(card))

  return toBase64Url([...writer.bytes, ...checkOf(writer.bytes)])
}

// A cap before any decoding, so a huge link costs nothing to turn away.
const isCodeText = (code) => {
  return typeof code === 'string' && code.length > 0 && code.length <= MAX_CODE_LENGTH
}

// The card the bytes would be, read loosely: cardOfCode only keeps it when writing it back gives
// the very same code.
// The version is read past: a code of another version never writes back the same.
const readCard = (bytes) => {
  const reader = readerOf(bytes.slice(0, -CHECK_BYTES))

  reader.varint()

  const row = kindRowOfCode(reader.varint())

  return row && { kind: row.kind, ...fieldsOf(row).read(reader) }
}

/**
 * The card in a code, or null for anything else: too long, not base64url, a failed check, an
 * unknown version or kind, a number out of range, bytes left over, or fields that disagree.
 * One rule covers them all: the card must be sound, and codeOf must write it back as this very
 * code, check and all.
 * @param {unknown} code
 * @returns {Object|null}
 */
export const cardOfCode = (code) => {
  const bytes = isCodeText(code) ? fromBase64Url(code) : null
  if (!bytes) return null

  try {
    const card = readCard(bytes)

    return card && codeOf(card) === code ? card : null
  } catch {
    return null
  }
}
