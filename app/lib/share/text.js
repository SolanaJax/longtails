// Text helpers for the share card, where SVG text does not wrap by itself.

export const shorten = (text, max) => {
  return text.length > max ? `${ text.slice(0, max - 1).trimEnd() }…` : text
}

// Splits text into lines of about `width` characters, at most `count` lines.
export const wrapText = (text, width, count) => {
  const words = String(text ?? '').split(/\s+/).filter(Boolean)
  const lines = []

  for (const word of words) {
    const last = lines.at(-1)
    const fits = last !== undefined && `${ last } ${ word }`.length <= width

    if (fits) lines[lines.length - 1] = `${ last } ${ word }`
    else lines.push(shorten(word, width))
  }

  if (lines.length <= count) return lines

  const kept = lines.slice(0, count)
  kept[count - 1] = shorten(`${ kept[count - 1] } ${ lines[count] }`, width)

  return kept
}

// Share card text is drawn by sharp in the font the app ships (png.js), or in a system font
// where that one is not found, maybe a wide fallback like DejaVu Sans.
export const FONT = [
  'Nunito',
  '\'Arial Rounded MT Bold\'',
  '\'Helvetica Neue\'',
  'Helvetica',
  'Arial',
  'sans-serif'
].join(', ')

// These widths assume such a wide font, so a narrower one only leaves room.
const CHAR_WIDTH = 0.66

// Headlines are mostly lower case, which runs narrower than names and labels.
export const HEADLINE_CHAR_WIDTH = 0.62

export const textWidth = (text, size, charWidth = CHAR_WIDTH) => text.length * size * charWidth

// How many characters fit in `width` pixels at this font size.
export const charsFitting = (width, size, charWidth = CHAR_WIDTH) => {
  return Math.floor(width / (size * charWidth))
}

// The biggest font size that fits the text on one line, never below `smallest`. Past that the
// text gets shortened with charsFitting.
export const sizeFitting = (text, width, { largest, smallest }) => {
  const fitting = Math.floor(width / (Math.max(1, text.length) * CHAR_WIDTH))

  return Math.max(smallest, Math.min(largest, fitting))
}
