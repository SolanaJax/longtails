import { createElement } from 'react'
import { LOGO_STATE } from '@/app/components/shell/LogoPet'
import { PetArt } from '@/app/components/pet/PetArt'
import { badgeArtOf } from '@/app/lib/share/badge'
import { IMAGE_SIZE } from '@/app/lib/share/links'
import { escapeText, renderNode } from '@/app/lib/share/markup'
import {
  charsFitting,
  shorten,
  sizeFitting,
  textWidth,
  wrapText
} from '@/app/lib/share/text'
import { worldMarkup } from '@/app/lib/share/world'

// The image of a share card, 1200 by 630, as SVG markup for sharp: the pet in its pixel world
// on the left, the words on a paper panel on the right. Drawn from the card view alone. Light
// theme colours, because link previews show on all kinds of backgrounds.


// At 470 pixels one pet grid pixel is 16 screen pixels, and the world is drawn on that grid,
// the same as the token card (card.js).
const PET = { left: 60, top: 90, size: 470 }

// sharp draws text with the server's fonts, maybe a wide fallback. text.js widths allow for it.
const FONT = [
  '\'Arial Rounded MT Bold\'',
  '\'Helvetica Neue\'',
  'Helvetica',
  'Arial',
  '\'Liberation Sans\'',
  '\'DejaVu Sans\'',
  'sans-serif'
].join(', ')

const COLOURS = {
  ink: '#2b2233',
  inkSoft: '#5d5368',
  paper: '#fffaf1',
  accent: '#7142cf',
  chip: '#f3e9d8',
  loss: '#b4442c',
  bought: '#3fae5a',
  idle: '#e6ded0'
}

// A result's big words in its own colour, so a win, a loss and a tie look different at a glance.
const TONE_COLOURS = {
  won: COLOURS.accent,
  lost: COLOURS.loss,
  tie: COLOURS.ink
}

const PANEL = { x: 580, y: 40, width: 570, height: 550 }
const LEFT = 620
const WIDTH = 490

// `charWidth` is a share of the font size. The title and the line are mostly lower case, which
// runs narrower than the widths text.js allows for names.
const TITLE = { size: 42, gap: 50, lines: 2, charWidth: 0.58 }
const STAT_SIZES = { largest: 112, smallest: 50 }

// With three rows of chips the big words get smaller, so the line still has room.
const CROWDED_STAT = { rows: 3, largest: 72 }
const LINE = { size: 30, gap: 38, lines: 4, charWidth: 0.56 }
const CHIP = { size: 24, height: 44 }

// Badges are drawn at a whole number of screen pixels per grid pixel, so they stay crisp. It
// sits right of the name, above the title.
const BADGE = { right: 1110, top: 46, most: 72 }

const text = (content, { x, y, size, weight = 700, fill = COLOURS.ink }) => {
  const style = `font-family:${ FONT };font-size:${ size }px;font-weight:${ weight }`

  return `<text x="${ x }" y="${ y }" fill="${ fill }" style="${ escapeText(style) }">` +
    `${ escapeText(content) }</text>`
}

const lines = (rows, { y, gap, ...style }) => {
  return rows.map((row, index) => text(row, { x: LEFT, y: y + index * gap, ...style })).join('')
}

const background = (view) => {
  const grave = view.pet?.stage === 'ghost'

  return worldMarkup({ sky: grave ? 'cloudy' : 'sunny', grave, pet: PET, card: IMAGE_SIZE })
}

// A badge card draws its badge where the pet stands, a whole number of pixels per grid pixel.
const BIG_BADGE = { most: 400, bottom: 520 }

const bigBadgeMarkup = (badge) => {
  const art = badgeArtOf(badge)
  const scale = Math.floor(BIG_BADGE.most / Math.max(art.width, art.height))
  const x = PET.left + Math.round((PET.size - art.width * scale) / 2)
  const y = BIG_BADGE.bottom - art.height * scale
  const paths = art.paths.map(({ fill, d }) => `<path fill="${ fill }" d="${ d }"/>`).join('')

  return `<g transform="translate(${ x } ${ y }) scale(${ scale })" ` +
    `shape-rendering="crispEdges">${ paths }</g>`
}

const oneMarkup = ({ pet, wear }, { left, top, size }) => {
  const art = renderNode(createElement(PetArt, { state: pet, wear, size, withStyles: false }))

  return `<g transform="translate(${ left } ${ top })">${ art }</g>`
}

// A habitat card draws its pets side by side, on the ground the one pet stands on: two or three
// in a row, four to six in two rows, the back row higher. One row per entry, by pet count.
const GROUP_ROWS = [
  { most: 1, size: PET.size, rows: [1] },
  { most: 2, size: 260, rows: [2] },
  { most: 3, size: 200, rows: [3] },
  { most: 6, size: 180, rows: [3, 3] }
]

const GROUND = PET.top + PET.size

const BACK_ROW_UP = 150

