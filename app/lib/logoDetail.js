// Two three-bit palette indices per character. Index seven means transparent.
const PAIRS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
const indexOf = (ink) => ink === '.' ? 7 : Number(ink)

export const withDetail = (logo, detail) => {
  const { rows, colours } = detail
  let dots = ''
  for (const row of rows) {
    for (let x = 0; x < row.length; x += 2) {
      dots += PAIRS[indexOf(row[x]) * 8 + indexOf(row[x + 1])]
    }
  }

  return { ...logo, detail: { colours, dots } }
}

export const detailOf = ({ detail }) => {
  if (typeof detail?.dots !== 'string' || detail.dots.length !== 512) return null
  if (!Array.isArray(detail.colours)) return null
  if (!detail.colours.every((hex) => /^#[0-9a-f]{6}$/i.test(hex))) return null

  let dots = ''
  for (const pair of detail.dots) {
    const n = PAIRS.indexOf(pair)
    if (n < 0) return null

    dots += '0123456.'[n >> 3] + '0123456.'[n & 7]
  }

  return { size: 32, colours: detail.colours, rows: dots.match(/.{32}/g) }
}
