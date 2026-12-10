import {
  ADDRESS_BYTES,
  addressBytesOf,
  addressOf,
  fromBase64Url,
  toBase64Url
} from '@/app/lib/share/bytes'
import {
  HUE_MOST,
  LETTERS,
  MOOD_KEYS,
  SAMPLE_KEYS,
  SPECIES_KEYS,
  STAGE_KEYS,
  WEAR_KEYS
} from '@/app/lib/share/lists'

// The kinds of field a share card is made of. Each one knows what a good value is, how to write
// it and how to read it back. Reads are loose on purpose: payload.js keeps a card only when it
// is sound and writes back to the very same code, which turns any odd value into "This link is
// broken".

/**
 * A whole number from `least` to `most`.
 * @param {number} least
 * @param {number} most
 */
export const int = (least, most) => ({
  isValue: (value) => Number.isInteger(value) && value >= least && value <= most,
  write: (writer, value) => writer.varint(value - least),
  read: (reader) => reader.varint() + least
})

/**
 * One item of a fixed list, stored as its place in the list. `list` is kept on the field.
 * @param {Array} list
 */
export const pick = (list) => ({
  list,
  isValue: (value) => list.includes(value),
  write: (writer, value) => writer.varint(list.indexOf(value)),
  read: (reader) => list[reader.varint()]
})

const sameAs = (empty) => (value) => {
  return value === undefined || JSON.stringify(value) === JSON.stringify(empty)
}

/**
 * A field added after codes were out, at the kind's end with any other tail fields. The record
 * writes the tail fields up to the last one that is not `empty` and no further, and a field the
 * code ends before reads as `empty`. So a code made before it reads the same, and its card has
 * `empty` here. A card may leave it out, which counts as `empty`. `field` must take `empty`.
 * @param {{ isValue: Function, write: Function, read: Function }} field
 * @param {*} empty
 */
export const tail = (field, empty) => {
  const isEmpty = sameAs(empty)

  return {
    optional: true,
    isEmpty,
    isValue: (value) => isEmpty(value) || field.isValue(value),
    write: (writer, value) => field.write(writer, isEmpty(value) ? empty : value),
    read: (reader) => (reader.left() > 0 ? field.read(reader) : empty)
  }
}

/**
 * A list of up to `most` items of one field: its length, then the items.
 * @param {{ isValue: Function, write: Function, read: Function }} field
 * @param {number} most
 */
export const list = (field, most) => ({
  isValue: (value) => {
    return Array.isArray(value) && value.length <= most && value.every(field.isValue)
  },
  write: (writer, value) => {
    writer.varint(value.length)
    value.forEach((item) => field.write(writer, item))
  },
  read: (reader) => {
    const count = reader.varint()
    if (count > most) throw new Error('long')

    return Array.from({ length: count }, () => field.read(reader))
  }
})

/**
 * A field that may be null.
 * @param {{ isValue: Function, write: Function, read: Function }} field
 */
export const maybe = (field) => ({
  isValue: (value) => value === null || field.isValue(value),
  write: (writer, value) => {
    writer.varint(value === null ? 0 : 1)
    if (value !== null) field.write(writer, value)
  },
  read: (reader) => (reader.varint() === 1 ? field.read(reader) : null)
})

export const ADDRESS = {
  isValue: (value) => addressBytesOf(value) !== null,
  write: (writer, value) => writer.raw(addressBytesOf(value)),
  read: (reader) => addressOf(reader.raw(ADDRESS_BYTES))
}

const isPlainObject = (value) => {
  const isObject = typeof value === 'object' && value !== null

  return isObject && Object.getPrototypeOf(value) === Object.prototype
}

const isRequired = ([, field]) => field.optional !== true

// Every key one of the fields, and every field there but a tail one (a card from before it).
const hasOnlyKeys = (value, fields) => {
  const names = fields.map(([name]) => name)
  const keys = Object.keys(value)
  const required = fields.filter(isRequired).map(([name]) => name)

  return keys.every((key) => names.includes(key)) && required.every((name) => keys.includes(name))
}

/**
 * An object with these fields, written in order. A tail field may be left out.
 * @param {Array<[string, Object]>} fields
 */
