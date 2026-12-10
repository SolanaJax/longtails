// The dark line colour of the props around the pet.
export const INK = '#2b2233'

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

export const lerp = (from, to, amount) => from + (to - from) * amount

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i

export const isHex = (value) => typeof value === 'string' && HEX.test(value.trim())

const expand = (hex) => {
  const digits = hex.trim().replace('#', '')

  return digits.length === 3
    ? digits.split('').map((digit) => digit + digit).join('')
    : digits
}

const hexToRgb = (hex) => {
  const digits = expand(hex)

  return [0, 2, 4].map((start) => parseInt(digits.slice(start, start + 2), 16) / 255)
}

const toPair = (channel) => {
  const byte = Math.round(clamp(channel, 0, 1) * 255)

  return byte.toString(16).padStart(2, '0')
}

const rgbToHex = (channels) => `#${ channels.map(toPair).join('') }`

const hueOf = ([red, green, blue], max, delta) => {
  if (delta === 0) return 0
  if (max === red) return 60 * (((green - blue) / delta + 6) % 6)
  if (max === green) return 60 * ((blue - red) / delta + 2)

  return 60 * ((red - green) / delta + 4)
}

export const hexToHsl = (hex) => {
  const rgb = hexToRgb(hex)
  const max = Math.max(...rgb)
  const min = Math.min(...rgb)
  const delta = max - min
  const l = (max + min) / 2
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1))

  return { h: hueOf(rgb, max, delta), s, l }
}

export const hslToHex = ({ h, s, l }) => {
  const hue = ((h % 360) + 360) % 360
  const saturation = clamp(s, 0, 1)
  const lightness = clamp(l, 0, 1)
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation
  const second = chroma * (1 - Math.abs(((hue / 60) % 2) - 1))
  const match = lightness - chroma / 2
  const sector = Math.floor(hue / 60)

  const sectors = [
    [chroma, second, 0],
    [second, chroma, 0],
    [0, chroma, second],
    [0, second, chroma],
    [second, 0, chroma],
    [chroma, 0, second]
  ]

  return rgbToHex(sectors[sector].map((channel) => channel + match))
}

export const mixHex = (from, to, amount) => {
  const a = hexToRgb(from)
  const b = hexToRgb(to)

  return rgbToHex(a.map((channel, index) => lerp(channel, b[index], amount)))
}

export const hueDistance = (a, b) => {
  const distance = Math.abs(a - b) % 360

  return distance > 180 ? 360 - distance : distance
}
