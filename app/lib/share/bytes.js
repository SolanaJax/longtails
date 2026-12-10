// Small byte tools for share codes: a writer and a strict reader of whole numbers, URL-safe
// base64, base58 for Solana addresses and a 16-bit check. Pure, and the same in the browser and
// on the server.

const BASE64URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'

export const ADDRESS_BYTES = 32

// Whole numbers are written in 7-bit groups, low first: 0 to 127 takes one byte.
export const writerOf = () => {
  const bytes = []

  const varint = (value) => {
    let rest = value

    while (rest >= 0x80) {
      bytes.push((rest & 0x7f) | 0x80)
      rest = Math.floor(rest / 0x80)
    }

    bytes.push(rest)
  }

  const raw = (list) => bytes.push(...list)

  return { varint, raw, bytes }
}

// A read past the end throws, and the code reader turns any throw into "broken".
export const readerOf = (bytes) => {
  let at = 0

  const byte = () => {
    if (at >= bytes.length) throw new Error('short')

    const value = bytes[at]
    at += 1

    return value
  }

  const varint = () => {
    let value = 0
    let scale = 1

    for (;;) {
      const next = byte()
      value += (next & 0x7f) * scale
      if ((next & 0x80) === 0) break

      scale *= 0x80
    }

    return value
  }

  const raw = (count) => Array.from({ length: count }, byte)

  const left = () => bytes.length - at

  return { varint, raw, left }
}

export const toBase64Url = (bytes) => {
  const groups = Array.from({ length: Math.ceil(bytes.length / 3) }, (_, index) => {
    const [a, b = 0, c = 0] = bytes.slice(index * 3, index * 3 + 3)
    const chunk = (a << 16) | (b << 8) | c
    const kept = Math.min(4, Math.ceil(((bytes.length - index * 3) * 8) / 6))

    return [18, 12, 6, 0]
      .slice(0, kept)
      .map((shift) => BASE64URL[(chunk >> shift) & 63])
      .join('')
  })

  return groups.join('')
}

// Loose: other characters and leftover bits read as noise. The code reader only keeps a code
// that toBase64Url writes back the same.
export const fromBase64Url = (text) => {
  if (typeof text !== 'string') return null

  const values = [...text].map((char) => BASE64URL.indexOf(char))
  const bits = values.flatMap((value) => [5, 4, 3, 2, 1, 0].map((shift) => (value >> shift) & 1))
  const whole = Math.floor(bits.length / 8)

  return Array.from({ length: whole }, (_, index) => {
    return bits.slice(index * 8, index * 8 + 8).reduce((sum, bit) => sum * 2 + bit, 0)
  })
}

// A Solana address is 32 bytes written in base58. Null when the text is not one.
export const addressBytesOf = (address) => {
  if (typeof address !== 'string' || address.length < 32 || address.length > 44) return null
  if (![...address].every((char) => BASE58.includes(char))) return null

  const number = [...address].reduce((sum, char) => sum * 58n + BigInt(BASE58.indexOf(char)), 0n)
  const leadingOnes = address.length - address.replace(/^1+/, '').length
  const hex = number === 0n ? '' : number.toString(16)
  const even = hex.length % 2 === 1 ? `0${ hex }` : hex
  const body = (even.match(/../g) ?? []).map((pair) => parseInt(pair, 16))
  const bytes = [...Array(leadingOnes).fill(0), ...body]

  return bytes.length === ADDRESS_BYTES ? bytes : null
}

export const addressOf = (bytes) => {
  const number = bytes.reduce((sum, byte) => sum * 256n + BigInt(byte), 0n)
  const firstSet = bytes.findIndex((byte) => byte !== 0)
  const leadingZeros = firstSet === -1 ? bytes.length : firstSet
  const digits = []

  for (let rest = number; rest > 0n; rest /= 58n) digits.unshift(BASE58[Number(rest % 58n)])

  return `${ '1'.repeat(leadingZeros) }${ digits.join('') }`
}

// FNV-1a folded to 16 bits. Not a lock: it only turns a link cut short or mistyped into a
// broken link, instead of a different card.
export const checkOf = (bytes) => {
  const hash = bytes.reduce((sum, byte) => Math.imul(sum ^ byte, 16777619) >>> 0, 2166136261)

  return [(hash >>> 24) ^ ((hash >>> 8) & 0xff), ((hash >>> 16) ^ hash) & 0xff]
}