export const record = (fields) => {
  const isValue = (value) => {
    if (!isPlainObject(value) || !hasOnlyKeys(value, fields)) return false

    return fields.every(([name, field]) => field.isValue(value[name]))
  }

  // Up to the last tail field that holds something, so an empty end is never written.
  const writtenOf = (value) => {
    const isFull = ([name, field]) => !field.optional || !field.isEmpty(value[name])

    return fields.slice(0, fields.findLastIndex(isFull) + 1)
  }

  return {
    isValue,
    write: (writer, value) => writtenOf(value).forEach(([name, field]) => {
      field.write(writer, value[name])
    }),
    read: (reader) => Object.fromEntries(fields.map(([name, field]) => [name, field.read(reader)]))
  }
}

/**
 * One of a few records, told apart by which field comes first. Stored as the record's place,
 * then the record.
 * @param {Array<[string, Object]>[]} shapes
 */
export const oneOf = (shapes) => {
  const records = shapes.map(record)
  const shapeOf = (value) => records.findIndex((each) => each.isValue(value))

  return {
    isValue: (value) => shapeOf(value) !== -1,
    write: (writer, value) => {
      const index = shapeOf(value)

      writer.varint(index)
      records[index].write(writer, value)
    },
    read: (reader) => records[reader.varint()].read(reader)
  }
}

const LOOK_FIELDS = [
  ['stage', pick(STAGE_KEYS)],
  ['mood', pick(MOOD_KEYS)],
  ['wear', pick(WEAR_KEYS)],
  ['level', int(1, 10)]
]

/**
 * A pet: a sample pet by its key, or a coin by its mint with the animal, body colour and coin
 * letter the game drew it with. Then how it looks now. See share/pet.js for the meanings.
 */
export const PET = oneOf([
  [['sample', pick(SAMPLE_KEYS)], ...LOOK_FIELDS],
  [
    ['mint', ADDRESS],
    ['species', pick(SPECIES_KEYS)],
    ['hue', int(0, HUE_MOST)],
    ['letter', pick(LETTERS)],
    ...LOOK_FIELDS
  ]
])

// A pet's FNV seed (pet/engine/seed.js seedOf), all a coin pet's picture needs of its mint.
const SEED_MOST = 2 ** 32 - 1

/**
 * A pet drawn beside the main one, with no name and no mint, so it is small: a sample pet by
 * its key, or a coin pet by its seed with its animal, body colour and coin letter. About 12
 * bytes. See share/pet.js habitatPetOf.
 */
export const SMALL_PET = oneOf([
  [['sample', pick(SAMPLE_KEYS)], ...LOOK_FIELDS],
  [
    ['seed', int(0, SEED_MOST)],
    ['species', pick(SPECIES_KEYS)],
    ['hue', int(0, HUE_MOST)],
    ['letter', pick(LETTERS)],
    ...LOOK_FIELDS
  ]
])

// A price to 6 significant figures, from 1e-12 to about 1e14: its 6 digits, then its power of
// ten. Enough for every printed price (formatPriceFull) and small, about 4 bytes.
const PRICE_DIGITS = 6
const PRICE_POWER_LEAST = -17
const PRICE_POWER_MOST = 8

const priceOf = (digits, power) => Number(`${ digits }e${ power }`)

const priceParts = (value) => {
  const [mantissa, exponent] = value.toExponential(PRICE_DIGITS - 1).split('e')

  return {
    digits: Number(mantissa.replace('.', '')),
    power: Number(exponent) - (PRICE_DIGITS - 1)
  }
}

/**
 * A price rounded the way a code keeps it: 6 significant figures. Null for no price.
 * @param {number} value
 * @returns {number|null}
 */
export const sharePriceOf = (value) => {
  if (!Number.isFinite(value) || value <= 0) return null

  const { digits, power } = priceParts(value)
  const fits = power >= PRICE_POWER_LEAST && power <= PRICE_POWER_MOST

  return fits ? priceOf(digits, power) : null
}

export const PRICE = {
  isValue: (value) => sharePriceOf(value) === value,
  write: (writer, value) => {
    const { digits, power } = priceParts(value)

    writer.varint(digits)
    writer.varint(power - PRICE_POWER_LEAST)
  },
  read: (reader) => {
    const digits = reader.varint()

    return priceOf(digits, reader.varint() + PRICE_POWER_LEAST)
  }
}

// A player id: 6 random bytes, written as 8 URL-safe characters (share/friends.js playerIdOf).
export const PLAYER_ID_BYTES = 6

export const isPlayerId = (value) => typeof value === 'string' && /^[\w-]{8}$/.test(value)

export const PLAYER_ID = {
  isValue: isPlayerId,
  write: (writer, value) => writer.raw(fromBase64Url(value)),
  read: (reader) => toBase64Url(reader.raw(PLAYER_ID_BYTES))
}
