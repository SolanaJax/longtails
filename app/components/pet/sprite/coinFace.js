import { glyphOf } from '@/app/components/pet/pixel/font'
import { detailOf } from '@/app/lib/logoDetail'

const SIDE = new Set(['walk', 'run', 'skip', 'toddle', 'land', 'takeoff', 'air'])

export const coinAt = ({ frames, icon, action, look, kind }, index) => {
  if (icon || kind === 'egg' || kind === 'ghost') return null
  if (kind !== 'plain' && !look.logo) return null
  if (action === 'sleep') return [9, 34]

  const { neck, eye } = frames[index]
  const [left, right, row] = neck
  const [x, y] = eye
  if (SIDE.has(action)) {
    const shoulder = Math.round((left + right) / 2)

    return [Math.max(7, Math.min(x - 9, shoulder - 3)), Math.min(34, row)]
  }

  const aside = action === 'chew' || action === 'sick' || action === 'unwell'
  if (aside || kind === 'frog') return [Math.max(9, x - 12), Math.min(35, row + 3)]

  return [Math.round((left + right) / 2), Math.min(35, Math.max(y + 12, row + 6))]
}

// Round shared edges, including at the odd three-pixel farm scale.
const pathsFor = ({ rows, colours }, edge, offset) => {
  const paths = new Map()
  rows.forEach((row, y) => {
    const top = edge(y)
    const height = edge(y + 1) - top
    let x = 0
    while (x < row.length) {
      const first = x
      const ink = row[x]
      while (row[x] === ink) x += 1
      const fill = colours[Number(ink)]
      if (!fill) continue

      const width = edge(x) - edge(first)
      const part = `M${ edge(first) + offset } ${ top }h${ width }v${ height }h-${ width }z`
      paths.set(fill, (paths.get(fill) ?? '') + part)
    }
  })

  return [...paths].map(([fill, d]) => ({ fill, d }))
}

const legible = (art) => {
  const rgb = art.colours.map((hex) => hex.slice(1).match(/../g).map((part) => parseInt(part, 16)))
  if (rgb.some((parts) => Math.max(...parts) - Math.min(...parts) > 24)) return art

  const light = rgb.map(([r, g, b]) => (3 * r + 6 * g + b) / 10)
  const low = Math.min(...light)
  const high = Math.max(...light)
  if (high - low >= 125 || high === low) return art

  const colours = light.map((v) => {
    const grey = Math.round(24 + (v - low) * 207 / (high - low))
    const part = grey.toString(16).padStart(2, '0')

    return `#${ part.repeat(3) }`
  })

  return { ...art, colours }
}

export const faceOf = (look, unit) => {
  const { logo } = look
  if (!logo) {
    const edge = (i) => Math.round(unit * (i - 3.5))
    const glyph = glyphOf(look.symbol.normalize('NFD'))
    const rows = glyph.map((line) => line.replaceAll('#', '1'))
    const art = { rows, colours: look.letterColours }

    return { paths: pathsFor(art, edge, unit), base: look.letterColours[0] }
  }

  const art = unit >= 3 ? detailOf(logo) ?? logo : logo
  const radius = Math.max(5 * unit, art.size / 2)
  const edge = (i) => Math.round(i * 2 * radius / art.size - radius)

  return { paths: pathsFor(legible(art), edge, 0), base: '#fff9da' }
}