const spotsOf = (count) => {
  const { size, rows } = GROUP_ROWS.find((row) => count <= row.most)
  const back = rows.length > 1 ? count - rows[0] : 0
  const counts = rows.length > 1 ? [back, count - back] : [count]

  return counts.flatMap((inRow, row) => {
    const up = row === 0 && counts.length > 1 ? BACK_ROW_UP : 0
    const gap = (PET.size - inRow * size) / (inRow + 1)

    return Array.from({ length: inRow }, (_, index) => ({
      left: Math.round(PET.left + gap + index * (size + gap)),
      top: GROUND - size - up,
      size
    }))
  })
}

// The main pet goes in the front row's middle, where the eye lands first; the others fill the
// spots left, back row first.
const groupMarkup = (pets) => {
  const spots = spotsOf(pets.length)
  const isFront = (spot) => spot.top === spots.at(-1).top
  const frontStart = spots.findIndex(isFront)
  const main = frontStart + Math.floor((spots.length - frontStart) / 2)
  const [first, ...others] = pets
  const order = [...others.slice(0, main), first, ...others.slice(main)]

  return order.map((pet, index) => oneMarkup(pet, spots[index])).join('')
}

const petMarkup = (view) => {
  if (view.bigBadge) return bigBadgeMarkup(view.bigBadge)

  const pets = [{ pet: view.pet, wear: view.wear }, ...(view.others ?? [])]

  return groupMarkup(pets)
}

const badgeMarkup = (badge) => {
  const art = badgeArtOf(badge)
  if (!art) return ''

  const scale = Math.floor(BADGE.most / Math.max(art.width, art.height))
  const x = BADGE.right - art.width * scale
  const paths = art.paths.map(({ fill, d }) => `<path fill="${ fill }" d="${ d }"/>`).join('')

  return `<g transform="translate(${ x } ${ BADGE.top }) scale(${ scale })" ` +
    `shape-rendering="crispEdges">${ paths }</g>`
}

const chipWidth = (label) => 32 + Math.ceil(textWidth(label, CHIP.size))

const chipMarkup = (label, { x, y }) => {
  return `<rect x="${ x }" y="${ y }" width="${ chipWidth(label) }" height="${ CHIP.height }" ` +
    `rx="22" fill="${ COLOURS.chip }" stroke="${ COLOURS.ink }" stroke-width="3"/>` +
    text(label, { x: x + 16, y: y + 31, size: CHIP.size, weight: 800 })
}

const CHIP_GAP = 12

// The chips in rows as wide as the words, a new row for a chip that would run past them.
const chipRowsOf = (labels) => labels.reduce((rows, label) => {
  const last = rows.at(-1)
  const used = last?.reduce((width, chip) => width + chipWidth(chip) + CHIP_GAP, 0) ?? 0
  const fits = last && used + chipWidth(label) <= WIDTH

  return fits
    ? [...rows.slice(0, -1), [...last, label]]
    : [...rows, [label]]
}, [])

const chipRow = (labels, y) => {
  const lefts = labels.map((_, index) => {
    return labels.slice(0, index).reduce((left, label) => left + chipWidth(label) + CHIP_GAP, LEFT)
  })

  return labels.map((label, index) => chipMarkup(label, { x: lefts[index], y })).join('')
}

// A daily month's 30 days as a row of squares, green on a day the player bought.
const SQUARE = { width: 14, height: 24, gap: 2 }

const squaresMarkup = (squares, y) => {
  if (!squares) return ''

  return squares.map((bought, day) => {
    const x = LEFT + day * (SQUARE.width + SQUARE.gap)
    const colour = bought ? COLOURS.bought : COLOURS.idle

    return `<rect x="${ x }" y="${ y }" width="${ SQUARE.width }" height="${ SQUARE.height }" ` +
      `rx="3" fill="${ colour }"/>`
  }).join('')
}

const chipRowsMarkup = (rows, y) => {
  return rows.map((row, index) => chipRow(row, y + index * (CHIP.height + CHIP_GAP))).join('')
}

// A last line of one short word ("4", "of 8") reads badly, so it takes the word before it too.
const ORPHAN_MOST = 4

const withoutOrphan = (rows, width) => {
  const last = rows.at(-1)
  const before = rows.at(-2)
  if (!before || last.length > ORPHAN_MOST || !before.includes(' ')) return rows

  const cut = before.lastIndexOf(' ')
  const moved = `${ before.slice(cut + 1) } ${ last }`
  if (moved.length > width) return rows

  return withoutOrphan([...rows.slice(0, -2), before.slice(0, cut), moved], width)
}

const wrapped = (words, { size, lines: count, charWidth }) => {
  const width = charsFitting(WIDTH, size, charWidth)

  return withoutOrphan(wrapText(words, width, count), width)
}

// The line's last row stays clear of the footer: with many chips it gets fewer rows.
const LINE_LOWEST = 524

