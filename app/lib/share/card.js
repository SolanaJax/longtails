import { createElement } from 'react'
import { PetArt } from '@/app/components/pet/PetArt'
import { healthOf, isGhost, skyOf } from '@/app/lib/attention'
import { moodLabelOf } from '@/app/lib/pet/engine/mood'
import { escapeText, renderNode } from '@/app/lib/share/markup'
import {
  HEADLINE_CHAR_WIDTH,
  charsFitting,
  shorten,
  sizeFitting,
  textWidth,
  wrapText
} from '@/app/lib/share/text'
import { worldMarkup } from '@/app/lib/share/world'
import { STAGE_WORDS } from '@/app/lib/words'

// The share card for one pet, as SVG markup ready for sharp. Light theme colours, because link
// previews show on all kinds of backgrounds.

export const CARD_SIZE = { width: 1200, height: 630 }

// The pet's box on the card. At 470 pixels one grid pixel is 16 screen pixels, and the world
// behind it is drawn on that same grid.
const PET = { left: 60, top: 90, size: 470 }

// sharp draws text with whatever fonts the server has, which may be a wide fallback like
// DejaVu Sans. Widths come from charsFitting, which assumes such a wide font.
const FONT = [
  '\'Arial Rounded MT Bold\'',
  '\'Helvetica Neue\'',
  'Helvetica',
  'Arial',
  '\'Liberation Sans\'',
  '\'DejaVu Sans\'',
  'sans-serif'
].join(', ')

const TEXT_LEFT = 620
const TEXT_WIDTH = 490
const NAME_SIZES = { largest: 60, smallest: 36 }
const SYMBOL_SIZE = 30
const HEADLINE_SIZE = 30
const HEADLINE_LINES = 4
const CHIP_SIZE = 24

const COLOURS = {
  ink: '#2b2233',
  inkSoft: '#5d5368',
  paper: '#fffaf1',
  accent: '#7142cf'
}

const healthWords = (state) => {
  if (isGhost(state)) return 'Gone for good'

  const health = healthOf(state)

  return health === null ? 'Open to see its health' : `Health ${ Math.round(health) } / 100`
}

const text = (content, { x, y, size, weight = 700, fill = COLOURS.ink }) => {
  const style = `font-family:${ FONT };font-size:${ size }px;font-weight:${ weight }`

  return `<text x="${ x }" y="${ y }" fill="${ fill }" style="${ escapeText(style) }">` +
    `${ escapeText(content) }</text>`
}

const chipWidth = (label) => 32 + Math.ceil(textWidth(label, CHIP_SIZE))

const chip = (label, { x, y }) => {
  return `<rect x="${ x }" y="${ y }" width="${ chipWidth(label) }" height="44" rx="22" ` +
    `fill="${ COLOURS.paper }" stroke="${ COLOURS.ink }" stroke-width="3"/>` +
    text(label, { x: x + 16, y: y + 30, size: CHIP_SIZE, weight: 800 })
}

// A ghost stands in the graveyard under a grey sky, as on its sheet in the app.
const background = (state) => {
  const grave = isGhost(state)
  const sky = grave ? 'cloudy' : skyOf([state])

  return worldMarkup({ sky, grave, pet: PET, card: CARD_SIZE })
}

const petMarkup = (state) => {
  const art = renderNode(createElement(PetArt, { state, size: PET.size, withStyles: false }))

  return `<g transform="translate(${ PET.left } ${ PET.top })">${ art }</g>`
}

// A ghost has no mood left, only its stage. A placeholder says nothing about any token.
const chipLabelsOf = (state) => {
  if (state.placeholder) return []

  const stage = STAGE_WORDS[state.stage] ?? 'Egg'
  if (isGhost(state)) return [stage]

  return [moodLabelOf(state) ?? 'Calm', stage]
}

const chipRow = (labels, { x, y }) => {
  const lefts = labels.map((_, index) => {
    const before = labels.slice(0, index)

    return before.reduce((left, label) => left + chipWidth(label) + 12, x)
  })

  return labels.map((label, index) => chip(label, { x: lefts[index], y })).join('')
}

const wordsOf = (state) => {
  const fullName = state.name || 'Unknown token'
  const nameSize = sizeFitting(fullName, TEXT_WIDTH, NAME_SIZES)
  const symbol = state.symbol && !state.placeholder ? `$${ state.symbol }` : ''
  const headline = wrapText(
    state.headline,
    charsFitting(TEXT_WIDTH, HEADLINE_SIZE, HEADLINE_CHAR_WIDTH),
    HEADLINE_LINES
  )

  return {
    name: shorten(fullName, charsFitting(TEXT_WIDTH, nameSize)),
    nameSize,
    symbol: shorten(symbol, charsFitting(TEXT_WIDTH, SYMBOL_SIZE)),
    headline
  }
}

const credit = () => {
  const muted = { x: TEXT_LEFT, fill: COLOURS.inkSoft }

  return text('Data by CoinGecko API', { ...muted, y: 546, size: 20 }) +
    text('Mood and health worked out by Longtails', { ...muted, y: 572, size: 18, weight: 600 })
}

const healthLine = (state) => {
  if (state.placeholder) return ''

  return text(healthWords(state), { x: TEXT_LEFT, y: 512, size: 26, weight: 800 })
}

const panel = (state) => {
  const { name, nameSize, symbol, headline } = wordsOf(state)
  const headlineTop = state.placeholder ? 250 : 350
  const headlineLines = headline.map((line, index) => {
    const y = headlineTop + index * 38

    return text(line, { x: TEXT_LEFT, y, size: HEADLINE_SIZE, weight: 600 })
  })

  return '<rect x="580" y="40" width="570" height="550" rx="36" ' +
    `fill="${ COLOURS.paper }" stroke="${ COLOURS.ink }" stroke-width="4"/>` +
    text('LONGTAILS', { x: TEXT_LEFT, y: 96, size: 26, weight: 800, fill: COLOURS.accent }) +
    text(name, { x: TEXT_LEFT, y: 166, size: nameSize }) +
    text(symbol, { x: TEXT_LEFT, y: 210, size: SYMBOL_SIZE, fill: COLOURS.inkSoft }) +
    chipRow(chipLabelsOf(state), { x: TEXT_LEFT, y: 236 }) +
    headlineLines.join('') +
    healthLine(state) +
    credit()
}

/**
 * @param {import('@/app/lib/pet/contract').PetState} state With imageUrl already a data URL
 * @returns {string} SVG markup, 1200 by 630
 */
export const shareCardSvg = (state) => {
  const { width, height } = CARD_SIZE
  const namespaces = 'xmlns="http://www.w3.org/2000/svg" ' +
    'xmlns:xlink="http://www.w3.org/1999/xlink"'

  return `<svg ${ namespaces } width="${ width }" height="${ height }" ` +
    `viewBox="0 0 ${ width } ${ height }">` +
    background(state) +
    petMarkup(state) +
    panel(state) +
    '</svg>'
}