const lineRowsFitting = (lineY) => {
  const fitting = Math.floor((LINE_LOWEST - lineY) / LINE.gap) + 1

  return Math.max(1, Math.min(LINE.lines, fitting))
}

// A habitat card's points, one row each behind a small square. One size for all three: the
// largest at which the longest fits.
const POINT = { largest: 32, smallest: 22, gap: 48, indent: 30, dot: 14, charWidth: 0.56 }

const pointSizeOf = (points) => {
  const longest = Math.max(...points.map((point) => point.length))
  const fitting = Math.floor((WIDTH - POINT.indent) / (longest * POINT.charWidth))

  return Math.max(POINT.smallest, Math.min(POINT.largest, fitting))
}

const pointsMarkup = (points, y) => {
  const size = pointSizeOf(points)
  const width = charsFitting(WIDTH - POINT.indent, size, POINT.charWidth)

  return points.map((point, index) => {
    const rowY = y + index * POINT.gap
    const dotY = rowY - Math.round((size + POINT.dot) / 2) + 4

    return `<rect x="${ LEFT }" y="${ dotY }" width="${ POINT.dot }" height="${ POINT.dot }" ` +
      `rx="3" fill="${ COLOURS.accent }"/>` +
      text(shorten(point, width), { x: LEFT + POINT.indent, y: rowY, size, weight: 700 })
  }).join('')
}

// The words top to bottom, each block starting where the one above it ended.
const wordsMarkup = (view, top) => {
  const titleRows = wrapped(view.title, TITLE)
  const chipRows = chipRowsOf(view.chips)
  const crowded = chipRows.length >= CROWDED_STAT.rows
  const statSizes = crowded ? { ...STAT_SIZES, largest: CROWDED_STAT.largest } : STAT_SIZES
  const statSize = sizeFitting(view.stat, WIDTH, statSizes)
  const stat = shorten(view.stat, charsFitting(WIDTH, statSize))
  const titleEnd = top + (titleRows.length - 1) * TITLE.gap
  const statY = titleEnd + 22 + statSize
  const chipsY = statY + 24
  const chipsHeight = chipRows.length * (CHIP.height + CHIP_GAP) - CHIP_GAP
  const squaresHeight = view.squares ? SQUARE.height + 44 : 0
  const lineY = chipsY + squaresHeight + (chipRows.length > 0 ? chipsHeight + 44 : 24)
  const lineRows = wrapped(view.line, { ...LINE, lines: lineRowsFitting(lineY) })
  const fill = TONE_COLOURS[view.tone] ?? COLOURS.accent
  const points = view.points ?? []

  const below = points.length > 0
    ? pointsMarkup(points, lineY + 16)
    : lines(lineRows, { y: lineY, gap: LINE.gap, size: LINE.size, weight: 600 })

  return lines(titleRows, { y: top, gap: TITLE.gap, size: TITLE.size, weight: 800 }) +
    text(stat, { x: LEFT, y: statY, size: statSize, weight: 800, fill }) +
    squaresMarkup(view.squares, chipsY) +
    chipRowsMarkup(chipRows, chipsY + squaresHeight) +
    below
}

const CALL = 'Your coins are pets now. Play free.'

const footer = () => {
  return text(CALL, { x: LEFT, y: 558, size: 26, weight: 800, fill: COLOURS.inkSoft })
}

const panel = (view) => {
  return `<rect x="${ PANEL.x }" y="${ PANEL.y }" width="${ PANEL.width }" ` +
    `height="${ PANEL.height }" rx="36" fill="${ COLOURS.paper }" stroke="${ COLOURS.ink }" ` +
    'stroke-width="4"/>' +
    text('LONGTAILS', { x: LEFT, y: 96, size: 26, weight: 800, fill: COLOURS.accent }) +
    badgeMarkup(view.badge) +
    wordsMarkup(view, 160) +
    footer()
}

// A broken link still gets a friendly picture: the app's own pet and its name.
const BROKEN_PICTURE = {
  pet: LOGO_STATE,
  wear: null,
  title: 'Your coins as little pets',
  stat: 'Longtails',
  line: 'Play a few minutes a day and learn to invest.',
  chips: [],
  badge: null,
  bigBadge: null,
  others: [],
  tone: null,
  squares: null
}

/**
 * The card's image as SVG markup, 1200 by 630.
 * @param {Object} view From cardViewOf
 * @returns {string}
 */
export const shareImageSvg = (view) => {
  const shown = view.ok ? view : BROKEN_PICTURE
  const { width, height } = IMAGE_SIZE
  const namespaces = 'xmlns="http://www.w3.org/2000/svg" ' +
    'xmlns:xlink="http://www.w3.org/1999/xlink"'

  return `<svg ${ namespaces } width="${ width }" height="${ height }" ` +
    `viewBox="0 0 ${ width } ${ height }">` +
    background(shown) +
    petMarkup(shown) +
    panel(shown) +
    '</svg>'
}
